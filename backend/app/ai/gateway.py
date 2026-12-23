"""Model Gateway : interface unique vers les fournisseurs de modèles.

Chaque fournisseur expose `stream(system, messages)` qui produit le texte morceau par morceau.
Changer de fournisseur ne touche ni au chat ni aux assistants (spec §8.1, risque « dépendance fournisseur »).
"""
import asyncio
import json
from collections.abc import AsyncIterator
from dataclasses import dataclass
from typing import Protocol

import httpx
from fastapi import HTTPException, status

from ..config import settings


class ProviderError(Exception):
    """Erreur du fournisseur IA. `code` est un identifiant court, jamais le contenu de l'utilisateur."""

    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


@dataclass(frozen=True)
class ChatMessage:
    role: str  # "user" | "assistant"
    content: str


class ModelProvider(Protocol):
    name: str
    usage: tuple[int, int] | None  # (tokens entrée, tokens sortie) si le fournisseur les communique

    def stream(self, system: str, messages: list[ChatMessage]) -> AsyncIterator[str]: ...


class MockProvider:
    """Fournisseur de démonstration : aucune clé requise, aucune donnée envoyée à l'extérieur."""

    name = "mock"

    def __init__(self, delay: float = 0.03):
        self.delay = delay
        self.usage = None

    async def stream(self, system: str, messages: list[ChatMessage]) -> AsyncIterator[str]:
        last = next((m.content for m in reversed(messages) if m.role == "user"), "")
        excerpt = last if len(last) <= 160 else last[:157] + "…"
        reply = (
            "Mode démonstration : aucun fournisseur IA n’est configuré, cette réponse n’est donc pas "
            f"générée par un modèle. Votre message : « {excerpt} ». "
            "Configurez un fournisseur dans le fichier .env pour obtenir de vraies réponses."
        )
        for word in reply.split(" "):
            if self.delay:
                await asyncio.sleep(self.delay)
            yield word + " "


class OpenAICompatProvider:
    """Adaptateur pour toute API compatible « chat completions » en streaming
    (OpenAI, Gemini en mode compatible, OpenRouter, Ollama, vLLM…)."""

    name = "openai_compat"

    def __init__(
        self,
        base_url: str,
        api_key: str,
        model: str,
        timeout: float = 60.0,
        transport: httpx.AsyncBaseTransport | None = None,
        include_usage: bool = True,
    ):
        self.base_url = base_url.rstrip("/")
        self.api_key = api_key
        self.model = model
        self.timeout = timeout
        self.transport = transport
        self.include_usage = include_usage
        self.usage = None

    async def stream(self, system: str, messages: list[ChatMessage]) -> AsyncIterator[str]:
        payload = {
            "model": self.model,
            "stream": True,
            **({"stream_options": {"include_usage": True}} if self.include_usage else {}),
            "messages": [{"role": "system", "content": system}]
            + [{"role": m.role, "content": m.content} for m in messages],
        }
        headers = {"Authorization": f"Bearer {self.api_key}"} if self.api_key else {}
        try:
            async with httpx.AsyncClient(timeout=self.timeout, transport=self.transport) as client:
                async with client.stream(
                    "POST", f"{self.base_url}/chat/completions", json=payload, headers=headers
                ) as resp:
                    if resp.status_code in (401, 403):
                        raise ProviderError("auth")
                    if resp.status_code == 429:
                        raise ProviderError("rate_limited")
                    if resp.status_code >= 400:
                        raise ProviderError("provider_error")
                    async for line in resp.aiter_lines():
                        if not line.startswith("data:"):
                            continue
                        data = line[5:].strip()
                        if data == "[DONE]":
                            return
                        try:
                            obj = json.loads(data)
                            usage = obj.get("usage")
                            if usage:
                                self.usage = (
                                    int(usage.get("prompt_tokens") or 0),
                                    int(usage.get("completion_tokens") or 0),
                                )
                            choices = obj.get("choices") or []
                            text = (choices[0].get("delta") or {}).get("content") if choices else None
                        except (ValueError, AttributeError, IndexError, TypeError):
                            continue
                        if text:
                            yield text
        except httpx.TimeoutException:
            raise ProviderError("timeout") from None
        except httpx.HTTPError:
            raise ProviderError("unavailable") from None


def get_provider() -> ModelProvider:
    """Dépendance FastAPI : choisit le fournisseur selon la configuration."""
    if settings.ai_provider == "mock":
        return MockProvider(delay=settings.mock_delay_seconds)
    if settings.ai_provider == "openai_compat":
        if not settings.ai_model:
            raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "AI provider not configured")
        return OpenAICompatProvider(
            settings.ai_base_url, settings.ai_api_key, settings.ai_model, settings.ai_timeout_seconds,
            include_usage=settings.ai_include_usage,
        )
    raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "AI provider not configured")

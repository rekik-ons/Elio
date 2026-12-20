import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { API } from './auth';
import { errorKey } from './errors';

export type Category = 'general' | 'create' | 'knowledge' | 'life';

export interface Assistant {
  slug: string;
  name: string;
  description: string;
  category: Category;
  accent: string;
  status: 'available' | 'soon';
  prompt_version: string;
}

@Injectable({ providedIn: 'root' })
export class AssistantsService {
  private readonly http = inject(HttpClient);

  readonly items = signal<Assistant[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly loaded = computed(() => this.items().length > 0);

  /** Charge le catalogue (9 éléments) une seule fois ; `force` pour recharger. */
  async load(force = false): Promise<void> {
    if (this.loading() || (this.loaded() && !force)) return;
    this.loading.set(true);
    this.error.set(null);
    try {
      this.items.set(await firstValueFrom(this.http.get<Assistant[]>(`${API}/assistants`)));
    } catch (e) {
      this.error.set(errorKey(e));
    } finally {
      this.loading.set(false);
    }
  }

  bySlug(slug: string): Assistant | undefined {
    return this.items().find((a) => a.slug === slug);
  }
}

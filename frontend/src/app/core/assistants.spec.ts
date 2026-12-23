import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { Assistant, AssistantsService } from './assistants';

const A: Assistant[] = [
  { slug: 'general', name: 'Assistant général', description: 'd', category: 'general', accent: '#6C5CE7', status: 'soon', prompt_version: 'v1' },
  { slug: 'travel', name: 'Voyage', description: 'd', category: 'life', accent: '#38B6E8', status: 'soon', prompt_version: 'v1' },
];

describe('AssistantsService', () => {
  let service: AssistantsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(AssistantsService);
    http = TestBed.inject(HttpTestingController);
  });

  it('charge le catalogue une seule fois', async () => {
    const p = service.load();
    http.expectOne('/api/v1/assistants').flush(A);
    await p;
    expect(service.items().length).toBe(2);
    expect(service.bySlug('travel')?.name).toBe('Voyage');

    await service.load(); // déjà en cache : aucune nouvelle requête
    http.expectNone('/api/v1/assistants');
  });

  it('recharge quand on force', async () => {
    const p = service.load();
    http.expectOne('/api/v1/assistants').flush(A);
    await p;
    const p2 = service.load(true);
    http.expectOne('/api/v1/assistants').flush([A[0]]);
    await p2;
    expect(service.items().length).toBe(1);
  });

  it('expose une clé d’erreur si le serveur est injoignable', async () => {
    const p = service.load();
    http.expectOne('/api/v1/assistants').error(new ProgressEvent('error'), { status: 0 });
    await p;
    expect(service.error()).toBe('err.network');
    expect(service.loading()).toBe(false);
  });
});

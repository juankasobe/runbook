import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AuthSession } from '../models/runbook.model';
import { AUTH_PORT, AuthPort } from '../ports/auth.port';
import { GeminiRunbookAiAdapter } from './gemini-runbook-ai.adapter';

describe('GeminiRunbookAiAdapter', () => {
  function setupAdapter(options: {
    session: AuthSession | null;
    token: string | null;
  }): GeminiRunbookAiAdapter {
    const sessionSig = signal<AuthSession | null>(options.session);
    const mockAuth: AuthPort = {
      session: sessionSig.asReadonly(),
      isAuthenticated: signal(options.session !== null).asReadonly(),
      supportsGoogleSignIn: true,
      signInDemo: async () => ({ mode: 'demo', displayName: 'Modo Demo', isAdmin: true }),
      signOut: async () => undefined,
      getIdToken: async () => options.token,
    };

    TestBed.configureTestingModule({
      providers: [
        GeminiRunbookAiAdapter,
        { provide: AUTH_PORT, useValue: mockAuth },
      ],
    });

    return TestBed.inject(GeminiRunbookAiAdapter);
  }

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('rejects live generation outside Firebase Admin mode', async () => {
    const adapter = setupAdapter({
      session: { mode: 'demo', displayName: 'Modo Demo', isAdmin: true },
      token: null,
    });

    await expectAsync(
      adapter.generateDraft({ notes: 'Odoo error log sample text' }),
    ).toBeRejectedWithError(/Google Admin/i);
  });

  it('sends Bearer ID token and parses structured draft response', async () => {
    const adapter = setupAdapter({
      session: {
        mode: 'firebase',
        displayName: 'Juan',
        email: 'soberonjuandev@gmail.com',
        isAdmin: true,
      },
      token: 'firebase-jwt-123',
    });

    const fetchSpy = spyOn(globalThis, 'fetch').and.resolveTo(
      Response.json({
        model: 'gemini-4-hydrogen',
        draft: {
          title: 'Odoo: bloqueo de workers en cierre diario',
          category: 'Odoo',
          tags: ['odoo-17', 'workers'],
          symptom: 'Los usuarios observan error 504 al generar reportes diarios.',
          rootCause: 'Los workers quedaron ocupados por una consulta SQL sin índice.',
          steps: [
            {
              order: 1,
              title: 'Inspeccionar consultas activas',
              detail: 'Listá las consultas lentas en PostgreSQL.',
              command: 'psql -d <DB_NAME> -c "SELECT pid FROM pg_stat_activity;"',
            },
          ],
        },
      }),
    );

    const result = await adapter.generateDraft({ notes: 'Odoo 504 error on report' });

    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/generate-runbook',
      jasmine.objectContaining({
        method: 'POST',
        headers: jasmine.objectContaining({
          Authorization: 'Bearer firebase-jwt-123',
        }),
      }),
    );
    expect(result.model).toBe('gemini-4-hydrogen');
    expect(result.draft.category).toBe('Odoo');
    expect(result.draft.steps.length).toBe(1);
  });

  it('surfaces a helpful local server message when endpoint returns HTML fallback', async () => {
    const adapter = setupAdapter({
      session: {
        mode: 'firebase',
        displayName: 'Juan',
        email: 'soberonjuandev@gmail.com',
        isAdmin: true,
      },
      token: 'firebase-jwt-123',
    });

    spyOn(globalThis, 'fetch').and.resolveTo(
      new Response('<!doctype html><html></html>', {
        status: 200,
        headers: { 'content-type': 'text/html' },
      }),
    );

    await expectAsync(
      adapter.generateDraft({ notes: 'Odoo 504 error on report' }),
    ).toBeRejectedWithError(/dev:netlify/i);
  });

  it('surfaces a timeout error instead of missing-endpoint on non-JSON 504 response', async () => {
    const adapter = setupAdapter({
      session: {
        mode: 'firebase',
        displayName: 'Juan',
        email: 'soberonjuandev@gmail.com',
        isAdmin: true,
      },
      token: 'firebase-jwt-123',
    });

    spyOn(globalThis, 'fetch').and.resolveTo(
      new Response('Inactivity Timeout', {
        status: 504,
        headers: { 'content-type': 'text/plain' },
      }),
    );

    await expectAsync(
      adapter.generateDraft({ notes: 'Odoo 504 error on report' }),
    ).toBeRejectedWithError(/tiempo de espera/i);
  });

  it('generates a deterministic Spanish demo draft matching domain constraints', () => {
    const adapter = setupAdapter({
      session: { mode: 'demo', displayName: 'Modo Demo', isAdmin: true },
      token: null,
    });

    const result = adapter.generateDemoDraft('Odoo workers QWeb timeout');
    expect(result.simulated).toBeTrue();
    expect(result.draft.category).toBe('Odoo');
    expect(result.draft.steps.length).toBeGreaterThan(0);
    expect(result.draft.title.length).toBeGreaterThanOrEqual(4);
  });
});

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  GEMINI_RUNBOOK_MODEL,
  MAX_IMAGE_BASE64_LENGTH,
  buildInteractionInput,
  createGenerateRunbookHandler,
  normalizeGeneratedDraft,
  validateGeneratePayload,
  verifyFirebaseAdminToken,
} from '../netlify/functions/lib/runbook-ai-core.mts';

describe('validateGeneratePayload', () => {
  it('rejects non-object bodies and missing input', () => {
    assert.deepEqual(validateGeneratePayload(null), {
      ok: false,
      status: 400,
      error: 'Request body must be a JSON object.',
    });

    const tooShort = validateGeneratePayload({ notes: 'short' });
    assert.equal(tooShort.ok, false);
    if (!tooShort.ok) {
      assert.equal(tooShort.status, 400);
    }
  });

  it('accepts valid incident notes without image', () => {
    const result = validateGeneratePayload({
      notes: 'Odoo 17 devuelve MemoryError en worker al generar factura PDF.',
    });
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.value.notes, 'Odoo 17 devuelve MemoryError en worker al generar factura PDF.');
      assert.equal(result.value.image, undefined);
    }
  });

  it('accepts image-only requests with valid PNG base64', () => {
    const result = validateGeneratePayload({
      notes: '',
      image: {
        data: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
        mimeType: 'image/png',
      },
    });
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.value.image?.mimeType, 'image/png');
    }
  });

  it('rejects unsupported MIME types and oversized images', () => {
    const badMime = validateGeneratePayload({
      notes: '',
      image: { data: 'QUJDREVGR0hJSktMTU5PUA==', mimeType: 'image/svg+xml' },
    });
    assert.equal(badMime.ok, false);
    if (!badMime.ok) {
      assert.equal(badMime.status, 400);
    }

    const oversized = validateGeneratePayload({
      notes: '',
      image: {
        data: 'A'.repeat(MAX_IMAGE_BASE64_LENGTH + 4),
        mimeType: 'image/jpeg',
      },
    });
    assert.equal(oversized.ok, false);
    if (!oversized.ok) {
      assert.equal(oversized.status, 413);
    }
  });
});

describe('buildInteractionInput', () => {
  it('builds multimodal text and image content blocks for Interactions API', () => {
    const blocks = buildInteractionInput({
      notes: 'PostgreSQL deadlock en Odoo 17',
      image: {
        data: 'QUJDREVGR0hJSktMTU5PUA==',
        mimeType: 'image/webp',
      },
    });

    assert.equal(blocks.length, 2);
    assert.equal(blocks[0].type, 'text');
    assert.deepEqual(blocks[1], {
      type: 'image',
      data: 'QUJDREVGR0hJSktMTU5PUA==',
      mime_type: 'image/webp',
    });
  });
});

describe('normalizeGeneratedDraft', () => {
  it('normalizes tags, steps order, optional commands, and Firestore length limits', () => {
    const raw = JSON.stringify({
      title: '  Odoo: worker sin memoria al imprimir QWeb  ',
      category: 'Odoo',
      tags: [' Odoo-17 ', 'odoo-17', 'QWeb', '', 'a'.repeat(80)],
      symptom: 'El reporte PDF falla con MemoryError tras 30 segundos.',
      rootCause: 'limit_memory_hard está por debajo del pico de wkhtmltopdf.',
      steps: [
        {
          title: 'Revisar logs del servicio',
          detail: 'Inspeccioná journalctl para confirmar el worker caído.',
          command: 'sudo journalctl -u odoo17 -n 50',
        },
        {
          title: 'Ajustar parámetro en configuración',
          detail: 'Subí limit_memory_hard en /etc/odoo/odoo.conf.',
          command: '   ',
        },
      ],
    });

    const draft = normalizeGeneratedDraft(raw);
    assert.equal(draft.title, 'Odoo: worker sin memoria al imprimir QWeb');
    assert.equal(draft.category, 'Odoo');
    assert.deepEqual(draft.tags, ['odoo-17', 'qweb', 'a'.repeat(60)]);
    assert.equal(draft.steps.length, 2);
    assert.equal(draft.steps[0].order, 1);
    assert.equal(draft.steps[0].command, 'sudo journalctl -u odoo17 -n 50');
    assert.equal(draft.steps[1].order, 2);
    assert.equal('command' in draft.steps[1], false);
  });

  it('rejects malformed JSON or incomplete drafts', () => {
    assert.throws(() => normalizeGeneratedDraft('not-json'), /valid JSON/i);
    assert.throws(
      () =>
        normalizeGeneratedDraft(
          JSON.stringify({
            title: 'Ok title',
            category: 'Software',
            tags: [],
            symptom: 'short',
            rootCause: 'Valid root cause description',
            steps: [{ title: 'Step', detail: 'Detail' }],
          }),
        ),
      /symptom/i,
    );
  });
});

describe('verifyFirebaseAdminToken', () => {
  it('authorizes matching verified admin email and rejects others', async () => {
    const okResult = await verifyFirebaseAdminToken(
      'valid-token',
      'web-api-key',
      'soberonjuandev@gmail.com',
      async () =>
        Response.json({
          users: [{ email: 'SoberonJuanDev@gmail.com', emailVerified: true }],
        }),
    );
    assert.deepEqual(okResult, {
      authorized: true,
      email: 'SoberonJuanDev@gmail.com',
    });

    const unverified = await verifyFirebaseAdminToken(
      'valid-token',
      'web-api-key',
      'soberonjuandev@gmail.com',
      async () =>
        Response.json({
          users: [{ email: 'soberonjuandev@gmail.com', emailVerified: false }],
        }),
    );
    assert.equal(unverified.authorized, false);
    if (!unverified.authorized) {
      assert.equal(unverified.status, 403);
    }

    const otherUser = await verifyFirebaseAdminToken(
      'valid-token',
      'web-api-key',
      'soberonjuandev@gmail.com',
      async () =>
        Response.json({
          users: [{ email: 'other@example.com', emailVerified: true }],
        }),
    );
    assert.equal(otherUser.authorized, false);
    if (!otherUser.authorized) {
      assert.equal(otherUser.status, 403);
    }

    const invalidToken = await verifyFirebaseAdminToken(
      'expired-token',
      'web-api-key',
      'soberonjuandev@gmail.com',
      async () => new Response('invalid', { status: 400 }),
    );
    assert.equal(invalidToken.authorized, false);
    if (!invalidToken.authorized) {
      assert.equal(invalidToken.status, 401);
    }
  });
});

describe('createGenerateRunbookHandler', () => {
  const baseEnv: Record<string, string | undefined> = {
    GEMINI_API_KEY: 'test-gemini-key',
    FIREBASE_WEB_API_KEY: 'test-firebase-key',
    ADMIN_EMAIL: 'soberonjuandev@gmail.com',
  };

  it('enforces POST method, Bearer token, and required server env vars', async () => {
    const handler = createGenerateRunbookHandler({
      getEnv: (k) => baseEnv[k],
      verifyToken: async () => ({ authorized: true, email: 'soberonjuandev@gmail.com' }),
      callGemini: async () => '',
    });

    const getRes = await handler(new Request('http://localhost/api/generate-runbook', { method: 'GET' }));
    assert.equal(getRes.status, 405);

    const noAuthRes = await handler(
      new Request('http://localhost/api/generate-runbook', {
        method: 'POST',
        body: JSON.stringify({ notes: 'Test incident logs' }),
      }),
    );
    assert.equal(noAuthRes.status, 401);

    const misconfiguredHandler = createGenerateRunbookHandler({
      getEnv: () => undefined,
      verifyToken: async () => ({ authorized: true, email: 'soberonjuandev@gmail.com' }),
      callGemini: async () => '',
    });
    const missingEnvRes = await misconfiguredHandler(
      new Request('http://localhost/api/generate-runbook', {
        method: 'POST',
        headers: { authorization: 'Bearer tok' },
        body: JSON.stringify({ notes: 'Test incident logs' }),
      }),
    );
    assert.equal(missingEnvRes.status, 500);
  });

  it('returns 200 with normalized draft on authorized POST and maps upstream failures to 502', async () => {
    const handler = createGenerateRunbookHandler({
      getEnv: (k) => baseEnv[k],
      verifyToken: async () => ({ authorized: true, email: 'soberonjuandev@gmail.com' }),
      callGemini: async () =>
        JSON.stringify({
          title: 'Red: pérdida de túnel WireGuard tras rotación de IP',
          category: 'Network',
          tags: ['wireguard', 'vpn'],
          symptom: 'El cliente WireGuard deja de recibir paquetes handshake tras el cambio de IP pública.',
          rootCause: 'El endpoint DNS dinámico aún apunta a la dirección anterior en caché.',
          steps: [
            {
              title: 'Verificar estado del túnel',
              detail: 'Confirmá la marca de tiempo del último handshake en el servidor.',
              command: 'sudo wg show',
            },
          ],
        }),
    });

    const okRes = await handler(
      new Request('http://localhost/api/generate-runbook', {
        method: 'POST',
        headers: {
          authorization: 'Bearer firebase-id-token',
          'content-type': 'application/json',
        },
        body: JSON.stringify({ notes: 'WireGuard handshake stalled after ISP IP change' }),
      }),
    );

    assert.equal(okRes.status, 200);
    const body = (await okRes.json()) as { draft: { category: string; steps: unknown[] }; model: string };
    assert.equal(body.model, GEMINI_RUNBOOK_MODEL);
    assert.equal(GEMINI_RUNBOOK_MODEL, 'gemini-3.5-flash-lite');
    assert.equal(body.draft.category, 'Network');
    assert.equal(body.draft.steps.length, 1);

    const customModelEnv: Record<string, string | undefined> = {
      ...baseEnv,
      GEMINI_MODEL: 'gemini-4-hydrogen',
    };
    let capturedModel = '';
    const customModelHandler = createGenerateRunbookHandler({
      getEnv: (k) => customModelEnv[k],
      verifyToken: async () => ({ authorized: true, email: 'soberonjuandev@gmail.com' }),
      callGemini: async ({ model }) => {
        capturedModel = model;
        return JSON.stringify({
          title: 'Red: pérdida de túnel WireGuard tras rotación de IP',
          category: 'Network',
          tags: ['wireguard'],
          symptom: 'El cliente WireGuard deja de recibir paquetes handshake.',
          rootCause: 'El endpoint DNS dinámico apunta a la IP anterior.',
          steps: [{ title: 'Verificar túnel', detail: 'Ejecutá wg show.', command: 'sudo wg show' }],
        });
      },
    });
    const customRes = await customModelHandler(
      new Request('http://localhost/api/generate-runbook', {
        method: 'POST',
        headers: {
          authorization: 'Bearer firebase-id-token',
          'content-type': 'application/json',
        },
        body: JSON.stringify({ notes: 'WireGuard handshake stalled after ISP IP change' }),
      }),
    );
    assert.equal(customRes.status, 200);
    assert.equal(capturedModel, 'gemini-4-hydrogen');
    const customBody = (await customRes.json()) as { model: string };
    assert.equal(customBody.model, 'gemini-4-hydrogen');

    const failingHandler = createGenerateRunbookHandler({
      getEnv: (k) => baseEnv[k],
      verifyToken: async () => ({ authorized: true, email: 'soberonjuandev@gmail.com' }),
      callGemini: async () => {
        throw new Error('Upstream error');
      },
    });
    const failRes = await failingHandler(
      new Request('http://localhost/api/generate-runbook', {
        method: 'POST',
        headers: {
          authorization: 'Bearer firebase-id-token',
          'content-type': 'application/json',
        },
        body: JSON.stringify({ notes: 'WireGuard handshake stalled after ISP IP change' }),
      }),
    );
    assert.equal(failRes.status, 502);
  });
});

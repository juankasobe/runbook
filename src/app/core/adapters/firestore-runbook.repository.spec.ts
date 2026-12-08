import {
  buildFirestoreCreatePayload,
  buildFirestoreUpdatePayload,
  mapFirestoreDocToRunbook,
} from './firestore-runbook.repository';
import { Runbook, RunbookDraft } from '../models/runbook.model';

describe('FirestoreRunbookRepository payload helpers', () => {
  it('builds a strict 11-field create payload with helpfulCount 0 and normalized steps', () => {
    const draft: RunbookDraft = {
      title: '  Odoo: error de permisos  ',
      slug: '',
      category: 'Odoo',
      tags: [' Odoo-17 ', 'odoo-17', 'Permisos'],
      symptom: '  Error de acceso en cierre contable  ',
      rootCause: '  Falta grupo Advisor  ',
      steps: [
        { order: 5, title: ' Paso 1 ', detail: ' Detalle 1 ', command: '  ' },
        { order: 9, title: ' Paso 2 ', detail: ' Detalle 2 ', command: ' systemctl reload odoo17 ' },
      ],
      status: 'published',
    };

    const payload = buildFirestoreCreatePayload(
      draft,
      ['odoo-error-de-permisos'],
      '2026-12-08T10:00:00.000Z',
    );

    expect(Object.keys(payload).sort()).toEqual([
      'category',
      'createdAt',
      'helpfulCount',
      'rootCause',
      'slug',
      'status',
      'steps',
      'symptom',
      'tags',
      'title',
      'updatedAt',
    ]);
    expect(payload.helpfulCount).toBe(0);
    expect(payload.slug).toBe('odoo-error-de-permisos-2');
    expect(payload.tags).toEqual(['odoo-17', 'permisos']);
    expect(payload.steps).toEqual([
      { order: 1, title: 'Paso 1', detail: 'Detalle 1' },
      { order: 2, title: 'Paso 2', detail: 'Detalle 2', command: 'systemctl reload odoo17' },
    ]);
  });

  it('preserves immutable createdAt and helpfulCount on update payload', () => {
    const current: Runbook = {
      id: 'doc-1',
      title: 'Original',
      slug: 'original',
      category: 'Network',
      tags: ['dns'],
      symptom: 'Síntoma original largo',
      rootCause: 'Causa raíz original larga',
      steps: [{ order: 1, title: 'Paso', detail: 'Detalle' }],
      helpfulCount: 12,
      status: 'published',
      createdAt: '2026-11-01T00:00:00.000Z',
      updatedAt: '2026-11-02T00:00:00.000Z',
    };

    const payload = buildFirestoreUpdatePayload(
      current,
      {
        title: 'Actualizado',
        slug: 'actualizado',
        category: 'Network',
        tags: ['dns', 'vpn'],
        symptom: 'Síntoma actualizado largo',
        rootCause: 'Causa raíz actualizada larga',
        steps: [{ order: 1, title: 'Paso', detail: 'Detalle' }],
        status: 'draft',
      },
      [],
      '2026-12-08T12:00:00.000Z',
    );

    expect(payload.createdAt).toBe('2026-11-01T00:00:00.000Z');
    expect(payload.updatedAt).toBe('2026-12-08T12:00:00.000Z');
    expect(payload.helpfulCount).toBe(12);
    expect(payload.status).toBe('draft');
  });

  it('maps raw Firestore fields safely into a Runbook model', () => {
    const mapped = mapFirestoreDocToRunbook('abc-123', {
      title: 'VPN caída',
      slug: 'vpn-caida',
      category: 'Network',
      tags: ['vpn', 42],
      symptom: 'Sin respuesta',
      rootCause: 'DNS faltante',
      steps: [{ order: 1, title: 'Revisar', detail: 'Ejecutar comando', command: 'resolvectl' }],
      helpfulCount: 7,
      status: 'published',
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-02T00:00:00.000Z',
    });

    expect(mapped.id).toBe('abc-123');
    expect(mapped.tags).toEqual(['vpn']);
    expect(mapped.helpfulCount).toBe(7);
    expect(mapped.steps[0].command).toBe('resolvectl');
  });
});

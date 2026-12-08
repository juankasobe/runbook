import { TestBed } from '@angular/core/testing';
import { SEED_RUNBOOKS } from '../data/seed-runbooks';
import { RunbookDraft } from '../models/runbook.model';
import { LocalRunbookRepository } from './local-runbook.repository';

const STORAGE_KEY = 'runbook:items:v1';

describe('LocalRunbookRepository', () => {
  let repository: LocalRunbookRepository;

  beforeEach(() => {
    localStorage.removeItem(STORAGE_KEY);
    TestBed.configureTestingModule({
      providers: [LocalRunbookRepository],
    });
    repository = TestBed.inject(LocalRunbookRepository);
  });

  afterEach(() => {
    localStorage.removeItem(STORAGE_KEY);
  });

  it('seeds initial runbooks and filters drafts out of getPublished()', () => {
    expect(repository.runbooks().length).toBe(SEED_RUNBOOKS.length);
    const published = repository.getPublished();
    expect(published.every((item) => item.status === 'published')).toBeTrue();
    expect(published.length).toBe(SEED_RUNBOOKS.filter((r) => r.status === 'published').length);
  });

  it('creates a runbook with normalized step order, unique slug, and persistence', async () => {
    const draft: RunbookDraft = {
      title: 'Odoo: bloqueo del plan de cuentas tras el cierre fiscal',
      slug: SEED_RUNBOOKS[0].slug,
      category: 'Odoo',
      tags: [' Odoo-17 ', 'odoo-17', 'Permisos'],
      symptom: 'Error de prueba',
      rootCause: 'Causa de prueba',
      steps: [
        { order: 9, title: '  Primer paso  ', detail: '  Detalle 1 ', command: ' echo 1 ' },
        { order: 4, title: 'Segundo paso', detail: 'Detalle 2', command: '   ' },
      ],
      status: 'published',
    };

    const created = await repository.create(draft);

    expect(created.slug).toBe('odoo-bloqueo-plan-cuentas-cierre-fiscal-2');
    expect(created.tags).toEqual(['odoo-17', 'permisos']);
    expect(created.steps).toEqual([
      { order: 1, title: 'Primer paso', detail: 'Detalle 1', command: 'echo 1' },
      { order: 2, title: 'Segundo paso', detail: 'Detalle 2' },
    ]);
    expect(localStorage.getItem(STORAGE_KEY)).toContain(created.id);
  });

  it('updates, toggles status, increments helpful count, deletes, and resets demo data', async () => {
    const target = repository.runbooks()[0];

    const updated = await repository.update(target.id, {
      title: 'Título actualizado',
      slug: target.slug,
      category: target.category,
      tags: ['test'],
      symptom: target.symptom,
      rootCause: target.rootCause,
      steps: target.steps,
      status: target.status,
    });
    expect(updated.title).toBe('Título actualizado');

    const toggled = await repository.toggleStatus(target.id);
    expect(toggled.status).toBe('draft');

    const voted = await repository.incrementHelpful(target.id);
    expect(voted.helpfulCount).toBe(target.helpfulCount + 1);

    await repository.delete(target.id);
    expect(repository.getById(target.id)).toBeUndefined();

    await repository.resetDemoData();
    expect(repository.runbooks().length).toBe(SEED_RUNBOOKS.length);
    expect(repository.getById(target.id)?.title).toBe(target.title);
  });
});

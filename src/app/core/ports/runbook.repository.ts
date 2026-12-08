import { InjectionToken, Signal } from '@angular/core';
import { Runbook, RunbookDraft } from '../models/runbook.model';

/** Persistence port decoupling UI features from localStorage or Firestore implementations. */
export interface RunbookRepository {
  readonly runbooks: Signal<readonly Runbook[]>;
  readonly loading?: Signal<boolean>;
  readonly error?: Signal<string | null>;

  getPublished(): readonly Runbook[];
  getBySlug(slug: string): Runbook | undefined;
  getById(id: string): Runbook | undefined;

  create(draft: RunbookDraft): Promise<Runbook>;
  update(id: string, draft: RunbookDraft): Promise<Runbook>;
  delete(id: string): Promise<void>;
  toggleStatus(id: string): Promise<Runbook>;
  incrementHelpful(id: string): Promise<Runbook>;
  resetDemoData?(): Promise<void>;
  seedInitialData?(): Promise<void>;
}

export const RUNBOOK_REPOSITORY = new InjectionToken<RunbookRepository>('RUNBOOK_REPOSITORY');

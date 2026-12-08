import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';
import { SEED_RUNBOOKS } from '../data/seed-runbooks';
import { Runbook, RunbookDraft, RunbookStep } from '../models/runbook.model';
import { RunbookRepository } from '../ports/runbook.repository';
import { ensureUniqueSlug } from '../utils/slugify.util';

const STORAGE_KEY = 'runbook:items:v1';

/** LocalStorage-backed runbook repository used for local-first MVP and portfolio Demo Mode. */
@Injectable()
export class LocalRunbookRepository implements RunbookRepository {
  private readonly document = inject(DOCUMENT);
  private readonly itemsSignal = signal<readonly Runbook[]>(this.loadInitialItems());

  readonly runbooks = this.itemsSignal.asReadonly();

  getPublished(): readonly Runbook[] {
    return this.itemsSignal().filter((item) => item.status === 'published');
  }

  getBySlug(slug: string): Runbook | undefined {
    return this.itemsSignal().find((item) => item.slug === slug);
  }

  getById(id: string): Runbook | undefined {
    return this.itemsSignal().find((item) => item.id === id);
  }

  async create(draft: RunbookDraft): Promise<Runbook> {
    const now = new Date().toISOString();
    const existingSlugs = this.itemsSignal().map((item) => item.slug);
    const created: Runbook = {
      id: this.generateId(),
      title: draft.title.trim(),
      slug: ensureUniqueSlug(draft.slug || draft.title, existingSlugs),
      category: draft.category,
      tags: this.normalizeTags(draft.tags),
      symptom: draft.symptom.trim(),
      rootCause: draft.rootCause.trim(),
      steps: this.normalizeSteps(draft.steps),
      helpfulCount: 0,
      status: draft.status,
      createdAt: now,
      updatedAt: now,
    };

    this.commit([created, ...this.itemsSignal()]);
    return created;
  }

  async update(id: string, draft: RunbookDraft): Promise<Runbook> {
    const current = this.getById(id);
    if (!current) {
      throw new Error(`Runbook "${id}" not found`);
    }

    const otherSlugs = this.itemsSignal()
      .filter((item) => item.id !== id)
      .map((item) => item.slug);

    const updated: Runbook = {
      ...current,
      title: draft.title.trim(),
      slug: ensureUniqueSlug(draft.slug || draft.title, otherSlugs),
      category: draft.category,
      tags: this.normalizeTags(draft.tags),
      symptom: draft.symptom.trim(),
      rootCause: draft.rootCause.trim(),
      steps: this.normalizeSteps(draft.steps),
      status: draft.status,
      updatedAt: new Date().toISOString(),
    };

    this.commit(this.itemsSignal().map((item) => (item.id === id ? updated : item)));
    return updated;
  }

  async delete(id: string): Promise<void> {
    this.commit(this.itemsSignal().filter((item) => item.id !== id));
  }

  async toggleStatus(id: string): Promise<Runbook> {
    const current = this.getById(id);
    if (!current) {
      throw new Error(`Runbook "${id}" not found`);
    }

    const next: Runbook = {
      ...current,
      status: current.status === 'published' ? 'draft' : 'published',
      updatedAt: new Date().toISOString(),
    };

    this.commit(this.itemsSignal().map((item) => (item.id === id ? next : item)));
    return next;
  }

  async incrementHelpful(id: string): Promise<Runbook> {
    const current = this.getById(id);
    if (!current) {
      throw new Error(`Runbook "${id}" not found`);
    }

    const next: Runbook = {
      ...current,
      helpfulCount: current.helpfulCount + 1,
    };

    this.commit(this.itemsSignal().map((item) => (item.id === id ? next : item)));
    return next;
  }

  async resetDemoData(): Promise<void> {
    this.commit(this.cloneSeed());
  }

  private commit(items: readonly Runbook[]): void {
    this.itemsSignal.set(items);
    try {
      this.document.defaultView?.localStorage?.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota or privacy-mode restrictions.
    }
  }

  private loadInitialItems(): Runbook[] {
    try {
      const raw = this.document.defaultView?.localStorage?.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed as Runbook[];
        }
      }
    } catch {
      // Fall back to fresh seed data when localStorage contains malformed JSON.
    }

    const seeded = this.cloneSeed();
    try {
      this.document.defaultView?.localStorage?.setItem(STORAGE_KEY, JSON.stringify(seeded));
    } catch {
      // Ignore storage errors on read-only environments.
    }
    return seeded;
  }

  private cloneSeed(): Runbook[] {
    return SEED_RUNBOOKS.map((item) => ({
      ...item,
      tags: [...item.tags],
      steps: item.steps.map((step) => ({ ...step })),
    }));
  }

  private normalizeTags(tags: readonly string[]): string[] {
    const clean = tags.map((tag) => tag.trim().toLowerCase()).filter(Boolean);
    return Array.from(new Set(clean));
  }

  private normalizeSteps(steps: readonly RunbookStep[]): RunbookStep[] {
    return steps.map((step, index) => {
      const command = step.command?.trim();
      return {
        order: index + 1,
        title: step.title.trim(),
        detail: step.detail.trim(),
        ...(command ? { command } : {}),
      };
    });
  }

  private generateId(): string {
    const randomUuid = this.document.defaultView?.crypto?.randomUUID?.();
    if (randomUuid) {
      return `rb-${randomUuid}`;
    }
    return `rb-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }
}

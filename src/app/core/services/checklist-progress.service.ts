import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';

const CHECKLIST_KEY = 'runbook:checklist:v1';

type ChecklistMap = Record<string, number[]>;

/** Persists per-runbook resolution checklist progress in localStorage. */
@Injectable({ providedIn: 'root' })
export class ChecklistProgressService {
  private readonly document = inject(DOCUMENT);
  private readonly stateSignal = signal<ChecklistMap>(this.readInitial());

  getCheckedOrders(runbookId: string): readonly number[] {
    return this.stateSignal()[runbookId] ?? [];
  }

  isStepChecked(runbookId: string, order: number): boolean {
    return this.getCheckedOrders(runbookId).includes(order);
  }

  toggleStep(runbookId: string, order: number): void {
    const current = this.stateSignal();
    const existing = current[runbookId] ?? [];
    const nextOrders = existing.includes(order)
      ? existing.filter((item) => item !== order)
      : [...existing, order].sort((a, b) => a - b);

    this.commit({ ...current, [runbookId]: nextOrders });
  }

  reset(runbookId: string): void {
    const current = { ...this.stateSignal() };
    delete current[runbookId];
    this.commit(current);
  }

  private commit(next: ChecklistMap): void {
    this.stateSignal.set(next);
    try {
      this.document.defaultView?.localStorage?.setItem(CHECKLIST_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota or privacy-mode restrictions.
    }
  }

  private readInitial(): ChecklistMap {
    try {
      const raw = this.document.defaultView?.localStorage?.getItem(CHECKLIST_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          return parsed as ChecklistMap;
        }
      }
    } catch {
      // Ignore malformed storage values.
    }
    return {};
  }
}

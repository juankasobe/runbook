import { Injectable, computed, effect, inject, signal } from '@angular/core';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  increment,
  orderBy,
  query,
  updateDoc,
  where,
} from 'firebase/firestore/lite';
import { SEED_RUNBOOKS } from '../data/seed-runbooks';
import { FirebaseService } from '../firebase/firebase.service';
import {
  Runbook,
  RunbookCategory,
  RunbookDraft,
  RunbookStatus,
  RunbookStep,
} from '../models/runbook.model';
import { AUTH_PORT } from '../ports/auth.port';
import { RunbookRepository } from '../ports/runbook.repository';
import { ensureUniqueSlug } from '../utils/slugify.util';
import { LocalRunbookRepository } from './local-runbook.repository';

const COLLECTION_NAME = 'runbooks';
const VALID_CATEGORIES = new Set<RunbookCategory>(['Odoo', 'Hardware', 'Network', 'Software']);

export interface FirestoreRunbookPayload {
  title: string;
  slug: string;
  category: RunbookCategory;
  tags: string[];
  symptom: string;
  rootCause: string;
  steps: RunbookStep[];
  helpfulCount: number;
  status: RunbookStatus;
  createdAt: string;
  updatedAt: string;
}

function normalizeTags(tags: readonly string[]): string[] {
  const clean = tags
    .map((tag) => tag.trim().toLowerCase().slice(0, 60))
    .filter(Boolean);
  return Array.from(new Set(clean)).slice(0, 10);
}

function normalizeSteps(steps: readonly RunbookStep[]): RunbookStep[] {
  return steps.slice(0, 30).map((step, index) => {
    const command = step.command?.trim();
    return {
      order: index + 1,
      title: step.title.trim(),
      detail: step.detail.trim(),
      ...(command ? { command } : {}),
    };
  });
}

/** Builds a strict 11-field Firestore create payload matching firestore.rules validation. */
export function buildFirestoreCreatePayload(
  draft: RunbookDraft,
  existingSlugs: readonly string[],
  nowIso: string,
): FirestoreRunbookPayload {
  return {
    title: draft.title.trim(),
    slug: ensureUniqueSlug(draft.slug || draft.title, existingSlugs),
    category: draft.category,
    tags: normalizeTags(draft.tags),
    symptom: draft.symptom.trim(),
    rootCause: draft.rootCause.trim(),
    steps: normalizeSteps(draft.steps),
    helpfulCount: 0,
    status: draft.status,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

/** Builds a strict 11-field Firestore update payload preserving immutable createdAt. */
export function buildFirestoreUpdatePayload(
  current: Runbook,
  draft: RunbookDraft,
  otherSlugs: readonly string[],
  nowIso: string,
): FirestoreRunbookPayload {
  return {
    title: draft.title.trim(),
    slug: ensureUniqueSlug(draft.slug || draft.title, otherSlugs),
    category: draft.category,
    tags: normalizeTags(draft.tags),
    symptom: draft.symptom.trim(),
    rootCause: draft.rootCause.trim(),
    steps: normalizeSteps(draft.steps),
    helpfulCount: current.helpfulCount,
    status: draft.status,
    createdAt: current.createdAt,
    updatedAt: nowIso,
  };
}

/** Maps raw Firestore document data to a strongly-typed Runbook domain model. */
export function mapFirestoreDocToRunbook(id: string, data: Record<string, unknown>): Runbook {
  const rawCategory = data['category'];
  const category: RunbookCategory =
    typeof rawCategory === 'string' && VALID_CATEGORIES.has(rawCategory as RunbookCategory)
      ? (rawCategory as RunbookCategory)
      : 'Software';

  const status: RunbookStatus = data['status'] === 'published' ? 'published' : 'draft';

  const tags = Array.isArray(data['tags'])
    ? data['tags'].filter((item): item is string => typeof item === 'string')
    : [];

  const rawSteps = Array.isArray(data['steps']) ? data['steps'] : [];
  const steps: RunbookStep[] = rawSteps
    .filter((step): step is Record<string, unknown> => Boolean(step) && typeof step === 'object')
    .map((step, index) => {
      const command = typeof step['command'] === 'string' ? step['command'].trim() : '';
      return {
        order: typeof step['order'] === 'number' ? step['order'] : index + 1,
        title: typeof step['title'] === 'string' ? step['title'] : '',
        detail: typeof step['detail'] === 'string' ? step['detail'] : '',
        ...(command ? { command } : {}),
      };
    });

  return {
    id,
    title: typeof data['title'] === 'string' ? data['title'] : '',
    slug: typeof data['slug'] === 'string' ? data['slug'] : id,
    category,
    tags,
    symptom: typeof data['symptom'] === 'string' ? data['symptom'] : '',
    rootCause: typeof data['rootCause'] === 'string' ? data['rootCause'] : '',
    steps,
    helpfulCount: typeof data['helpfulCount'] === 'number' ? data['helpfulCount'] : 0,
    status,
    createdAt: typeof data['createdAt'] === 'string' ? data['createdAt'] : '',
    updatedAt: typeof data['updatedAt'] === 'string' ? data['updatedAt'] : '',
  };
}

/**
 * Firestore-backed Runbook repository using firebase/firestore/lite for public/admin
 * operations, with isolated local Demo Mode delegation via LocalRunbookRepository.
 */
@Injectable()
export class FirestoreRunbookRepository implements RunbookRepository {
  private readonly firebaseService = inject(FirebaseService);
  private readonly auth = inject(AUTH_PORT);
  private readonly demoOverlay = inject(LocalRunbookRepository);

  private readonly remoteItems = signal<readonly Runbook[]>([]);
  private readonly remoteLoading = signal(false);
  private readonly remoteError = signal<string | null>(null);

  private readonly isDemoMode = computed(() => this.auth.session()?.mode === 'demo');
  private readonly isFirebaseAdmin = computed(() => this.auth.session()?.mode === 'firebase');

  readonly runbooks = computed(() =>
    this.isDemoMode() ? this.demoOverlay.runbooks() : this.remoteItems(),
  );
  readonly loading = computed(() => (this.isDemoMode() ? false : this.remoteLoading()));
  readonly error = computed(() => (this.isDemoMode() ? null : this.remoteError()));

  constructor() {
    effect(() => {
      const admin = this.isFirebaseAdmin();
      if (this.firebaseService.isConfigured) {
        void this.loadFromFirestore(admin);
      }
    });
  }

  getPublished(): readonly Runbook[] {
    return this.runbooks().filter((item) => item.status === 'published');
  }

  getBySlug(slug: string): Runbook | undefined {
    return this.runbooks().find((item) => item.slug === slug);
  }

  getById(id: string): Runbook | undefined {
    return this.runbooks().find((item) => item.id === id);
  }

  async create(draft: RunbookDraft): Promise<Runbook> {
    if (this.isDemoMode()) {
      return this.demoOverlay.create(draft);
    }

    const db = this.firebaseService.getFirestoreInstance();
    const existingSlugs = this.remoteItems().map((item) => item.slug);
    const payload = buildFirestoreCreatePayload(draft, existingSlugs, new Date().toISOString());

    const ref = await addDoc(collection(db, COLLECTION_NAME), payload);
    const created: Runbook = { id: ref.id, ...payload };
    this.remoteItems.update((items) => [created, ...items]);
    return created;
  }

  async update(id: string, draft: RunbookDraft): Promise<Runbook> {
    if (this.isDemoMode()) {
      return this.demoOverlay.update(id, draft);
    }

    const current = this.remoteItems().find((item) => item.id === id);
    if (!current) {
      throw new Error(`Runbook "${id}" not found`);
    }

    const db = this.firebaseService.getFirestoreInstance();
    const otherSlugs = this.remoteItems()
      .filter((item) => item.id !== id)
      .map((item) => item.slug);
    const payload = buildFirestoreUpdatePayload(
      current,
      draft,
      otherSlugs,
      new Date().toISOString(),
    );

    await updateDoc(doc(db, COLLECTION_NAME, id), { ...payload });
    const updated: Runbook = { id, ...payload };
    this.remoteItems.update((items) => items.map((item) => (item.id === id ? updated : item)));
    return updated;
  }

  async delete(id: string): Promise<void> {
    if (this.isDemoMode()) {
      return this.demoOverlay.delete(id);
    }

    const db = this.firebaseService.getFirestoreInstance();
    await deleteDoc(doc(db, COLLECTION_NAME, id));
    this.remoteItems.update((items) => items.filter((item) => item.id !== id));
  }

  async toggleStatus(id: string): Promise<Runbook> {
    if (this.isDemoMode()) {
      return this.demoOverlay.toggleStatus(id);
    }

    const current = this.remoteItems().find((item) => item.id === id);
    if (!current) {
      throw new Error(`Runbook "${id}" not found`);
    }

    const nextStatus: RunbookStatus = current.status === 'published' ? 'draft' : 'published';
    const nextUpdatedAt = new Date().toISOString();
    const db = this.firebaseService.getFirestoreInstance();

    await updateDoc(doc(db, COLLECTION_NAME, id), {
      status: nextStatus,
      updatedAt: nextUpdatedAt,
    });

    const next: Runbook = { ...current, status: nextStatus, updatedAt: nextUpdatedAt };
    this.remoteItems.update((items) => items.map((item) => (item.id === id ? next : item)));
    return next;
  }

  async incrementHelpful(id: string): Promise<Runbook> {
    if (this.isDemoMode()) {
      return this.demoOverlay.incrementHelpful(id);
    }

    const current = this.remoteItems().find((item) => item.id === id);
    if (!current) {
      throw new Error(`Runbook "${id}" not found`);
    }

    const db = this.firebaseService.getFirestoreInstance();
    await updateDoc(doc(db, COLLECTION_NAME, id), {
      helpfulCount: increment(1),
    });

    const next: Runbook = { ...current, helpfulCount: current.helpfulCount + 1 };
    this.remoteItems.update((items) => items.map((item) => (item.id === id ? next : item)));
    return next;
  }

  async resetDemoData(): Promise<void> {
    await this.demoOverlay.resetDemoData();
  }

  async seedInitialData(): Promise<void> {
    if (!this.isFirebaseAdmin()) {
      throw new Error('Se requiere sesión de administrador Firebase para cargar datos iniciales.');
    }

    const db = this.firebaseService.getFirestoreInstance();
    const colRef = collection(db, COLLECTION_NAME);
    const existingSlugs = this.remoteItems().map((item) => item.slug);
    const nowBase = Date.now();

    for (let index = 0; index < SEED_RUNBOOKS.length; index += 1) {
      const seed = SEED_RUNBOOKS[index];
      if (existingSlugs.includes(seed.slug)) {
        continue;
      }

      const timestamp = new Date(nowBase - index * 60_000).toISOString();
      const payload = buildFirestoreCreatePayload(
        {
          title: seed.title,
          slug: seed.slug,
          category: seed.category,
          tags: seed.tags,
          symptom: seed.symptom,
          rootCause: seed.rootCause,
          steps: seed.steps,
          status: seed.status,
        },
        existingSlugs,
        timestamp,
      );
      existingSlugs.push(payload.slug);
      await addDoc(colRef, payload);
    }

    await this.loadFromFirestore(true);
  }

  private async loadFromFirestore(includeDrafts: boolean): Promise<void> {
    this.remoteLoading.set(true);
    this.remoteError.set(null);

    try {
      const db = this.firebaseService.getFirestoreInstance();
      const colRef = collection(db, COLLECTION_NAME);
      const q = includeDrafts
        ? query(colRef, orderBy('updatedAt', 'desc'))
        : query(colRef, where('status', '==', 'published'), orderBy('updatedAt', 'desc'));

      const snapshot = await getDocs(q);
      const items = snapshot.docs.map((snap) =>
        mapFirestoreDocToRunbook(snap.id, snap.data() as Record<string, unknown>),
      );
      this.remoteItems.set(items);
    } catch {
      this.remoteError.set('No se pudieron cargar las guías desde Firestore.');
    } finally {
      this.remoteLoading.set(false);
    }
  }
}

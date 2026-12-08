import { after, before, beforeEach, describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, increment, setDoc, updateDoc } from 'firebase/firestore';

const PROJECT_ID = 'runbook-rules-test';
const ADMIN_EMAIL = 'soberonjuandev@gmail.com';
const PUBLISHED_ID = 'rb-published-1';
const DRAFT_ID = 'rb-draft-1';

function makeValidRunbook(overrides = {}) {
  return {
    title: 'Odoo: bloqueo del plan de cuentas tras el cierre fiscal',
    slug: 'odoo-bloqueo-plan-cuentas',
    category: 'Odoo',
    tags: ['odoo-17', 'contabilidad'],
    symptom: 'Error UserError al reclasificar asientos contables.',
    rootCause: 'La fecha lock_date quedó activa para el período.',
    steps: [
      {
        order: 1,
        title: 'Verificar fechas de bloqueo',
        detail: 'Consultar lock_date desde Odoo shell.',
        command: 'odoo-bin shell -d prod_db',
      },
    ],
    helpfulCount: 0,
    status: 'published',
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    ...overrides,
  };
}

let testEnv;

before(async () => {
  const rules = readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8');
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: '127.0.0.1',
      port: 8080,
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'runbooks', PUBLISHED_ID), makeValidRunbook({ status: 'published', helpfulCount: 4 }));
    await setDoc(doc(db, 'runbooks', DRAFT_ID), makeValidRunbook({ status: 'draft', slug: 'borrador-1' }));
  });
});

after(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
});

describe('Firestore Security Rules for Runbook', () => {
  it('allows anonymous users to read published runbooks and denies reading drafts', async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();

    await assertSucceeds(getDoc(doc(anonDb, 'runbooks', PUBLISHED_ID)));
    await assertFails(getDoc(doc(anonDb, 'runbooks', DRAFT_ID)));
  });

  it('denies anonymous users from creating or deleting runbooks', async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();

    await assertFails(setDoc(doc(anonDb, 'runbooks', 'new-anon'), makeValidRunbook()));
    await assertFails(deleteDoc(doc(anonDb, 'runbooks', PUBLISHED_ID)));
  });

  it('denies non-admin authenticated users from reading drafts or writing runbooks', async () => {
    const userDb = testEnv
      .authenticatedContext('user-123', {
        email: 'other@example.com',
        email_verified: true,
      })
      .firestore();

    await assertFails(getDoc(doc(userDb, 'runbooks', DRAFT_ID)));
    await assertFails(setDoc(doc(userDb, 'runbooks', 'new-user'), makeValidRunbook()));
    await assertFails(updateDoc(doc(userDb, 'runbooks', PUBLISHED_ID), { title: 'Editado sin permiso' }));
    await assertFails(deleteDoc(doc(userDb, 'runbooks', PUBLISHED_ID)));
  });

  it('allows verified admin to read drafts, create valid docs, update, and delete', async () => {
    const adminDb = testEnv
      .authenticatedContext('admin-1', {
        email: ADMIN_EMAIL,
        email_verified: true,
      })
      .firestore();

    await assertSucceeds(getDoc(doc(adminDb, 'runbooks', DRAFT_ID)));
    await assertSucceeds(setDoc(doc(adminDb, 'runbooks', 'new-admin'), makeValidRunbook({ helpfulCount: 0 })));
    await assertSucceeds(
      updateDoc(doc(adminDb, 'runbooks', PUBLISHED_ID), {
        title: 'Odoo: cierre fiscal actualizado',
        updatedAt: '2026-12-08T12:00:00.000Z',
      }),
    );
    await assertSucceeds(deleteDoc(doc(adminDb, 'runbooks', DRAFT_ID)));
  });

  it('rejects invalid schemas and immutable createdAt tampering even for admins', async () => {
    const adminDb = testEnv
      .authenticatedContext('admin-1', {
        email: ADMIN_EMAIL,
        email_verified: true,
      })
      .firestore();

    await assertFails(
      setDoc(doc(adminDb, 'runbooks', 'bad-helpful'), makeValidRunbook({ helpfulCount: 5 })),
    );
    await assertFails(
      setDoc(doc(adminDb, 'runbooks', 'bad-steps'), makeValidRunbook({ steps: [] })),
    );
    await assertFails(
      setDoc(doc(adminDb, 'runbooks', 'bad-field'), makeValidRunbook({ extraField: 'nope' })),
    );
    await assertFails(
      updateDoc(doc(adminDb, 'runbooks', PUBLISHED_ID), {
        createdAt: '2020-01-01T00:00:00.000Z',
      }),
    );
  });

  it('allows public +1 helpfulCount vote on published runbooks and blocks abuse', async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();

    await assertSucceeds(
      updateDoc(doc(anonDb, 'runbooks', PUBLISHED_ID), { helpfulCount: increment(1) }),
    );
    await assertFails(
      updateDoc(doc(anonDb, 'runbooks', PUBLISHED_ID), { helpfulCount: increment(2) }),
    );
    await assertFails(
      updateDoc(doc(anonDb, 'runbooks', PUBLISHED_ID), {
        helpfulCount: increment(1),
        title: 'Título inyectado',
      }),
    );
    await assertFails(
      updateDoc(doc(anonDb, 'runbooks', DRAFT_ID), { helpfulCount: increment(1) }),
    );
  });

  it('denies reads and writes on unmatched collections by default', async () => {
    const adminDb = testEnv
      .authenticatedContext('admin-1', {
        email: ADMIN_EMAIL,
        email_verified: true,
      })
      .firestore();

    await assertFails(getDoc(doc(adminDb, 'secrets', 'doc1')));
    await assertFails(setDoc(doc(adminDb, 'secrets', 'doc1'), { key: 'value' }));
  });
});

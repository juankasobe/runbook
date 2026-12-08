import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { LocalAuthAdapter } from '../../../../core/adapters/local-auth.adapter';
import { LocalRunbookRepository } from '../../../../core/adapters/local-runbook.repository';
import { SEED_RUNBOOKS } from '../../../../core/data/seed-runbooks';
import { AuthSession, Runbook } from '../../../../core/models/runbook.model';
import { AUTH_PORT, AuthPort } from '../../../../core/ports/auth.port';
import { RUNBOOK_REPOSITORY, RunbookRepository } from '../../../../core/ports/runbook.repository';
import { AdminDashboardPageComponent } from './admin-dashboard.page';

describe('AdminDashboardPageComponent', () => {
  beforeEach(async () => {
    localStorage.removeItem('runbook:items:v1');
    sessionStorage.removeItem('runbook:demo-session:v1');

    await TestBed.configureTestingModule({
      imports: [AdminDashboardPageComponent],
      providers: [
        provideRouter([]),
        { provide: RUNBOOK_REPOSITORY, useClass: LocalRunbookRepository },
        { provide: AUTH_PORT, useClass: LocalAuthAdapter },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    localStorage.removeItem('runbook:items:v1');
    sessionStorage.removeItem('runbook:demo-session:v1');
  });

  it('lists all runbooks including drafts and filters by status tab', () => {
    const fixture = TestBed.createComponent(AdminDashboardPageComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('.note-row').length).toBe(SEED_RUNBOOKS.length);

    const tabs = Array.from(el.querySelectorAll('.status-tabs__btn')) as HTMLButtonElement[];
    const draftTab = tabs.find((tab) => tab.textContent?.includes('Borradores'))!;
    draftTab.click();
    fixture.detectChanges();

    const expectedDrafts = SEED_RUNBOOKS.filter((item) => item.status === 'draft').length;
    expect(el.querySelectorAll('.note-row').length).toBe(expectedDrafts);
  });

  it('deletes a runbook via inline confirmation and restores seed dataset', async () => {
    const fixture = TestBed.createComponent(AdminDashboardPageComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const firstDeleteBtn = Array.from(el.querySelectorAll('.note-row__btn')).find(
      (btn) => btn.textContent?.trim() === 'Eliminar',
    ) as HTMLButtonElement;
    firstDeleteBtn.click();
    fixture.detectChanges();

    const confirmDeleteBtn = Array.from(el.querySelectorAll('.note-row__btn')).find(
      (btn) => btn.textContent?.trim() === 'Confirmar borrado',
    ) as HTMLButtonElement;
    confirmDeleteBtn.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(el.querySelectorAll('.note-row').length).toBe(SEED_RUNBOOKS.length - 1);

    const resetBtn = Array.from(el.querySelectorAll('.demo-banner__btn')).find(
      (btn) => btn.textContent?.trim() === 'Restaurar datos demo',
    ) as HTMLButtonElement;
    resetBtn.click();
    fixture.detectChanges();

    const confirmResetBtn = Array.from(el.querySelectorAll('.demo-banner__btn')).find(
      (btn) => btn.textContent?.trim() === 'Confirmar restauración',
    ) as HTMLButtonElement;
    confirmResetBtn.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(el.querySelectorAll('.note-row').length).toBe(SEED_RUNBOOKS.length);
  });

  it('shows Firebase banner and triggers seedInitialData when remote collection is empty', async () => {
    const seedSpy = jasmine.createSpy('seedInitialData').and.resolveTo();
    const emptyItems = signal<readonly Runbook[]>([]);
    const fbSession = signal<AuthSession | null>({
      mode: 'firebase',
      displayName: 'Admin',
      email: 'soberonjuandev@gmail.com',
      isAdmin: true,
    });

    const stubRepo: RunbookRepository = {
      runbooks: emptyItems.asReadonly(),
      getPublished: () => [],
      getBySlug: () => undefined,
      getById: () => undefined,
      create: async () => SEED_RUNBOOKS[0],
      update: async () => SEED_RUNBOOKS[0],
      delete: async () => undefined,
      toggleStatus: async () => SEED_RUNBOOKS[0],
      incrementHelpful: async () => SEED_RUNBOOKS[0],
      seedInitialData: seedSpy,
    };

    const stubAuth: AuthPort = {
      session: fbSession.asReadonly(),
      isAuthenticated: signal(true).asReadonly(),
      supportsGoogleSignIn: true,
      signInDemo: async () => ({ mode: 'demo', displayName: 'Modo Demo', isAdmin: true }),
      signOut: async () => undefined,
    };

    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [AdminDashboardPageComponent],
      providers: [
        provideRouter([]),
        { provide: RUNBOOK_REPOSITORY, useValue: stubRepo },
        { provide: AUTH_PORT, useValue: stubAuth },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(AdminDashboardPageComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Conectado a Firebase · soberonjuandev@gmail.com');

    const seedBtn = Array.from(el.querySelectorAll('.demo-banner__btn')).find((btn) =>
      btn.textContent?.includes('Cargar guías iniciales'),
    ) as HTMLButtonElement;
    seedBtn.click();
    await fixture.whenStable();

    expect(seedSpy).toHaveBeenCalledTimes(1);
  });
});

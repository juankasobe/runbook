import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { LocalAuthAdapter } from '../../../../core/adapters/local-auth.adapter';
import { LocalRunbookRepository } from '../../../../core/adapters/local-runbook.repository';
import { SEED_RUNBOOKS } from '../../../../core/data/seed-runbooks';
import { AUTH_PORT } from '../../../../core/ports/auth.port';
import { RUNBOOK_REPOSITORY } from '../../../../core/ports/runbook.repository';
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
});

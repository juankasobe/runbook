import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { LocalRunbookRepository } from '../../core/adapters/local-runbook.repository';
import { SEED_RUNBOOKS } from '../../core/data/seed-runbooks';
import { RUNBOOK_REPOSITORY } from '../../core/ports/runbook.repository';
import { RunbookDetailPageComponent } from './runbook-detail.page';

describe('RunbookDetailPageComponent', () => {
  const sample = SEED_RUNBOOKS.find((item) => item.status === 'published')!;

  beforeEach(async () => {
    localStorage.removeItem('runbook:items:v1');
    localStorage.removeItem('runbook:checklist:v1');
    sessionStorage.removeItem('runbook:voted:v1');

    await TestBed.configureTestingModule({
      imports: [RunbookDetailPageComponent],
      providers: [
        provideRouter([]),
        { provide: RUNBOOK_REPOSITORY, useClass: LocalRunbookRepository },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    localStorage.removeItem('runbook:items:v1');
    localStorage.removeItem('runbook:checklist:v1');
    sessionStorage.removeItem('runbook:voted:v1');
  });

  it('renders symptom, root cause, and steps for a published runbook slug', () => {
    const fixture = TestBed.createComponent(RunbookDetailPageComponent);
    fixture.componentRef.setInput('slug', sample.slug);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('h1')?.textContent).toContain(sample.title);
    expect(el.textContent).toContain(sample.symptom);
    expect(el.textContent).toContain(sample.rootCause);
    expect(el.querySelectorAll('.step').length).toBe(sample.steps.length);
  });

  it('toggles checklist steps, updates progress, and resets progress', () => {
    const fixture = TestBed.createComponent(RunbookDetailPageComponent);
    fixture.componentRef.setInput('slug', sample.slug);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const firstCheck = el.querySelector('.step__check') as HTMLButtonElement;
    firstCheck.click();
    fixture.detectChanges();

    expect(el.querySelector('.checklist__progress-text')?.textContent).toContain(
      `1 de ${sample.steps.length} verificados`,
    );

    const resetBtn = el.querySelector('.checklist__reset') as HTMLButtonElement;
    resetBtn.click();
    fixture.detectChanges();

    expect(el.querySelector('.checklist__progress-text')?.textContent).toContain(
      `0 de ${sample.steps.length} verificados`,
    );
  });

  it('increments helpfulCount once per session and disables repeat votes', async () => {
    const fixture = TestBed.createComponent(RunbookDetailPageComponent);
    fixture.componentRef.setInput('slug', sample.slug);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const voteBtn = el.querySelector('.detail__helpful-btn') as HTMLButtonElement;

    voteBtn.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(voteBtn.disabled).toBeTrue();
    expect(voteBtn.textContent).toContain('¡Gracias por tu voto!');
    expect(el.querySelector('.detail__helpful-count')?.textContent?.trim()).toBe(
      String(sample.helpfulCount + 1),
    );
  });

  it('renders empty state when slug is missing or draft', () => {
    const draft = SEED_RUNBOOKS.find((item) => item.status === 'draft')!;
    const fixture = TestBed.createComponent(RunbookDetailPageComponent);
    fixture.componentRef.setInput('slug', draft.slug);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-empty-state')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Guía no encontrada');
  });
});

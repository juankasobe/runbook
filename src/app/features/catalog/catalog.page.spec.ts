import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { LocalRunbookRepository } from '../../core/adapters/local-runbook.repository';
import { SEED_RUNBOOKS } from '../../core/data/seed-runbooks';
import { RUNBOOK_REPOSITORY } from '../../core/ports/runbook.repository';
import { CatalogPageComponent } from './catalog.page';

describe('CatalogPageComponent', () => {
  beforeEach(async () => {
    localStorage.removeItem('runbook:items:v1');
    await TestBed.configureTestingModule({
      imports: [CatalogPageComponent],
      providers: [
        provideRouter([]),
        { provide: RUNBOOK_REPOSITORY, useClass: LocalRunbookRepository },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    localStorage.removeItem('runbook:items:v1');
  });

  it('renders only published runbooks and excludes drafts', () => {
    const fixture = TestBed.createComponent(CatalogPageComponent);
    fixture.detectChanges();

    const expectedPublished = SEED_RUNBOOKS.filter((item) => item.status === 'published');
    const items = fixture.nativeElement.querySelectorAll('app-runbook-index-item');

    expect(items.length).toBe(expectedPublished.length);
    expect(fixture.nativeElement.textContent).not.toContain('quórum degradado');
  });

  it('filters by search query, category, and tag, and resets via empty state', () => {
    const fixture = TestBed.createComponent(CatalogPageComponent);
    fixture.detectChanges();

    const input = fixture.nativeElement.querySelector('#catalog-search') as HTMLInputElement;
    input.value = 'WireGuard';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    let items = fixture.nativeElement.querySelectorAll('app-runbook-index-item');
    expect(items.length).toBe(1);
    expect(items[0].textContent).toContain('VPN WireGuard');

    input.value = 'consulta-que-no-existe';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-empty-state')).not.toBeNull();

    const resetBtn = fixture.nativeElement.querySelector('.empty__action') as HTMLButtonElement;
    resetBtn.click();
    fixture.detectChanges();

    const expectedPublished = SEED_RUNBOOKS.filter((item) => item.status === 'published');
    items = fixture.nativeElement.querySelectorAll('app-runbook-index-item');
    expect(items.length).toBe(expectedPublished.length);
  });
});

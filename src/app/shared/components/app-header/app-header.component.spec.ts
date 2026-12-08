import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ThemeService } from '../../../core/services/theme.service';
import { AppHeaderComponent } from './app-header.component';

describe('AppHeaderComponent', () => {
  beforeEach(async () => {
    localStorage.removeItem('runbook:theme');
    await TestBed.configureTestingModule({
      imports: [AppHeaderComponent],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  afterEach(() => {
    localStorage.removeItem('runbook:theme');
  });

  it('renders brand name and navigation links', () => {
    const fixture = TestBed.createComponent(AppHeaderComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.header__logo')?.textContent?.trim()).toBe('Runbook');
    expect(el.textContent).toContain('Índice');
    expect(el.textContent).toContain('Admin');
  });

  it('toggles theme when clicking the theme button', () => {
    const fixture = TestBed.createComponent(AppHeaderComponent);
    const themeService = TestBed.inject(ThemeService);
    fixture.detectChanges();

    const btn = fixture.nativeElement.querySelector('.header__theme-btn') as HTMLButtonElement;
    expect(themeService.theme()).toBe('light');

    btn.click();
    fixture.detectChanges();

    expect(themeService.theme()).toBe('dark');
    expect(btn.textContent).toContain('Modo papel');
  });
});

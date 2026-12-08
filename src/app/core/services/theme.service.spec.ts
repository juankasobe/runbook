import { TestBed } from '@angular/core/testing';
import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  beforeEach(() => {
    localStorage.removeItem('runbook:theme');
    delete document.documentElement.dataset['theme'];
    TestBed.configureTestingModule({});
  });

  afterEach(() => {
    localStorage.removeItem('runbook:theme');
    delete document.documentElement.dataset['theme'];
  });

  it('defaults to light paper theme when no preference is stored', () => {
    const service = TestBed.inject(ThemeService);

    expect(service.theme()).toBe('light');
    expect(service.isDark()).toBeFalse();
    expect(document.documentElement.dataset['theme']).toBe('light');
  });

  it('toggles between light and dark and persists to localStorage', () => {
    const service = TestBed.inject(ThemeService);

    service.toggle();

    expect(service.theme()).toBe('dark');
    expect(service.isDark()).toBeTrue();
    expect(localStorage.getItem('runbook:theme')).toBe('dark');
    expect(document.documentElement.dataset['theme']).toBe('dark');

    service.toggle();

    expect(service.theme()).toBe('light');
    expect(localStorage.getItem('runbook:theme')).toBe('light');
  });

  it('restores a previously saved dark theme on initialization', () => {
    localStorage.setItem('runbook:theme', 'dark');

    const service = TestBed.inject(ThemeService);

    expect(service.theme()).toBe('dark');
    expect(document.documentElement.dataset['theme']).toBe('dark');
  });
});

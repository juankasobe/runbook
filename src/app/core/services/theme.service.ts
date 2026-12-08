import { DOCUMENT } from '@angular/common';
import { Injectable, computed, inject, signal } from '@angular/core';

export type ThemeMode = 'light' | 'dark';

const THEME_STORAGE_KEY = 'runbook:theme';

/** Manages the editorial Paper (light) and Espresso (dark) color themes. */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly themeSignal = signal<ThemeMode>(this.readInitialTheme());

  readonly theme = this.themeSignal.asReadonly();
  readonly isDark = computed(() => this.themeSignal() === 'dark');

  constructor() {
    this.applyTheme(this.themeSignal());
  }

  toggle(): void {
    this.setTheme(this.themeSignal() === 'light' ? 'dark' : 'light');
  }

  setTheme(mode: ThemeMode): void {
    this.themeSignal.set(mode);
    this.applyTheme(mode);
    this.persistTheme(mode);
  }

  private readInitialTheme(): ThemeMode {
    try {
      const saved = this.document.defaultView?.localStorage?.getItem(THEME_STORAGE_KEY);
      return saved === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  }

  private applyTheme(mode: ThemeMode): void {
    this.document.documentElement.dataset['theme'] = mode;
  }

  private persistTheme(mode: ThemeMode): void {
    try {
      this.document.defaultView?.localStorage?.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      // Ignore storage quota or privacy-mode restrictions.
    }
  }
}

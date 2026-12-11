import { DOCUMENT } from '@angular/common';
import { Injectable, computed, inject, signal } from '@angular/core';
import { AuthSession } from '../models/runbook.model';
import { AuthPort } from '../ports/auth.port';

const SESSION_KEY = 'runbook:demo-session:v1';

/** SessionStorage-backed authentication adapter for 1-click Demo Mode. */
@Injectable()
export class LocalAuthAdapter implements AuthPort {
  private readonly document = inject(DOCUMENT);
  private readonly sessionSignal = signal<AuthSession | null>(this.readStoredSession());

  readonly session = this.sessionSignal.asReadonly();
  readonly isAuthenticated = computed(() => this.sessionSignal() !== null);
  readonly supportsGoogleSignIn = false;

  async signInDemo(): Promise<AuthSession> {
    const demoSession: AuthSession = {
      mode: 'demo',
      displayName: 'Modo Demo',
      isAdmin: true,
    };

    this.sessionSignal.set(demoSession);
    this.writeStoredSession(demoSession);
    return demoSession;
  }

  async signOut(): Promise<void> {
    this.sessionSignal.set(null);
    try {
      this.document.defaultView?.sessionStorage?.removeItem(SESSION_KEY);
    } catch {
      // Ignore storage restrictions.
    }
  }

  async getIdToken(): Promise<string | null> {
    return null;
  }

  private readStoredSession(): AuthSession | null {
    try {
      const raw = this.document.defaultView?.sessionStorage?.getItem(SESSION_KEY);
      if (!raw) {
        return null;
      }
      const parsed = JSON.parse(raw) as Partial<AuthSession>;
      if (parsed && parsed.mode === 'demo' && parsed.isAdmin === true) {
        return {
          mode: 'demo',
          displayName: parsed.displayName ?? 'Modo Demo',
          isAdmin: true,
        };
      }
    } catch {
      // Ignore malformed sessionStorage payloads.
    }
    return null;
  }

  private writeStoredSession(session: AuthSession): void {
    try {
      this.document.defaultView?.sessionStorage?.setItem(SESSION_KEY, JSON.stringify(session));
    } catch {
      // Ignore storage quota or privacy-mode restrictions.
    }
  }
}

import { InjectionToken, Signal } from '@angular/core';
import { AuthSession } from '../models/runbook.model';

/** Authentication port decoupling Admin UI/guards from Demo Mode or Firebase Auth. */
export interface AuthPort {
  readonly session: Signal<AuthSession | null>;
  readonly isAuthenticated: Signal<boolean>;
  readonly supportsGoogleSignIn: boolean;

  signInWithGoogle?(): Promise<AuthSession>;
  signInDemo(): Promise<AuthSession>;
  signOut(): Promise<void>;
  getIdToken?(): Promise<string | null>;
}

export const AUTH_PORT = new InjectionToken<AuthPort>('AUTH_PORT');

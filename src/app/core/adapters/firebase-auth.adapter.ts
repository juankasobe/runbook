import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import {
  GoogleAuthProvider,
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { environment } from '../../../environments/environment';
import { FirebaseService } from '../firebase/firebase.service';
import { AuthSession } from '../models/runbook.model';
import { AuthPort } from '../ports/auth.port';

const DEMO_SESSION_KEY = 'runbook:demo-session:v1';

/** Checks whether a Firebase Auth user matches the configured verified admin email. */
export function isAuthorizedAdminEmail(
  email: string | null | undefined,
  emailVerified: boolean,
  adminEmail: string,
): boolean {
  if (!email || !emailVerified || !adminEmail) {
    return false;
  }
  return email.trim().toLowerCase() === adminEmail.trim().toLowerCase();
}

/** Authentication adapter supporting Google Sign-In for admin and isolated local Demo Mode. */
@Injectable()
export class FirebaseAuthAdapter implements AuthPort {
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly firebaseService = inject(FirebaseService);

  private readonly firebaseSession = signal<AuthSession | null>(null);
  private readonly demoSession = signal<AuthSession | null>(this.readStoredDemoSession());

  readonly supportsGoogleSignIn = true;
  readonly session = computed(() => this.firebaseSession() ?? this.demoSession());
  readonly isAuthenticated = computed(() => this.session() !== null);

  constructor() {
    if (this.firebaseService.isConfigured) {
      const auth = this.firebaseService.getAuthInstance();
      const unsubscribe = onAuthStateChanged(auth, (user) => {
        this.syncFirebaseUser(user);
      });
      this.destroyRef.onDestroy(() => unsubscribe());
    }
  }

  async signInWithGoogle(): Promise<AuthSession> {
    const auth = this.firebaseService.getAuthInstance();
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });

    const credential = await signInWithPopup(auth, provider);
    const user = credential.user;

    if (!isAuthorizedAdminEmail(user.email, user.emailVerified, environment.adminEmail)) {
      await firebaseSignOut(auth);
      throw new Error('Esta cuenta de Google no tiene permisos de administrador.');
    }

    this.clearDemoSession();
    const adminSession: AuthSession = {
      mode: 'firebase',
      displayName: user.displayName || user.email || 'Administrador',
      email: user.email ?? undefined,
      isAdmin: true,
    };
    this.firebaseSession.set(adminSession);
    return adminSession;
  }

  async signInDemo(): Promise<AuthSession> {
    const demo: AuthSession = {
      mode: 'demo',
      displayName: 'Modo Demo',
      isAdmin: true,
    };
    this.demoSession.set(demo);
    this.writeStoredDemoSession(demo);
    return demo;
  }

  async signOut(): Promise<void> {
    this.clearDemoSession();

    if (this.firebaseService.isConfigured) {
      const auth = this.firebaseService.getAuthInstance();
      if (auth.currentUser) {
        await firebaseSignOut(auth);
      }
    }
    this.firebaseSession.set(null);
  }

  async getIdToken(): Promise<string | null> {
    if (!this.firebaseService.isConfigured) {
      return null;
    }
    const auth = this.firebaseService.getAuthInstance();
    if (!auth.currentUser) {
      return null;
    }
    return auth.currentUser.getIdToken();
  }

  private syncFirebaseUser(user: User | null): void {
    if (!user || !isAuthorizedAdminEmail(user.email, user.emailVerified, environment.adminEmail)) {
      this.firebaseSession.set(null);
      return;
    }

    this.clearDemoSession();
    this.firebaseSession.set({
      mode: 'firebase',
      displayName: user.displayName || user.email || 'Administrador',
      email: user.email ?? undefined,
      isAdmin: true,
    });
  }

  private readStoredDemoSession(): AuthSession | null {
    try {
      const raw = this.document.defaultView?.sessionStorage?.getItem(DEMO_SESSION_KEY);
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

  private writeStoredDemoSession(session: AuthSession): void {
    try {
      this.document.defaultView?.sessionStorage?.setItem(DEMO_SESSION_KEY, JSON.stringify(session));
    } catch {
      // Ignore storage quota or privacy-mode restrictions.
    }
  }

  private clearDemoSession(): void {
    this.demoSession.set(null);
    try {
      this.document.defaultView?.sessionStorage?.removeItem(DEMO_SESSION_KEY);
    } catch {
      // Ignore storage errors.
    }
  }
}

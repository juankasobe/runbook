import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { AuthSession } from '../models/runbook.model';
import { AUTH_PORT, AuthPort } from '../ports/auth.port';
import { adminAuthGuard } from './admin-auth.guard';

describe('adminAuthGuard', () => {
  function setup(authenticated: boolean): void {
    const sessionSig = signal<AuthSession | null>(
      authenticated ? { mode: 'demo', displayName: 'Modo Demo', isAdmin: true } : null,
    );
    const stubAuth: AuthPort = {
      session: sessionSig.asReadonly(),
      isAuthenticated: signal(authenticated).asReadonly(),
      supportsGoogleSignIn: false,
      signInDemo: async () => ({ mode: 'demo', displayName: 'Modo Demo', isAdmin: true }),
      signOut: async () => undefined,
    };

    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AUTH_PORT, useValue: stubAuth }],
    });
  }

  it('allows navigation when authenticated', () => {
    setup(true);
    const result = TestBed.runInInjectionContext(() =>
      adminAuthGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    );
    expect(result).toBeTrue();
  });

  it('redirects to /admin/login when unauthenticated', () => {
    setup(false);
    const result = TestBed.runInInjectionContext(() =>
      adminAuthGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    );
    expect(result instanceof UrlTree).toBeTrue();
    expect((result as UrlTree).toString()).toBe('/admin/login');
  });
});

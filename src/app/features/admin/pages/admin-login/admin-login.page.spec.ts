import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { LocalAuthAdapter } from '../../../../core/adapters/local-auth.adapter';
import { AuthSession } from '../../../../core/models/runbook.model';
import { AUTH_PORT, AuthPort } from '../../../../core/ports/auth.port';
import { AdminLoginPageComponent } from './admin-login.page';

describe('AdminLoginPageComponent', () => {
  afterEach(() => {
    sessionStorage.removeItem('runbook:demo-session:v1');
  });

  it('signs into Demo Mode and navigates to /admin when Google is disabled', async () => {
    sessionStorage.removeItem('runbook:demo-session:v1');
    await TestBed.configureTestingModule({
      imports: [AdminLoginPageComponent],
      providers: [provideRouter([]), { provide: AUTH_PORT, useClass: LocalAuthAdapter }],
    }).compileComponents();

    const router = TestBed.inject(Router);
    const auth = TestBed.inject(AUTH_PORT);
    const navSpy = spyOn(router, 'navigateByUrl').and.resolveTo(true);

    const fixture = TestBed.createComponent(AdminLoginPageComponent);
    fixture.detectChanges();

    const btn = fixture.nativeElement.querySelector('.login-card__demo') as HTMLButtonElement;
    btn.click();
    await fixture.whenStable();

    expect(auth.isAuthenticated()).toBeTrue();
    expect(navSpy).toHaveBeenCalledWith('/admin');
  });

  it('supports Google Sign-In and shows an error when unauthorized account rejects', async () => {
    const sessionSig = signal<AuthSession | null>(null);
    const stubAuth: AuthPort = {
      session: sessionSig.asReadonly(),
      isAuthenticated: signal(false).asReadonly(),
      supportsGoogleSignIn: true,
      signInWithGoogle: async () => {
        throw new Error('Esta cuenta de Google no tiene permisos de administrador.');
      },
      signInDemo: async () => ({ mode: 'demo', displayName: 'Modo Demo', isAdmin: true }),
      signOut: async () => undefined,
    };

    await TestBed.configureTestingModule({
      imports: [AdminLoginPageComponent],
      providers: [provideRouter([]), { provide: AUTH_PORT, useValue: stubAuth }],
    }).compileComponents();

    const fixture = TestBed.createComponent(AdminLoginPageComponent);
    fixture.detectChanges();

    const googleBtn = fixture.nativeElement.querySelector('.login-card__google') as HTMLButtonElement;
    googleBtn.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.login-card__error')?.textContent).toContain(
      'no tiene permisos de administrador',
    );
  });
});

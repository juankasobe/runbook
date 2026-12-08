import { TestBed } from '@angular/core/testing';
import { AUTH_PORT } from '../ports/auth.port';
import { FirebaseAuthAdapter, isAuthorizedAdminEmail } from './firebase-auth.adapter';

const DEMO_SESSION_KEY = 'runbook:demo-session:v1';

describe('isAuthorizedAdminEmail', () => {
  it('accepts matching verified admin email regardless of casing/whitespace', () => {
    expect(
      isAuthorizedAdminEmail('  SoberonJuanDev@gmail.com ', true, 'soberonjuandev@gmail.com'),
    ).toBeTrue();
  });

  it('rejects unverified emails, mismatched emails, or missing values', () => {
    expect(isAuthorizedAdminEmail('soberonjuandev@gmail.com', false, 'soberonjuandev@gmail.com')).toBeFalse();
    expect(isAuthorizedAdminEmail('intruder@example.com', true, 'soberonjuandev@gmail.com')).toBeFalse();
    expect(isAuthorizedAdminEmail(null, true, 'soberonjuandev@gmail.com')).toBeFalse();
  });
});

describe('FirebaseAuthAdapter (Demo isolation)', () => {
  beforeEach(() => {
    sessionStorage.removeItem(DEMO_SESSION_KEY);
    TestBed.configureTestingModule({
      providers: [{ provide: AUTH_PORT, useClass: FirebaseAuthAdapter }],
    });
  });

  afterEach(() => {
    sessionStorage.removeItem(DEMO_SESSION_KEY);
  });

  it('supports isolated local Demo Mode without touching Firebase Auth', async () => {
    const auth = TestBed.inject(AUTH_PORT);
    expect(auth.supportsGoogleSignIn).toBeTrue();
    expect(auth.isAuthenticated()).toBeFalse();

    const session = await auth.signInDemo();
    expect(session.mode).toBe('demo');
    expect(auth.isAuthenticated()).toBeTrue();
    expect(sessionStorage.getItem(DEMO_SESSION_KEY)).toContain('"mode":"demo"');

    await auth.signOut();
    expect(auth.isAuthenticated()).toBeFalse();
    expect(sessionStorage.getItem(DEMO_SESSION_KEY)).toBeNull();
  });
});

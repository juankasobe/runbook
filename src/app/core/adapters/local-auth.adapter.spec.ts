import { TestBed } from '@angular/core/testing';
import { LocalAuthAdapter } from './local-auth.adapter';

const SESSION_KEY = 'runbook:demo-session:v1';

describe('LocalAuthAdapter', () => {
  beforeEach(() => {
    sessionStorage.removeItem(SESSION_KEY);
    TestBed.configureTestingModule({
      providers: [LocalAuthAdapter],
    });
  });

  afterEach(() => {
    sessionStorage.removeItem(SESSION_KEY);
  });

  it('starts unauthenticated and signs into Demo Mode', async () => {
    const adapter = TestBed.inject(LocalAuthAdapter);
    expect(adapter.isAuthenticated()).toBeFalse();
    expect(adapter.session()).toBeNull();

    const session = await adapter.signInDemo();
    expect(session.mode).toBe('demo');
    expect(session.isAdmin).toBeTrue();
    expect(adapter.isAuthenticated()).toBeTrue();
    expect(sessionStorage.getItem(SESSION_KEY)).toContain('demo');
  });

  it('clears session on signOut', async () => {
    const adapter = TestBed.inject(LocalAuthAdapter);
    await adapter.signInDemo();
    await adapter.signOut();

    expect(adapter.isAuthenticated()).toBeFalse();
    expect(sessionStorage.getItem(SESSION_KEY)).toBeNull();
  });
});

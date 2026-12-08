import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { LocalAuthAdapter } from '../../../../core/adapters/local-auth.adapter';
import { AUTH_PORT } from '../../../../core/ports/auth.port';
import { AdminLoginPageComponent } from './admin-login.page';

describe('AdminLoginPageComponent', () => {
  beforeEach(async () => {
    sessionStorage.removeItem('runbook:demo-session:v1');
    await TestBed.configureTestingModule({
      imports: [AdminLoginPageComponent],
      providers: [provideRouter([]), { provide: AUTH_PORT, useClass: LocalAuthAdapter }],
    }).compileComponents();
  });

  afterEach(() => {
    sessionStorage.removeItem('runbook:demo-session:v1');
  });

  it('signs into Demo Mode and navigates to /admin on CTA click', async () => {
    const router = TestBed.inject(Router);
    const auth = TestBed.inject(AUTH_PORT);
    const navSpy = spyOn(router, 'navigateByUrl').and.resolveTo(true);

    const fixture = TestBed.createComponent(AdminLoginPageComponent);
    fixture.detectChanges();

    const btn = fixture.nativeElement.querySelector('.login-card__cta') as HTMLButtonElement;
    btn.click();
    await fixture.whenStable();

    expect(auth.isAuthenticated()).toBeTrue();
    expect(navSpy).toHaveBeenCalledWith('/admin');
  });
});

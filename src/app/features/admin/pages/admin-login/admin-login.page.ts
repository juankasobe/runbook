import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AUTH_PORT } from '../../../../core/ports/auth.port';

/** Editorial login screen offering Google Sign-In for admin and 1-click isolated Demo Mode. */
@Component({
  selector: 'app-admin-login-page',
  imports: [RouterLink],
  templateUrl: './admin-login.page.html',
  styleUrl: './admin-login.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminLoginPageComponent {
  private readonly auth = inject(AUTH_PORT);
  private readonly router = inject(Router);

  protected readonly supportsGoogle = this.auth.supportsGoogleSignIn;
  protected readonly entering = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  constructor() {
    effect(() => {
      if (this.auth.isAuthenticated()) {
        void this.router.navigateByUrl('/admin');
      }
    });
  }

  protected async signInWithGoogle(): Promise<void> {
    if (this.entering() || !this.auth.signInWithGoogle) {
      return;
    }

    this.errorMessage.set(null);
    this.entering.set(true);
    try {
      await this.auth.signInWithGoogle();
      await this.router.navigateByUrl('/admin');
    } catch (error) {
      const message =
        error instanceof Error && error.message
          ? error.message
          : 'No se pudo iniciar sesión con Google.';
      this.errorMessage.set(message);
    } finally {
      this.entering.set(false);
    }
  }

  protected async enterDemoMode(): Promise<void> {
    if (this.entering()) {
      return;
    }

    this.errorMessage.set(null);
    this.entering.set(true);
    try {
      await this.auth.signInDemo();
      await this.router.navigateByUrl('/admin');
    } finally {
      this.entering.set(false);
    }
  }
}

import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AUTH_PORT } from '../../../../core/ports/auth.port';

/** Editorial login screen offering 1-click Demo Mode entry for portfolio reviewers. */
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

  protected readonly entering = signal(false);

  constructor() {
    effect(() => {
      if (this.auth.isAuthenticated()) {
        void this.router.navigateByUrl('/admin');
      }
    });
  }

  protected async enterDemoMode(): Promise<void> {
    if (this.entering()) {
      return;
    }

    this.entering.set(true);
    try {
      await this.auth.signInDemo();
      await this.router.navigateByUrl('/admin');
    } finally {
      this.entering.set(false);
    }
  }
}

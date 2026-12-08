import { ApplicationConfig, provideZoneChangeDetection } from '@angular/core';
import { provideRouter, withComponentInputBinding, withViewTransitions } from '@angular/router';
import { LocalAuthAdapter } from './core/adapters/local-auth.adapter';
import { LocalRunbookRepository } from './core/adapters/local-runbook.repository';
import { AUTH_PORT } from './core/ports/auth.port';
import { RUNBOOK_REPOSITORY } from './core/ports/runbook.repository';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes, withViewTransitions(), withComponentInputBinding()),
    { provide: RUNBOOK_REPOSITORY, useClass: LocalRunbookRepository },
    { provide: AUTH_PORT, useClass: LocalAuthAdapter },
  ],
};

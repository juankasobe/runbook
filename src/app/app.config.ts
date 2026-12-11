import { ApplicationConfig, provideZoneChangeDetection } from '@angular/core';
import { provideRouter, withComponentInputBinding, withViewTransitions } from '@angular/router';
import { environment } from '../environments/environment';
import { FirebaseAuthAdapter } from './core/adapters/firebase-auth.adapter';
import { FirestoreRunbookRepository } from './core/adapters/firestore-runbook.repository';
import { GeminiRunbookAiAdapter } from './core/adapters/gemini-runbook-ai.adapter';
import { LocalAuthAdapter } from './core/adapters/local-auth.adapter';
import { LocalRunbookRepository } from './core/adapters/local-runbook.repository';
import { AUTH_PORT } from './core/ports/auth.port';
import { RUNBOOK_AI_PORT } from './core/ports/runbook-ai.port';
import { RUNBOOK_REPOSITORY } from './core/ports/runbook.repository';
import { routes } from './app.routes';

const useFirebase = environment.dataSource === 'firebase';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes, withViewTransitions(), withComponentInputBinding()),
    LocalRunbookRepository,
    {
      provide: RUNBOOK_REPOSITORY,
      useClass: useFirebase ? FirestoreRunbookRepository : LocalRunbookRepository,
    },
    {
      provide: AUTH_PORT,
      useClass: useFirebase ? FirebaseAuthAdapter : LocalAuthAdapter,
    },
    {
      provide: RUNBOOK_AI_PORT,
      useClass: GeminiRunbookAiAdapter,
    },
  ],
};

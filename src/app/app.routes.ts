import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    title: 'Runbook — Índice de operaciones',
    loadComponent: () =>
      import('./features/catalog/catalog.page').then((m) => m.CatalogPageComponent),
  },
  {
    path: 'runbooks/:slug',
    title: 'Runbook — Guía de resolución',
    loadComponent: () =>
      import('./features/runbook-detail/runbook-detail.page').then(
        (m) => m.RunbookDetailPageComponent,
      ),
  },
  {
    path: 'admin',
    loadChildren: () =>
      import('./features/admin/admin.routes').then((m) => m.ADMIN_ROUTES),
  },
  {
    path: '**',
    redirectTo: '',
  },
];

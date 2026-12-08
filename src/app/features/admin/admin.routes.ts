import { Routes } from '@angular/router';
import { adminAuthGuard } from '../../core/guards/admin-auth.guard';

export const ADMIN_ROUTES: Routes = [
  {
    path: 'login',
    title: 'Runbook — Acceso Admin',
    loadComponent: () =>
      import('./pages/admin-login/admin-login.page').then((m) => m.AdminLoginPageComponent),
  },
  {
    path: '',
    canActivate: [adminAuthGuard],
    title: 'Runbook — Estudio Admin',
    loadComponent: () =>
      import('./pages/admin-dashboard/admin-dashboard.page').then(
        (m) => m.AdminDashboardPageComponent,
      ),
  },
  {
    path: 'new',
    canActivate: [adminAuthGuard],
    title: 'Runbook — Nueva guía',
    loadComponent: () =>
      import('./pages/runbook-editor/runbook-editor.page').then(
        (m) => m.RunbookEditorPageComponent,
      ),
  },
  {
    path: 'edit/:id',
    canActivate: [adminAuthGuard],
    title: 'Runbook — Editar guía',
    loadComponent: () =>
      import('./pages/runbook-editor/runbook-editor.page').then(
        (m) => m.RunbookEditorPageComponent,
      ),
  },
];

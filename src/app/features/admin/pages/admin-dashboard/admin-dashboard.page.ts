import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { RunbookStatus } from '../../../../core/models/runbook.model';
import { AUTH_PORT } from '../../../../core/ports/auth.port';
import { RUNBOOK_REPOSITORY } from '../../../../core/ports/runbook.repository';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state.component';

export type AdminStatusFilter = 'all' | RunbookStatus;

/** Admin workspace listing published/draft runbooks with inline delete and seed/demo controls. */
@Component({
  selector: 'app-admin-dashboard-page',
  imports: [RouterLink, EmptyStateComponent],
  templateUrl: './admin-dashboard.page.html',
  styleUrl: './admin-dashboard.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminDashboardPageComponent {
  private readonly repository = inject(RUNBOOK_REPOSITORY);
  private readonly auth = inject(AUTH_PORT);
  private readonly router = inject(Router);

  protected readonly statusFilter = signal<AdminStatusFilter>('all');
  protected readonly searchQuery = signal('');
  protected readonly pendingDeleteId = signal<string | null>(null);
  protected readonly confirmingReset = signal(false);
  protected readonly seeding = signal(false);
  protected readonly actionError = signal<string | null>(null);

  protected readonly allRunbooks = this.repository.runbooks;
  protected readonly isFirebaseSession = computed(() => this.auth.session()?.mode === 'firebase');
  protected readonly sessionEmail = computed(() => this.auth.session()?.email ?? '');

  protected readonly publishedCount = computed(
    () => this.allRunbooks().filter((item) => item.status === 'published').length,
  );

  protected readonly draftCount = computed(
    () => this.allRunbooks().filter((item) => item.status === 'draft').length,
  );

  protected readonly filteredRunbooks = computed(() => {
    const status = this.statusFilter();
    const query = this.searchQuery().trim().toLowerCase();

    return this.allRunbooks()
      .filter((item) => {
        if (status !== 'all' && item.status !== status) {
          return false;
        }
        if (!query) {
          return true;
        }
        const haystack = [item.title, item.category, ...item.tags].join(' ').toLowerCase();
        return haystack.includes(query);
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  });

  protected setStatusFilter(filter: AdminStatusFilter): void {
    this.statusFilter.set(filter);
  }

  protected onSearchInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.searchQuery.set(target.value);
  }

  protected clearSearchAndFilter(): void {
    this.statusFilter.set('all');
    this.searchQuery.set('');
  }

  protected async toggleStatus(id: string): Promise<void> {
    this.actionError.set(null);
    try {
      await this.repository.toggleStatus(id);
    } catch {
      this.actionError.set('No se pudo actualizar el estado de la guía.');
    }
  }

  protected requestDelete(id: string): void {
    this.pendingDeleteId.set(id);
  }

  protected cancelDelete(): void {
    this.pendingDeleteId.set(null);
  }

  protected async confirmDelete(id: string): Promise<void> {
    this.actionError.set(null);
    try {
      await this.repository.delete(id);
      this.pendingDeleteId.set(null);
    } catch {
      this.actionError.set('No se pudo eliminar la guía.');
    }
  }

  protected requestResetDemo(): void {
    this.confirmingReset.set(true);
  }

  protected cancelResetDemo(): void {
    this.confirmingReset.set(false);
  }

  protected async confirmResetDemo(): Promise<void> {
    await this.repository.resetDemoData?.();
    this.confirmingReset.set(false);
    this.pendingDeleteId.set(null);
  }

  protected async seedInitialData(): Promise<void> {
    if (!this.repository.seedInitialData || this.seeding()) {
      return;
    }

    this.actionError.set(null);
    this.seeding.set(true);
    try {
      await this.repository.seedInitialData();
    } catch {
      this.actionError.set('No se pudieron cargar las guías iniciales en Firestore.');
    } finally {
      this.seeding.set(false);
    }
  }

  protected async signOut(): Promise<void> {
    await this.auth.signOut();
    await this.router.navigateByUrl('/admin/login');
  }
}

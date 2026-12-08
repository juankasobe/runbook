import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { RUNBOOK_REPOSITORY } from '../../core/ports/runbook.repository';
import { ChecklistProgressService } from '../../core/services/checklist-progress.service';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { GuideTocComponent } from './components/guide-toc/guide-toc.component';
import { StepChecklistComponent } from './components/step-checklist/step-checklist.component';

const VOTED_STORAGE_KEY = 'runbook:voted:v1';
const DATE_FORMATTER = new Intl.DateTimeFormat('es', { dateStyle: 'long' });

/** Editorial field-manual detail view with interactive checklist, commands, and helpful vote. */
@Component({
  selector: 'app-runbook-detail-page',
  imports: [RouterLink, StepChecklistComponent, GuideTocComponent, EmptyStateComponent],
  templateUrl: './runbook-detail.page.html',
  styleUrl: './runbook-detail.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RunbookDetailPageComponent {
  private readonly repository = inject(RUNBOOK_REPOSITORY);
  private readonly checklistService = inject(ChecklistProgressService);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);

  private readonly votedIds = signal<readonly string[]>(this.readVotedIds());
  protected readonly voting = signal(false);

  readonly slug = input.required<string>();

  protected readonly runbook = computed(() =>
    this.repository
      .runbooks()
      .find((item) => item.slug === this.slug() && item.status === 'published'),
  );

  protected readonly formattedDate = computed(() => {
    const item = this.runbook();
    if (!item) {
      return '';
    }
    const parsed = new Date(item.updatedAt);
    return Number.isNaN(parsed.getTime()) ? '' : DATE_FORMATTER.format(parsed);
  });

  protected readonly checkedOrders = computed(() => {
    const item = this.runbook();
    return item ? this.checklistService.getCheckedOrders(item.id) : [];
  });

  protected readonly hasVoted = computed(() => {
    const item = this.runbook();
    return item ? this.votedIds().includes(item.id) : false;
  });

  protected onToggleStep(order: number): void {
    const item = this.runbook();
    if (item) {
      this.checklistService.toggleStep(item.id, order);
    }
  }

  protected onResetChecklist(): void {
    const item = this.runbook();
    if (item) {
      this.checklistService.reset(item.id);
    }
  }

  protected async markHelpful(): Promise<void> {
    const item = this.runbook();
    if (!item || this.hasVoted() || this.voting()) {
      return;
    }

    this.voting.set(true);
    try {
      await this.repository.incrementHelpful(item.id);
      const updatedVotes = [...this.votedIds(), item.id];
      this.votedIds.set(updatedVotes);
      this.writeVotedIds(updatedVotes);
    } finally {
      this.voting.set(false);
    }
  }

  protected goToCatalog(): void {
    void this.router.navigateByUrl('/');
  }

  private readVotedIds(): string[] {
    try {
      const raw = this.document.defaultView?.sessionStorage?.getItem(VOTED_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          return parsed.filter((id): id is string => typeof id === 'string');
        }
      }
    } catch {
      // Ignore storage access errors.
    }
    return [];
  }

  private writeVotedIds(ids: readonly string[]): void {
    try {
      this.document.defaultView?.sessionStorage?.setItem(VOTED_STORAGE_KEY, JSON.stringify(ids));
    } catch {
      // Ignore storage access errors.
    }
  }
}

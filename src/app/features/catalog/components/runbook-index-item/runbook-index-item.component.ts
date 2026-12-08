import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Runbook } from '../../../../core/models/runbook.model';

const DATE_FORMATTER = new Intl.DateTimeFormat('es', { dateStyle: 'medium' });

/** Rule-separated editorial index entry linking directly to a runbook guide. */
@Component({
  selector: 'app-runbook-index-item',
  imports: [RouterLink],
  templateUrl: './runbook-index-item.component.html',
  styleUrl: './runbook-index-item.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RunbookIndexItemComponent {
  readonly runbook = input.required<Runbook>();

  protected readonly formattedDate = computed(() => {
    const parsed = new Date(this.runbook().updatedAt);
    return Number.isNaN(parsed.getTime()) ? '' : DATE_FORMATTER.format(parsed);
  });
}

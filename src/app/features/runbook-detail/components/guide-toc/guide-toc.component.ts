import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RunbookStep } from '../../../../core/models/runbook.model';

/** Sticky desktop margin index highlighting completed resolution steps. */
@Component({
  selector: 'app-guide-toc',
  templateUrl: './guide-toc.component.html',
  styleUrl: './guide-toc.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GuideTocComponent {
  readonly steps = input.required<readonly RunbookStep[]>();
  readonly checkedOrders = input.required<readonly number[]>();

  protected isCompleted(order: number): boolean {
    return this.checkedOrders().includes(order);
  }
}

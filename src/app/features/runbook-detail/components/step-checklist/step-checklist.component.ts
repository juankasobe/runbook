import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RunbookStep } from '../../../../core/models/runbook.model';
import { CommandBlockComponent } from '../../../../shared/components/command-block/command-block.component';

/** Interactive resolution steps with sage progress bar and copyable commands. */
@Component({
  selector: 'app-step-checklist',
  imports: [CommandBlockComponent],
  templateUrl: './step-checklist.component.html',
  styleUrl: './step-checklist.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StepChecklistComponent {
  readonly steps = input.required<readonly RunbookStep[]>();
  readonly checkedOrders = input.required<readonly number[]>();

  readonly toggleStep = output<number>();
  readonly resetChecklist = output<void>();

  protected readonly completedCount = computed(() => {
    const checked = new Set(this.checkedOrders());
    return this.steps().filter((step) => checked.has(step.order)).length;
  });

  protected readonly progressPercent = computed(() => {
    const total = this.steps().length;
    return total > 0 ? Math.round((this.completedCount() / total) * 100) : 0;
  });

  protected isChecked(order: number): boolean {
    return this.checkedOrders().includes(order);
  }
}

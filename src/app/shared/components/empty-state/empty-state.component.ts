import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/** Editorial empty state message with optional reset/navigation action. */
@Component({
  selector: 'app-empty-state',
  templateUrl: './empty-state.component.html',
  styleUrl: './empty-state.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmptyStateComponent {
  readonly title = input.required<string>();
  readonly description = input<string>('');
  readonly actionLabel = input<string | null>(null);
  readonly action = output<void>();
}

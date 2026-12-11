import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  effect,
  inject,
  input,
  output,
} from '@angular/core';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';

export type StepFormGroup = FormGroup<{
  title: FormControl<string>;
  detail: FormControl<string>;
  command: FormControl<string>;
}>;

/** Strongly-typed reactive list editor for ordered resolution steps. */
@Component({
  selector: 'app-step-list-editor',
  imports: [ReactiveFormsModule],
  templateUrl: './step-list-editor.component.html',
  styleUrl: './step-list-editor.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StepListEditorComponent {
  private readonly cdr = inject(ChangeDetectorRef);

  readonly stepsArray = input.required<FormArray<StepFormGroup>>();

  readonly addStep = output<void>();
  readonly removeStep = output<number>();
  readonly moveStep = output<{ from: number; to: number }>();

  constructor() {
    effect((onCleanup) => {
      const subscription = this.stepsArray().events.subscribe(() => {
        this.cdr.markForCheck();
      });
      onCleanup(() => subscription.unsubscribe());
    });
  }

  protected hasError(group: StepFormGroup, field: 'title' | 'detail'): boolean {
    const control = group.controls[field];
    return control.invalid && control.touched;
  }
}

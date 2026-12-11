import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  RunbookCategory,
  RunbookDraft,
  RunbookStatus,
  RunbookStep,
} from '../../../../core/models/runbook.model';
import { RunbookAiGenerateResult } from '../../../../core/models/runbook-ai.model';
import { AUTH_PORT } from '../../../../core/ports/auth.port';
import { RUNBOOK_REPOSITORY } from '../../../../core/ports/runbook.repository';
import { slugify } from '../../../../core/utils/slugify.util';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state.component';
import { AiDraftPanelComponent } from '../../components/ai-draft-panel/ai-draft-panel.component';
import {
  StepFormGroup,
  StepListEditorComponent,
} from '../../components/step-list-editor/step-list-editor.component';

const CATEGORIES: readonly RunbookCategory[] = ['Odoo', 'Network', 'Hardware', 'Software'];

/** Reactive form editor for creating and updating runbooks with ordered steps. */
@Component({
  selector: 'app-runbook-editor-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    StepListEditorComponent,
    AiDraftPanelComponent,
    EmptyStateComponent,
  ],
  templateUrl: './runbook-editor.page.html',
  styleUrl: './runbook-editor.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RunbookEditorPageComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly repository = inject(RUNBOOK_REPOSITORY);
  private readonly authPort = inject(AUTH_PORT, { optional: true });
  private readonly router = inject(Router);

  readonly id = input<string | undefined>(undefined);

  protected readonly categories = CATEGORIES;
  protected readonly saving = signal(false);
  protected readonly notFound = signal(false);
  protected readonly aiNotice = signal<string | null>(null);
  protected readonly isDemoMode = computed(
    () => this.authPort?.session()?.mode !== 'firebase',
  );

  protected readonly form = this.fb.group({
    title: ['', [Validators.required, Validators.minLength(4)]],
    slug: [''],
    category: ['Odoo' as RunbookCategory, [Validators.required]],
    tagsInput: [''],
    status: ['draft' as RunbookStatus, [Validators.required]],
    symptom: ['', [Validators.required, Validators.minLength(8)]],
    rootCause: ['', [Validators.required, Validators.minLength(8)]],
    steps: this.fb.array<StepFormGroup>([this.createStepGroup()]),
  });

  private readonly titleValue = toSignal(this.form.controls.title.valueChanges, {
    initialValue: this.form.controls.title.value,
  });

  protected readonly isEditMode = computed(() => Boolean(this.id()));
  protected readonly slugPreview = computed(() => {
    const title = this.titleValue().trim();
    return title ? slugify(title) : 'se-genera-automaticamente';
  });

  private initializedKey: string | null = null;

  constructor() {
    effect(() => {
      const targetId = this.id();
      const key = targetId ?? '__new__';
      if (this.initializedKey === key) {
        return;
      }
      this.initializedKey = key;

      if (!targetId) {
        this.notFound.set(false);
        this.resetForCreate();
        return;
      }

      const existing = this.repository.getById(targetId);
      if (!existing) {
        this.notFound.set(true);
        return;
      }

      this.notFound.set(false);
      this.populateFromRunbook(
        existing.title,
        existing.slug,
        existing.category,
        existing.tags,
        existing.status,
        existing.symptom,
        existing.rootCause,
        existing.steps,
      );
    });
  }

  protected get stepsArray() {
    return this.form.controls.steps;
  }

  protected addStep(): void {
    this.stepsArray.push(this.createStepGroup());
  }

  protected removeStep(index: number): void {
    if (this.stepsArray.length <= 1) {
      return;
    }
    this.stepsArray.removeAt(index);
  }

  protected moveStep(event: { from: number; to: number }): void {
    const { from, to } = event;
    if (
      from < 0 ||
      to < 0 ||
      from >= this.stepsArray.length ||
      to >= this.stepsArray.length ||
      from === to
    ) {
      return;
    }
    const control = this.stepsArray.at(from);
    this.stepsArray.removeAt(from);
    this.stepsArray.insert(to, control);
  }

  protected hasError(
    field: 'title' | 'symptom' | 'rootCause',
  ): boolean {
    const control = this.form.controls[field];
    return control.invalid && control.touched;
  }

  protected async save(): Promise<void> {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const draft: RunbookDraft = {
      title: raw.title,
      slug: raw.slug.trim() || raw.title,
      category: raw.category,
      tags: raw.tagsInput
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean),
      status: raw.status,
      symptom: raw.symptom,
      rootCause: raw.rootCause,
      steps: raw.steps.map((step, index) => ({
        order: index + 1,
        title: step.title,
        detail: step.detail,
        ...(step.command.trim() ? { command: step.command.trim() } : {}),
      })),
    };

    this.saving.set(true);
    try {
      const targetId = this.id();
      if (targetId) {
        await this.repository.update(targetId, draft);
      } else {
        await this.repository.create(draft);
      }
      await this.router.navigateByUrl('/admin');
    } finally {
      this.saving.set(false);
    }
  }

  protected backToDashboard(): void {
    void this.router.navigateByUrl('/admin');
  }

  protected applyGeneratedDraft(result: RunbookAiGenerateResult): void {
    const { draft } = result;
    const currentRaw = this.form.getRawValue();

    this.populateFromRunbook(
      draft.title,
      this.isEditMode() ? currentRaw.slug : '',
      draft.category,
      draft.tags,
      this.isEditMode() ? currentRaw.status : 'draft',
      draft.symptom,
      draft.rootCause,
      draft.steps,
    );
    this.form.markAsDirty();

    this.aiNotice.set(
      result.simulated
        ? 'Borrador de ejemplo aplicado al formulario. Revisalo y editá lo necesario antes de guardar.'
        : `Borrador generado con ${result.model} aplicado al formulario. Validá comandos y datos antes de publicar.`,
    );
  }

  protected dismissAiNotice(): void {
    this.aiNotice.set(null);
  }

  private createStepGroup(step?: RunbookStep): StepFormGroup {
    return this.fb.group({
      title: [step?.title ?? '', [Validators.required]],
      detail: [step?.detail ?? '', [Validators.required]],
      command: [step?.command ?? ''],
    });
  }

  private resetForCreate(): void {
    this.form.reset({
      title: '',
      slug: '',
      category: 'Odoo',
      tagsInput: '',
      status: 'draft',
      symptom: '',
      rootCause: '',
    });
    this.stepsArray.clear();
    this.stepsArray.push(this.createStepGroup());
  }

  private populateFromRunbook(
    title: string,
    slug: string,
    category: RunbookCategory,
    tags: readonly string[],
    status: RunbookStatus,
    symptom: string,
    rootCause: string,
    steps: readonly RunbookStep[],
  ): void {
    this.form.reset({
      title,
      slug,
      category,
      tagsInput: tags.join(', '),
      status,
      symptom,
      rootCause,
    });

    this.stepsArray.clear();
    if (steps.length === 0) {
      this.stepsArray.push(this.createStepGroup());
    } else {
      for (const step of steps) {
        this.stepsArray.push(this.createStepGroup(step));
      }
    }
  }
}

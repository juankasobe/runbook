import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { LocalRunbookRepository } from '../../../../core/adapters/local-runbook.repository';
import { SEED_RUNBOOKS } from '../../../../core/data/seed-runbooks';
import { RUNBOOK_REPOSITORY } from '../../../../core/ports/runbook.repository';
import { RunbookEditorPageComponent } from './runbook-editor.page';

describe('RunbookEditorPageComponent', () => {
  beforeEach(async () => {
    localStorage.removeItem('runbook:items:v1');
    await TestBed.configureTestingModule({
      imports: [RunbookEditorPageComponent],
      providers: [
        provideRouter([]),
        { provide: RUNBOOK_REPOSITORY, useClass: LocalRunbookRepository },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    localStorage.removeItem('runbook:items:v1');
  });

  it('blocks saving when required fields are empty and displays validation errors', async () => {
    const repo = TestBed.inject(RUNBOOK_REPOSITORY);
    const initialCount = repo.runbooks().length;

    const fixture = TestBed.createComponent(RunbookEditorPageComponent);
    fixture.detectChanges();

    const submitBtn = fixture.nativeElement.querySelector('button[type="submit"]') as HTMLButtonElement;
    submitBtn.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(repo.runbooks().length).toBe(initialCount);
    expect(fixture.nativeElement.querySelectorAll('.field__error').length).toBeGreaterThan(0);
  });

  it('creates a new runbook and navigates back to /admin', async () => {
    const repo = TestBed.inject(RUNBOOK_REPOSITORY);
    const router = TestBed.inject(Router);
    const navSpy = spyOn(router, 'navigateByUrl').and.resolveTo(true);

    const fixture = TestBed.createComponent(RunbookEditorPageComponent);
    fixture.detectChanges();

    const comp = fixture.componentInstance as unknown as {
      form: {
        patchValue: (v: Record<string, unknown>) => void;
        controls: { steps: { at: (i: number) => { patchValue: (v: Record<string, unknown>) => void } } };
      };
      save: () => Promise<void>;
    };

    comp.form.patchValue({
      title: 'Docker: contenedor en bucle por falta de espacio',
      category: 'Software',
      tagsInput: 'docker, disco',
      status: 'published',
      symptom: 'El demonio Docker rechaza levantar nuevos contenedores.',
      rootCause: 'Volúmenes huérfanos llenaron /var/lib/docker.',
    });
    comp.form.controls.steps.at(0).patchValue({
      title: 'Limpiar imágenes y volúmenes sin uso',
      detail: 'Verificá antes qué contenedores están detenidos.',
      command: 'docker system df',
    });

    await comp.save();

    expect(repo.getBySlug('docker-contenedor-en-bucle-por-falta-de-espacio')).toBeDefined();
    expect(navSpy).toHaveBeenCalledWith('/admin');
  });

  it('loads an existing runbook in edit mode, reorders steps, and normalizes order', async () => {
    const existing = SEED_RUNBOOKS[0];
    const repo = TestBed.inject(RUNBOOK_REPOSITORY);
    const router = TestBed.inject(Router);
    spyOn(router, 'navigateByUrl').and.resolveTo(true);

    const fixture = TestBed.createComponent(RunbookEditorPageComponent);
    fixture.componentRef.setInput('id', existing.id);
    fixture.detectChanges();

    const comp = fixture.componentInstance as unknown as {
      moveStep: (e: { from: number; to: number }) => void;
      save: () => Promise<void>;
    };

    const originalFirstTitle = existing.steps[0].title;
    const originalSecondTitle = existing.steps[1].title;

    comp.moveStep({ from: 0, to: 1 });
    await comp.save();

    const updated = repo.getById(existing.id)!;
    expect(updated.steps[0].title).toBe(originalSecondTitle);
    expect(updated.steps[1].title).toBe(originalFirstTitle);
    expect(updated.steps.map((s) => s.order)).toEqual([1, 2, 3]);
  });
});

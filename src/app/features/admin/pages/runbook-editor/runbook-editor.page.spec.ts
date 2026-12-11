import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import { LocalRunbookRepository } from '../../../../core/adapters/local-runbook.repository';
import { SEED_RUNBOOKS } from '../../../../core/data/seed-runbooks';
import { RunbookAiGenerateResult } from '../../../../core/models/runbook-ai.model';
import { AuthSession } from '../../../../core/models/runbook.model';
import { AUTH_PORT, AuthPort } from '../../../../core/ports/auth.port';
import { RUNBOOK_AI_PORT, RunbookAiPort } from '../../../../core/ports/runbook-ai.port';
import { RUNBOOK_REPOSITORY } from '../../../../core/ports/runbook.repository';
import { AiDraftPanelComponent } from '../../components/ai-draft-panel/ai-draft-panel.component';
import { RunbookEditorPageComponent } from './runbook-editor.page';

describe('RunbookEditorPageComponent', () => {
  const mockSession = signal<AuthSession | null>({
    mode: 'firebase',
    displayName: 'Admin',
    email: 'soberonjuandev@gmail.com',
    isAdmin: true,
  });

  const mockAuthPort: AuthPort = {
    session: mockSession.asReadonly(),
    isAuthenticated: signal(true).asReadonly(),
    supportsGoogleSignIn: true,
    signInDemo: async () => ({ mode: 'demo', displayName: 'Modo Demo', isAdmin: true }),
    signOut: async () => undefined,
    getIdToken: async () => 'test-token',
  };

  const mockAiResult: RunbookAiGenerateResult = {
    model: 'gemini-4-hydrogen',
    draft: {
      title: 'Red: pérdida de handshake en túnel WireGuard',
      category: 'Network',
      tags: ['wireguard', 'vpn'],
      symptom: 'El túnel deja de responder después de rotar la IP pública del enlace.',
      rootCause: 'El endpoint DNS dinámico mantiene el registro previo en caché.',
      steps: [
        {
          order: 1,
          title: 'Revisar estado del túnel',
          detail: 'Validá el último handshake desde el servidor.',
          command: 'sudo wg show',
        },
        {
          order: 2,
          title: 'Reiniciar interfaz WireGuard',
          detail: 'Reaplicá la interfaz para forzar nueva resolución DNS.',
          command: 'sudo wg-quick down wg0 && sudo wg-quick up wg0',
        },
      ],
    },
  };

  const mockAiPort: RunbookAiPort = {
    generateDraft: async () => mockAiResult,
    generateDemoDraft: () => ({ ...mockAiResult, model: 'demo-preview', simulated: true }),
  };

  beforeEach(async () => {
    localStorage.removeItem('runbook:items:v1');
    await TestBed.configureTestingModule({
      imports: [RunbookEditorPageComponent],
      providers: [
        provideRouter([]),
        { provide: RUNBOOK_REPOSITORY, useClass: LocalRunbookRepository },
        { provide: AUTH_PORT, useValue: mockAuthPort },
        { provide: RUNBOOK_AI_PORT, useValue: mockAiPort },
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

  it('populates the reactive form when AiDraftPanelComponent emits a generated draft', async () => {
    const repo = TestBed.inject(RUNBOOK_REPOSITORY);
    const router = TestBed.inject(Router);
    spyOn(router, 'navigateByUrl').and.resolveTo(true);

    const fixture = TestBed.createComponent(RunbookEditorPageComponent);
    fixture.detectChanges();

    const panelDebug = fixture.debugElement.query(By.directive(AiDraftPanelComponent));
    expect(panelDebug).not.toBeNull();
    (panelDebug.componentInstance as AiDraftPanelComponent).draftGenerated.emit(mockAiResult);
    fixture.detectChanges();

    const notice = fixture.nativeElement.querySelector('.editor-ai-notice') as HTMLElement | null;
    expect(notice?.textContent).toContain('gemini-4-hydrogen');

    const comp = fixture.componentInstance as unknown as {
      form: {
        getRawValue: () => {
          title: string;
          category: string;
          tagsInput: string;
          status: string;
          symptom: string;
          rootCause: string;
          steps: Array<{ title: string; detail: string; command: string }>;
        };
      };
      save: () => Promise<void>;
    };

    const formVal = comp.form.getRawValue();
    expect(formVal.title).toBe(mockAiResult.draft.title);
    expect(formVal.category).toBe('Network');
    expect(formVal.tagsInput).toBe('wireguard, vpn');
    expect(formVal.status).toBe('draft');
    expect(formVal.steps.length).toBe(2);

    const stepCards = fixture.nativeElement.querySelectorAll('.step-card');
    expect(stepCards.length).toBe(2);
    expect((fixture.nativeElement.querySelector('#step-title-0') as HTMLInputElement).value).toBe(
      mockAiResult.draft.steps[0].title,
    );
    expect((fixture.nativeElement.querySelector('#step-detail-0') as HTMLTextAreaElement).value).toBe(
      mockAiResult.draft.steps[0].detail,
    );
    expect((fixture.nativeElement.querySelector('#step-cmd-0') as HTMLInputElement).value).toBe(
      mockAiResult.draft.steps[0].command!,
    );
    expect((fixture.nativeElement.querySelector('#step-title-1') as HTMLInputElement).value).toBe(
      mockAiResult.draft.steps[1].title,
    );

    await comp.save();
    expect(repo.getBySlug('red-perdida-de-handshake-en-tunel-wireguard')).toBeDefined();
  });
});

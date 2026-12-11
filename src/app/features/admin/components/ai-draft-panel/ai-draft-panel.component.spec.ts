import { TestBed } from '@angular/core/testing';
import { RunbookAiGenerateResult } from '../../../../core/models/runbook-ai.model';
import { RUNBOOK_AI_PORT, RunbookAiPort } from '../../../../core/ports/runbook-ai.port';
import { AiDraftPanelComponent } from './ai-draft-panel.component';

const SAMPLE_RESULT: RunbookAiGenerateResult = {
  model: 'gemini-4-hydrogen',
  draft: {
    title: 'Odoo: timeout al compilar assets QWeb',
    category: 'Odoo',
    tags: ['odoo-17', 'qweb'],
    symptom: 'El navegador muestra pantalla en blanco y errores 404 en /web/assets/.',
    rootCause: 'Los bundles compilados en ir.attachment quedaron desincronizados.',
    steps: [
      {
        order: 1,
        title: 'Regenerar bundles de assets',
        detail: 'Actualizá el módulo web desde CLI y reiniciá el servicio.',
        command: 'odoo-bin -d <DB_NAME> -u web --stop-after-init',
      },
    ],
  },
};

describe('AiDraftPanelComponent', () => {
  let mockAiPort: jasmine.SpyObj<RunbookAiPort>;

  beforeEach(async () => {
    mockAiPort = jasmine.createSpyObj<RunbookAiPort>('RunbookAiPort', [
      'generateDraft',
      'generateDemoDraft',
    ]);
    mockAiPort.generateDraft.and.resolveTo(SAMPLE_RESULT);
    mockAiPort.generateDemoDraft.and.returnValue({
      ...SAMPLE_RESULT,
      model: 'demo-preview',
      simulated: true,
    });

    await TestBed.configureTestingModule({
      imports: [AiDraftPanelComponent],
      providers: [{ provide: RUNBOOK_AI_PORT, useValue: mockAiPort }],
    }).compileComponents();
  });

  it('enables live generation when notes are entered and emits draftGenerated', async () => {
    const fixture = TestBed.createComponent(AiDraftPanelComponent);
    fixture.componentRef.setInput('isDemoMode', false);
    fixture.detectChanges();

    const emitted: RunbookAiGenerateResult[] = [];
    fixture.componentInstance.draftGenerated.subscribe((res) => emitted.push(res));

    const generateBtn = fixture.nativeElement.querySelector(
      '.ai-panel__actions .rb-btn--primary',
    ) as HTMLButtonElement;
    expect(generateBtn.disabled).toBeTrue();

    const textarea = fixture.nativeElement.querySelector('#ai-incident-notes') as HTMLTextAreaElement;
    textarea.value = 'Odoo 17 assets bundle devuelve 404 tras deploy.';
    textarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(generateBtn.disabled).toBeFalse();
    generateBtn.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(mockAiPort.generateDraft).toHaveBeenCalled();
    expect(emitted.length).toBe(1);
    expect(emitted[0].draft.title).toBe(SAMPLE_RESULT.draft.title);
    expect(fixture.nativeElement.querySelector('[role="status"]')?.textContent).toContain('gemini-4-hydrogen');
  });

  it('displays an alert when live generation fails', async () => {
    mockAiPort.generateDraft.and.rejectWith(new Error('Cuota temporal excedida.'));

    const fixture = TestBed.createComponent(AiDraftPanelComponent);
    fixture.componentRef.setInput('isDemoMode', false);
    fixture.detectChanges();

    const textarea = fixture.nativeElement.querySelector('#ai-incident-notes') as HTMLTextAreaElement;
    textarea.value = 'Error en VPN WireGuard con timeout de handshake.';
    textarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const generateBtn = fixture.nativeElement.querySelector(
      '.ai-panel__actions .rb-btn--primary',
    ) as HTMLButtonElement;
    generateBtn.click();
    await fixture.whenStable();
    fixture.detectChanges();

    const alert = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement | null;
    expect(alert?.textContent).toContain('Cuota temporal excedida.');
  });

  it('shows Demo Mode callout, disables live Gemini button, and emits demo draft', () => {
    const fixture = TestBed.createComponent(AiDraftPanelComponent);
    fixture.componentRef.setInput('isDemoMode', true);
    fixture.detectChanges();

    const emitted: RunbookAiGenerateResult[] = [];
    fixture.componentInstance.draftGenerated.subscribe((res) => emitted.push(res));

    const demoNote = fixture.nativeElement.querySelector('.ai-panel__demo-note') as HTMLElement | null;
    expect(demoNote?.textContent).toContain('Modo Demo activo');

    const liveBtn = fixture.nativeElement.querySelector(
      '.ai-panel__actions .rb-btn--primary',
    ) as HTMLButtonElement;
    expect(liveBtn.disabled).toBeTrue();

    const demoBtn = fixture.nativeElement.querySelector(
      '.ai-panel__actions .rb-btn:not(.rb-btn--primary)',
    ) as HTMLButtonElement;
    demoBtn.click();
    fixture.detectChanges();

    expect(mockAiPort.generateDemoDraft).toHaveBeenCalled();
    expect(emitted.length).toBe(1);
    expect(emitted[0].simulated).toBeTrue();
  });
});

import { InjectionToken } from '@angular/core';
import { RunbookAiGenerateRequest, RunbookAiGenerateResult } from '../models/runbook-ai.model';

/** Port decoupling Admin UI from the Gemini runbook draft generation backend. */
export interface RunbookAiPort {
  generateDraft(request: RunbookAiGenerateRequest): Promise<RunbookAiGenerateResult>;
  generateDemoDraft(notes: string): RunbookAiGenerateResult;
}

export const RUNBOOK_AI_PORT = new InjectionToken<RunbookAiPort>('RUNBOOK_AI_PORT');

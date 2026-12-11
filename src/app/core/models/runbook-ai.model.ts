import { RunbookDraft } from './runbook.model';

export const ALLOWED_AI_IMAGE_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
export type AllowedAiImageMimeType = (typeof ALLOWED_AI_IMAGE_MIME_TYPES)[number];

export const MAX_AI_IMAGE_BYTES = 3 * 1024 * 1024;
export const MAX_AI_NOTES_LENGTH = 15_000;

export interface RunbookAiImageInput {
  data: string;
  mimeType: AllowedAiImageMimeType;
}

export interface RunbookAiGenerateRequest {
  notes: string;
  image?: RunbookAiImageInput;
}

export type GeneratedRunbookDraft = Pick<
  RunbookDraft,
  'title' | 'category' | 'tags' | 'symptom' | 'rootCause' | 'steps'
>;

export interface RunbookAiGenerateResult {
  draft: GeneratedRunbookDraft;
  model: string;
  simulated?: boolean;
}

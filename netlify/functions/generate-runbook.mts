import { GoogleGenAI } from '@google/genai';
import type { Config, Context } from '@netlify/functions';
import {
  RUNBOOK_DRAFT_JSON_SCHEMA,
  RUNBOOK_SYSTEM_INSTRUCTION,
  buildInteractionInput,
  createGenerateRunbookHandler,
  verifyFirebaseAdminToken,
} from './lib/runbook-ai-core.mts';

function getRuntimeEnv(key: string): string | undefined {
  const netlifyGlobal = (
    globalThis as { Netlify?: { env?: { get: (name: string) => string | undefined } } }
  ).Netlify;
  return netlifyGlobal?.env?.get(key) ?? process.env[key];
}

const handleGenerateRunbook = createGenerateRunbookHandler({
  getEnv: getRuntimeEnv,
  verifyToken: (idToken, firebaseWebApiKey, adminEmail) =>
    verifyFirebaseAdminToken(idToken, firebaseWebApiKey, adminEmail),
  callGemini: async ({ apiKey, model, payload }) => {
    const ai = new GoogleGenAI({ apiKey });
    const interaction = await ai.interactions.create({
      model,
      store: false,
      system_instruction: RUNBOOK_SYSTEM_INSTRUCTION,
      input: buildInteractionInput(payload),
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: RUNBOOK_DRAFT_JSON_SCHEMA,
      },
    });
    return interaction.output_text;
  },
});

export default async (req: Request, _context: Context): Promise<Response> => {
  return handleGenerateRunbook(req);
};

export const config: Config = {
  path: '/api/generate-runbook',
  method: 'POST',
};

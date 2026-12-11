export const GEMINI_RUNBOOK_MODEL = 'gemini-3.5-flash-lite';

export const ALLOWED_CATEGORIES = ['Odoo', 'Hardware', 'Network', 'Software'] as const;
export type AllowedCategory = (typeof ALLOWED_CATEGORIES)[number];

export const ALLOWED_IMAGE_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
export type AllowedImageMimeType = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

export const MAX_NOTES_LENGTH = 15_000;
export const MIN_NOTES_LENGTH = 10;
export const MAX_IMAGE_BASE64_LENGTH = 4_200_000;
export const DEFAULT_ADMIN_EMAIL = 'soberonjuandev@gmail.com';

export interface GenerateRunbookImagePayload {
  data: string;
  mimeType: AllowedImageMimeType;
}

export interface ValidGenerateRunbookPayload {
  notes: string;
  image?: GenerateRunbookImagePayload;
}

export type PayloadValidationResult =
  | { ok: true; value: ValidGenerateRunbookPayload }
  | { ok: false; status: 400 | 413; error: string };

export interface NormalizedRunbookStep {
  order: number;
  title: string;
  detail: string;
  command?: string;
}

export interface NormalizedRunbookDraft {
  title: string;
  category: AllowedCategory;
  tags: string[];
  symptom: string;
  rootCause: string;
  steps: NormalizedRunbookStep[];
}

export type InteractionInputBlock =
  | { type: 'text'; text: string }
  | { type: 'image'; data: string; mime_type: AllowedImageMimeType };

export type TokenVerificationResult =
  | { authorized: true; email: string }
  | { authorized: false; status: 401 | 403; error: string };

export interface GenerateRunbookHandlerDeps {
  getEnv: (key: string) => string | undefined;
  verifyToken: (
    idToken: string,
    firebaseWebApiKey: string,
    adminEmail: string,
  ) => Promise<TokenVerificationResult>;
  callGemini: (params: {
    apiKey: string;
    model: string;
    payload: ValidGenerateRunbookPayload;
  }) => Promise<string | null | undefined>;
}

export const RUNBOOK_DRAFT_JSON_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    title: {
      type: 'string',
      description: 'Concise problem-focused title in Spanish, e.g. "Odoo: bloqueo del plan de cuentas".',
    },
    category: {
      type: 'string',
      enum: [...ALLOWED_CATEGORIES],
      description: 'Single best matching operational category.',
    },
    tags: {
      type: 'array',
      minItems: 1,
      maxItems: 8,
      items: { type: 'string' },
      description: 'Short lowercase searchable tags (1-8 items, e.g. odoo-17, postgresql, vpn).',
    },
    symptom: {
      type: 'string',
      description: 'Observable error or user-reported behavior in Spanish.',
    },
    rootCause: {
      type: 'string',
      description: 'Confirmed or most likely underlying technical cause in Spanish.',
    },
    steps: {
      type: 'array',
      minItems: 1,
      maxItems: 12,
      items: {
        type: 'object',
        properties: {
          title: {
            type: 'string',
            description: 'Short imperative step heading in Spanish.',
          },
          detail: {
            type: 'string',
            description: 'Clear actionable instructions for executing and verifying the step in Spanish.',
          },
          command: {
            type: 'string',
            description: 'Exact sanitized CLI, SQL, or Odoo shell command for this step, or empty string if none.',
          },
        },
        required: ['title', 'detail', 'command'],
      },
      description: 'Ordered troubleshooting and remediation steps.',
    },
  },
  required: ['title', 'category', 'tags', 'symptom', 'rootCause', 'steps'],
};

export const RUNBOOK_SYSTEM_INSTRUCTION = [
  'You are a senior IT infrastructure and Odoo SRE writing concise operational runbooks.',
  'Analyze the provided incident notes, logs, and/or error screenshot and produce a structured runbook draft.',
  'Write title, symptom, rootCause, and step titles/details in clear, natural, professional Spanish.',
  'Sanitize any client names, internal IPs, passwords, tokens, API keys, or personal emails using safe placeholders like <DB_NAME> or <ADMIN_HOST>.',
  'Choose the single best category from: Odoo, Hardware, Network, Software.',
  'Extract concrete diagnostic or remediation CLI/Odoo commands into step.command, or use an empty string when a step has no command.',
  'Return strictly valid JSON matching the requested schema.',
].join(' ');

const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isAllowedCategory(value: unknown): value is AllowedCategory {
  return typeof value === 'string' && (ALLOWED_CATEGORIES as readonly string[]).includes(value);
}

function isAllowedImageMimeType(value: unknown): value is AllowedImageMimeType {
  return (
    typeof value === 'string' &&
    (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(value)
  );
}

/** Validates and normalizes the incoming POST payload before invoking auth/AI work. */
export function validateGeneratePayload(body: unknown): PayloadValidationResult {
  if (!isRecord(body)) {
    return { ok: false, status: 400, error: 'Request body must be a JSON object.' };
  }

  const rawNotes = body['notes'];
  if (rawNotes !== undefined && typeof rawNotes !== 'string') {
    return { ok: false, status: 400, error: 'Field "notes" must be a string.' };
  }

  const notes = (rawNotes ?? '').trim();
  if (notes.length > MAX_NOTES_LENGTH) {
    return {
      ok: false,
      status: 400,
      error: `Notes exceed maximum length of ${MAX_NOTES_LENGTH} characters.`,
    };
  }

  let validatedImage: GenerateRunbookImagePayload | undefined;
  const rawImage = body['image'];

  if (rawImage !== undefined && rawImage !== null) {
    if (!isRecord(rawImage)) {
      return { ok: false, status: 400, error: 'Field "image" must be an object.' };
    }

    const mimeType = rawImage['mimeType'];
    if (!isAllowedImageMimeType(mimeType)) {
      return {
        ok: false,
        status: 400,
        error: 'Unsupported image MIME type. Use PNG, JPEG, or WebP.',
      };
    }

    const rawData = rawImage['data'];
    if (typeof rawData !== 'string') {
      return { ok: false, status: 400, error: 'Field "image.data" must be a base64 string.' };
    }

    const compactBase64 = rawData.replace(/\s+/g, '');
    if (compactBase64.length > MAX_IMAGE_BASE64_LENGTH) {
      return {
        ok: false,
        status: 413,
        error: 'Attached image is too large. Maximum image size is 3 MB.',
      };
    }

    if (compactBase64.length < 16 || !BASE64_PATTERN.test(compactBase64)) {
      return { ok: false, status: 400, error: 'Attached image does not contain valid base64 data.' };
    }

    validatedImage = {
      data: compactBase64,
      mimeType,
    };
  }

  if (!validatedImage && notes.length < MIN_NOTES_LENGTH) {
    return {
      ok: false,
      status: 400,
      error: `Provide at least ${MIN_NOTES_LENGTH} characters of incident notes or attach a screenshot.`,
    };
  }

  return {
    ok: true,
    value: validatedImage ? { notes, image: validatedImage } : { notes },
  };
}

/** Builds multimodal Interactions API content blocks from validated notes and optional image. */
export function buildInteractionInput(
  payload: ValidGenerateRunbookPayload,
): InteractionInputBlock[] {
  const promptText = payload.notes
    ? `Incident notes and logs:\n${payload.notes}`
    : 'Analyze the attached error screenshot and generate an operational runbook draft.';

  const blocks: InteractionInputBlock[] = [{ type: 'text', text: promptText }];

  if (payload.image) {
    blocks.push({
      type: 'image',
      data: payload.image.data,
      mime_type: payload.image.mimeType,
    });
  }

  return blocks;
}

function stripJsonFence(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return fenceMatch ? fenceMatch[1].trim() : trimmed;
}

function clampString(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') {
    return '';
  }
  return value.trim().slice(0, maxLength).trim();
}

/** Parses and enforces Firestore schema bounds on Gemini's structured JSON output. */
export function normalizeGeneratedDraft(rawJson: string): NormalizedRunbookDraft {
  let parsed: unknown;
  try {
    parsed = JSON.parse(stripJsonFence(rawJson));
  } catch {
    throw new Error('Model response was not valid JSON.');
  }

  if (!isRecord(parsed)) {
    throw new Error('Model response must be a JSON object.');
  }

  const title = clampString(parsed['title'], 180);
  if (title.length < 4) {
    throw new Error('Generated title is shorter than 4 characters.');
  }

  const category: AllowedCategory = isAllowedCategory(parsed['category'])
    ? parsed['category']
    : 'Software';

  const rawTags = Array.isArray(parsed['tags']) ? parsed['tags'] : [];
  const uniqueTags: string[] = [];
  const seenTags = new Set<string>();
  for (const rawTag of rawTags) {
    const cleaned = clampString(rawTag, 60).toLowerCase();
    if (!cleaned || seenTags.has(cleaned)) {
      continue;
    }
    seenTags.add(cleaned);
    uniqueTags.push(cleaned);
    if (uniqueTags.length >= 10) {
      break;
    }
  }

  const symptom = clampString(parsed['symptom'], 2000);
  if (symptom.length < 8) {
    throw new Error('Generated symptom is shorter than 8 characters.');
  }

  const rootCause = clampString(parsed['rootCause'], 2000);
  if (rootCause.length < 8) {
    throw new Error('Generated rootCause is shorter than 8 characters.');
  }

  const rawSteps = Array.isArray(parsed['steps']) ? parsed['steps'] : [];
  const steps: NormalizedRunbookStep[] = [];
  for (const rawStep of rawSteps) {
    if (!isRecord(rawStep)) {
      continue;
    }
    const stepTitle = clampString(rawStep['title'], 180);
    const stepDetail = clampString(rawStep['detail'], 2000);
    if (!stepTitle || !stepDetail) {
      continue;
    }
    const stepCommand = clampString(rawStep['command'], 1000);
    steps.push({
      order: steps.length + 1,
      title: stepTitle,
      detail: stepDetail,
      ...(stepCommand ? { command: stepCommand } : {}),
    });
    if (steps.length >= 30) {
      break;
    }
  }

  if (steps.length === 0) {
    throw new Error('Generated draft did not include at least one valid step.');
  }

  return {
    title,
    category,
    tags: uniqueTags,
    symptom,
    rootCause,
    steps,
  };
}

/** Verifies a Firebase Auth ID token via Identity Toolkit and checks the verified admin email. */
export async function verifyFirebaseAdminToken(
  idToken: string,
  firebaseWebApiKey: string,
  adminEmail: string,
  fetchImpl: typeof fetch = fetch,
): Promise<TokenVerificationResult> {
  const endpoint = `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseWebApiKey)}`;

  let response: Response;
  try {
    response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ idToken }),
    });
  } catch {
    return {
      authorized: false,
      status: 401,
      error: 'Could not verify Firebase authentication token.',
    };
  }

  if (!response.ok) {
    return {
      authorized: false,
      status: 401,
      error: 'Invalid or expired Firebase authentication token.',
    };
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    return {
      authorized: false,
      status: 401,
      error: 'Malformed token verification response.',
    };
  }

  if (!isRecord(data) || !Array.isArray(data['users']) || data['users'].length === 0) {
    return {
      authorized: false,
      status: 401,
      error: 'Authenticated user record was not found.',
    };
  }

  const user = data['users'][0];
  if (!isRecord(user)) {
    return {
      authorized: false,
      status: 401,
      error: 'Authenticated user record was invalid.',
    };
  }

  const email = typeof user['email'] === 'string' ? user['email'].trim() : '';
  const emailVerified = user['emailVerified'] === true;

  if (!email || !emailVerified) {
    return {
      authorized: false,
      status: 403,
      error: 'Verified email is required for admin AI generation.',
    };
  }

  if (email.toLowerCase() !== adminEmail.trim().toLowerCase()) {
    return {
      authorized: false,
      status: 403,
      error: 'Your account is not authorized to generate runbook drafts.',
    };
  }

  return { authorized: true, email };
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.get('authorization');
  if (!authHeader) {
    return null;
  }
  const match = /^Bearer\s+(\S+)$/i.exec(authHeader.trim());
  return match ? match[1] : null;
}

function isRateLimitError(err: unknown): boolean {
  if (!isRecord(err)) {
    return false;
  }
  const status = err['status'];
  if (status === 429) {
    return true;
  }
  const message = typeof err['message'] === 'string' ? err['message'].toLowerCase() : '';
  return message.includes('429') || message.includes('rate limit') || message.includes('quota');
}

function jsonError(status: number, error: string): Response {
  return Response.json(
    { error },
    {
      status,
      headers: { 'cache-control': 'no-store' },
    },
  );
}

/** Creates an HTTP Request handler for POST /api/generate-runbook with injectable dependencies. */
export function createGenerateRunbookHandler(
  deps: GenerateRunbookHandlerDeps,
): (req: Request) => Promise<Response> {
  return async (req: Request): Promise<Response> => {
    if (req.method.toUpperCase() !== 'POST') {
      return jsonError(405, 'Method not allowed. Use POST.');
    }

    const idToken = extractBearerToken(req);
    if (!idToken) {
      return jsonError(401, 'Missing Bearer authorization token.');
    }

    const geminiApiKey = deps.getEnv('GEMINI_API_KEY')?.trim();
    const firebaseWebApiKey = deps.getEnv('FIREBASE_WEB_API_KEY')?.trim();
    if (!geminiApiKey || !firebaseWebApiKey) {
      return jsonError(500, 'Server AI configuration is incomplete.');
    }

    const adminEmail = deps.getEnv('ADMIN_EMAIL')?.trim() || DEFAULT_ADMIN_EMAIL;
    const authResult = await deps.verifyToken(idToken, firebaseWebApiKey, adminEmail);
    if (!authResult.authorized) {
      return jsonError(authResult.status, authResult.error);
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return jsonError(400, 'Request body must contain valid JSON.');
    }

    const validation = validateGeneratePayload(body);
    if (!validation.ok) {
      return jsonError(validation.status, validation.error);
    }

    const model = deps.getEnv('GEMINI_MODEL')?.trim() || GEMINI_RUNBOOK_MODEL;

    try {
      const rawOutput = await deps.callGemini({
        apiKey: geminiApiKey,
        model,
        payload: validation.value,
      });

      if (!rawOutput || !rawOutput.trim()) {
        return jsonError(502, 'Gemini returned an empty response.');
      }

      const draft = normalizeGeneratedDraft(rawOutput);
      return Response.json(
        {
          draft,
          model,
        },
        {
          status: 200,
          headers: { 'cache-control': 'no-store' },
        },
      );
    } catch (err) {
      console.error(
        '[generate-runbook] Gemini generation failed:',
        err instanceof Error ? err.message : String(err),
      );
      if (isRateLimitError(err)) {
        return jsonError(429, 'Gemini API rate limit reached. Please retry in a moment.');
      }
      return jsonError(502, 'Could not generate a valid runbook draft from Gemini.');
    }
  };
}

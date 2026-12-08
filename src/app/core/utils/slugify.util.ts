/** Converts arbitrary text into a clean URL-safe ASCII slug. */
export function slugify(value: string): string {
  const normalized = value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return normalized || 'runbook';
}

/** Returns a unique slug by appending numeric suffixes (-2, -3, ...) when needed. */
export function ensureUniqueSlug(base: string, existingSlugs: readonly string[]): string {
  const cleanBase = slugify(base);
  const taken = new Set(existingSlugs);

  if (!taken.has(cleanBase)) {
    return cleanBase;
  }

  let suffix = 2;
  while (taken.has(`${cleanBase}-${suffix}`)) {
    suffix += 1;
  }
  return `${cleanBase}-${suffix}`;
}

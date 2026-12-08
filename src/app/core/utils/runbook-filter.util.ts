import { Runbook, RunbookFilter } from '../models/runbook.model';

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/** Filters and ranks runbooks by query, category, and tag (helpfulCount desc, updatedAt desc). */
export function filterRunbooks(runbooks: readonly Runbook[], filter: RunbookFilter): Runbook[] {
  const query = normalizeText(filter.query);

  return runbooks
    .filter((item) => {
      if (filter.category !== 'All' && item.category !== filter.category) {
        return false;
      }

      if (filter.tag && !item.tags.includes(filter.tag)) {
        return false;
      }

      if (!query) {
        return true;
      }

      const stepParts = item.steps.flatMap((step) => [step.title, step.detail, step.command ?? '']);
      const haystack = normalizeText(
        [item.title, item.symptom, item.rootCause, item.category, ...item.tags, ...stepParts].join(' '),
      );

      return haystack.includes(query);
    })
    .sort((a, b) => {
      if (b.helpfulCount !== a.helpfulCount) {
        return b.helpfulCount - a.helpfulCount;
      }
      return b.updatedAt.localeCompare(a.updatedAt);
    });
}

/** Aggregates tag counts sorted by frequency descending, then alphabetically. */
export function extractTagCounts(
  runbooks: readonly Runbook[],
  limit = 12,
): readonly { tag: string; count: number }[] {
  const counts = new Map<string, number>();

  for (const item of runbooks) {
    for (const tag of item.tags) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }

  return Array.from(counts.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => (b.count !== a.count ? b.count - a.count : a.tag.localeCompare(b.tag)))
    .slice(0, limit);
}

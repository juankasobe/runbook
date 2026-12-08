export type RunbookCategory = 'Odoo' | 'Hardware' | 'Network' | 'Software';

export type CategoryFilter = RunbookCategory | 'All';

export type RunbookStatus = 'draft' | 'published';

export interface RunbookStep {
  order: number;
  title: string;
  detail: string;
  command?: string;
}

export interface Runbook {
  id: string;
  title: string;
  slug: string;
  category: RunbookCategory;
  tags: string[];
  symptom: string;
  rootCause: string;
  steps: RunbookStep[];
  helpfulCount: number;
  status: RunbookStatus;
  createdAt: string;
  updatedAt: string;
}

export type RunbookDraft = Omit<Runbook, 'id' | 'helpfulCount' | 'createdAt' | 'updatedAt'>;

export interface RunbookFilter {
  query: string;
  category: CategoryFilter;
  tag: string | null;
}

export interface AuthSession {
  mode: 'demo' | 'firebase';
  displayName: string;
  email?: string;
  isAdmin: boolean;
}

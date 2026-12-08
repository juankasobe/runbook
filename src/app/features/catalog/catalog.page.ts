import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { CategoryFilter, RunbookCategory } from '../../core/models/runbook.model';
import { RUNBOOK_REPOSITORY } from '../../core/ports/runbook.repository';
import { extractTagCounts, filterRunbooks } from '../../core/utils/runbook-filter.util';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import {
  CatalogSidebarComponent,
  CategoryCountItem,
} from './components/catalog-sidebar/catalog-sidebar.component';
import { RunbookIndexItemComponent } from './components/runbook-index-item/runbook-index-item.component';

const CATEGORY_ORDER: readonly { category: CategoryFilter; label: string }[] = [
  { category: 'All', label: 'Todos' },
  { category: 'Odoo', label: 'Odoo' },
  { category: 'Network', label: 'Network' },
  { category: 'Hardware', label: 'Hardware' },
  { category: 'Software', label: 'Software' },
];

/** Editorial catalog index with linen filter sidebar, live search, and keyboard shortcuts. */
@Component({
  selector: 'app-catalog-page',
  imports: [CatalogSidebarComponent, RunbookIndexItemComponent, EmptyStateComponent],
  templateUrl: './catalog.page.html',
  styleUrl: './catalog.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown)': 'onDocumentKeydown($event)',
  },
})
export class CatalogPageComponent {
  private readonly repository = inject(RUNBOOK_REPOSITORY);
  private readonly searchInputRef = viewChild<ElementRef<HTMLInputElement>>('searchInput');

  protected readonly query = signal('');
  protected readonly selectedCategory = signal<CategoryFilter>('All');
  protected readonly selectedTag = signal<string | null>(null);
  protected readonly mobileFiltersOpen = signal(false);

  protected readonly publishedRunbooks = computed(() =>
    this.repository.runbooks().filter((item) => item.status === 'published'),
  );

  protected readonly isLoading = computed(() => this.repository.loading?.() ?? false);
  protected readonly loadError = computed(() => this.repository.error?.() ?? null);

  protected readonly filteredRunbooks = computed(() =>
    filterRunbooks(this.publishedRunbooks(), {
      query: this.query(),
      category: this.selectedCategory(),
      tag: this.selectedTag(),
    }),
  );

  protected readonly categoryCounts = computed<readonly CategoryCountItem[]>(() => {
    const published = this.publishedRunbooks();
    return CATEGORY_ORDER.map(({ category, label }) => ({
      category,
      label,
      count:
        category === 'All'
          ? published.length
          : published.filter((item) => item.category === (category as RunbookCategory)).length,
    }));
  });

  protected readonly popularTags = computed(() => extractTagCounts(this.publishedRunbooks(), 10));

  protected readonly hasActiveFilters = computed(
    () =>
      this.selectedCategory() !== 'All' ||
      this.selectedTag() !== null ||
      this.query().trim().length > 0,
  );

  protected readonly mobileFilterSummary = computed(() => {
    const categoryLabel =
      this.selectedCategory() === 'All' ? 'Todos' : this.selectedCategory();
    const tag = this.selectedTag();
    return tag ? `${categoryLabel} · #${tag}` : categoryLabel;
  });

  protected onSearchInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.query.set(target.value);
  }

  protected onCategorySelect(category: CategoryFilter): void {
    this.selectedCategory.set(category);
    this.mobileFiltersOpen.set(false);
  }

  protected onTagToggle(tag: string): void {
    this.selectedTag.update((current) => (current === tag ? null : tag));
    this.mobileFiltersOpen.set(false);
  }

  protected resetFilters(): void {
    this.query.set('');
    this.selectedCategory.set('All');
    this.selectedTag.set(null);
  }

  protected toggleMobileFilters(): void {
    this.mobileFiltersOpen.update((open) => !open);
  }

  protected onDocumentKeydown(event: KeyboardEvent): void {
    const input = this.searchInputRef()?.nativeElement;
    if (!input) {
      return;
    }

    const active = event.target as HTMLElement | null;
    const isTypingElsewhere =
      active instanceof HTMLInputElement ||
      active instanceof HTMLTextAreaElement ||
      active instanceof HTMLSelectElement ||
      active?.isContentEditable === true;

    if (event.key === '/' && !isTypingElsewhere) {
      event.preventDefault();
      input.focus();
      return;
    }

    if (event.key === 'Escape' && document.activeElement === input) {
      this.query.set('');
      input.blur();
    }
  }
}

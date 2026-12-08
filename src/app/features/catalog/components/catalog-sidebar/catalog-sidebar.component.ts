import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { CategoryFilter } from '../../../../core/models/runbook.model';

export interface CategoryCountItem {
  category: CategoryFilter;
  label: string;
  count: number;
}

export interface TagCountItem {
  tag: string;
  count: number;
}

/** Linen left sidebar providing category counts, tag filters, and keyboard hints. */
@Component({
  selector: 'app-catalog-sidebar',
  templateUrl: './catalog-sidebar.component.html',
  styleUrl: './catalog-sidebar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CatalogSidebarComponent {
  readonly selectedCategory = input.required<CategoryFilter>();
  readonly selectedTag = input<string | null>(null);
  readonly categoryCounts = input.required<readonly CategoryCountItem[]>();
  readonly tags = input.required<readonly TagCountItem[]>();
  readonly hasActiveFilters = input(false);

  readonly categorySelect = output<CategoryFilter>();
  readonly tagToggle = output<string>();
  readonly resetFilters = output<void>();
}

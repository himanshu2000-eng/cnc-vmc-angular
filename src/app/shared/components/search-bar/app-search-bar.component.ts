import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, signal } from '@angular/core';
import {
  SearchFieldOption,
} from '../../../core/models/common.model';

export type { SearchFieldOption };

@Component({
  selector: 'app-search-bar',
  templateUrl: './app-search-bar.component.html',
  styleUrl: './app-search-bar.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppSearchBarComponent {
  @Input() value = '';
  @Input() placeholder = 'Search...';
  @Input() ariaLabel = 'Search';
  @Input() variant: 'card' | 'bordered' | 'pill' = 'card';
  @Input() compact = false;
  @Input() searchFields: SearchFieldOption[] = [];
  @Output() valueChange = new EventEmitter<string>();
  @Output() fieldChange = new EventEmitter<string>();
  @Output() searchSubmit = new EventEmitter<string>();
  @Output() clearClick = new EventEmitter<void>();

  readonly isSuggestionsOpen = signal(false);
  readonly focusedIndex = signal(-1);

  onInput(event: Event): void {
    const inputValue = (event.target as HTMLInputElement).value;
    this.valueChange.emit(inputValue);
    this.isSuggestionsOpen.set(inputValue.length > 0);
    this.focusedIndex.set(-1);
  }

  onFocus(): void {
    if (this.value.length > 0) {
      this.isSuggestionsOpen.set(true);
    }
  }

  onKeyDown(event: KeyboardEvent): void {
    const suggestions = this.getSuggestions();

    if (!this.isSuggestionsOpen() || suggestions.length === 0) {
      // If suggestions are not open, handle Enter key for immediate search
      if (event.key === 'Enter') {
        event.preventDefault();
        this.searchSubmit.emit(this.value);
      }
      return;
    }

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        this.focusedIndex.update((index) =>
          index < suggestions.length - 1 ? index + 1 : index
        );
        break;
      case 'ArrowUp':
        event.preventDefault();
        this.focusedIndex.update((index) =>
          index > 0 ? index - 1 : -1
        );
        break;
      case 'Enter':
        event.preventDefault();
        if (this.focusedIndex() >= 0) {
          this.selectField(suggestions[this.focusedIndex()]);
        } else {
          // If no suggestion is focused, trigger search
          this.searchSubmit.emit(this.value);
        }
        break;
      case 'Escape':
        event.preventDefault();
        this.closeSuggestions();
        break;
    }
  }

  clear(): void {
    this.valueChange.emit('');
    this.clearClick.emit();
    this.isSuggestionsOpen.set(false);
    this.focusedIndex.set(-1);
  }

  selectField(field: SearchFieldOption): void {
    this.fieldChange.emit(field.value);
    this.isSuggestionsOpen.set(false);
    this.focusedIndex.set(-1);
  }

  closeSuggestions(): void {
    this.isSuggestionsOpen.set(false);
    this.focusedIndex.set(-1);
  }

  getSuggestions(): SearchFieldOption[] {
    return this.searchFields.map(field => ({
      ...field,
      label: `Search ${field.label} for : ${this.value}`
    }));
  }
}

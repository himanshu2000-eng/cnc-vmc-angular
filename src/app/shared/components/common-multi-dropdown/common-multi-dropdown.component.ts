import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  OnDestroy,
  Output,
  ViewChild,
  forwardRef,
  inject,
  signal,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

import {
  CommonDropdownOption,
  CommonDropdownValue,
} from '../common-dropdown/common-dropdown.component';

let dropdownId = 0;

@Component({
  selector: 'app-common-multi-dropdown',
  standalone: false,
  templateUrl: './common-multi-dropdown.component.html',
  styleUrl: './common-multi-dropdown.component.scss',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => CommonMultiDropdownComponent),
      multi: true,
    },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommonMultiDropdownComponent implements ControlValueAccessor, OnDestroy {
  private static openDropdown: CommonMultiDropdownComponent | null = null;

  private readonly elementRef = inject(ElementRef<HTMLElement>);

  @ViewChild('trigger')
  private trigger?: ElementRef<HTMLButtonElement>;

  @Input() label = '';
  @Input() placeholder = 'Select options';
  @Input() options: readonly CommonDropdownOption[] = [];
  @Input() loading = false;
  @Input() loadFailed = false;
  @Input() emptyMessage = 'No options available';
  @Input() retryLabel = 'Unable to load options - retry';
  @Input() required = false;
  @Input() invalid = false;
  @Input() errorMessage = '';
  @Input() icon = '';
  @Input() showSelectedAsTags = false;
  @Input() searchable = false;
  @Input() showSelectionActions = false;
  @Input() allSelectionValue: CommonDropdownValue | null = null;
  @Input() allSelectedLabel = 'All selected';
  @Input() selectedCountLabel = 'Selected';
  @Input() displayLabel: string | null = null;
  @Input() id = `common-multi-dropdown-${++dropdownId}`;

  @Input()
  set disabled(value: boolean) {
    this.disabledByInput.set(value);
  }

  @Output() readonly valueChange = new EventEmitter<CommonDropdownValue[]>();

  @Output() readonly retry = new EventEmitter<void>();
  @Output() readonly openStateChange = new EventEmitter<boolean>();

  readonly isOpen = signal(false);
  readonly opensUp = signal(false);
  readonly menuMaxHeight = signal(240);
  readonly selectedValues = signal<CommonDropdownValue[]>([]);
  readonly searchQuery = signal('');

  private readonly disabledByInput = signal(false);
  private readonly disabledByForm = signal(false);

  private onChange: (value: CommonDropdownValue[]) => void = () => {};
  private onTouched: () => void = () => {};

  get triggerId(): string {
    return `${this.id}-trigger`;
  }

  get errorId(): string {
    return `${this.id}-error`;
  }

  get isDisabled(): boolean {
    return this.disabledByInput() || this.disabledByForm() || this.loading;
  }

  get selectedOptions(): readonly CommonDropdownOption[] {
    const selected = this.selectedValues();
    if (!selected.length) return [];

    const matched = this.options.filter((option) =>
      this.isValueSelected(this.getValue(option), selected),
    );

    if (matched.length === selected.length) {
      return matched;
    }

    // While options are loading/empty, do not invent labels from raw IDs (avoids ID→name flash).
    if (this.loading || this.options.length === 0) {
      return matched;
    }

    const matchedKeys = new Set(matched.map((option) => this.toCompareKey(this.getValue(option))));
    const fallback = selected
      .filter((value) => !matchedKeys.has(this.toCompareKey(value)))
      .map((value) => ({
        id: value,
        name: String(value),
      }));

    return [...matched, ...fallback];
  }

  get selectedLabel(): string {
    if (this.displayLabel !== null) {
      return this.displayLabel;
    }
    if (this.isAllSelected()) {
      return this.allSelectedLabel;
    }
    if (this.showSelectionActions && this.selectedValues().length === this.options.length && this.options.length > 0) {
      return this.allSelectedLabel;
    }
    if (this.selectedValues().length > 1 && !this.showSelectedAsTags) {
      return `${this.selectedValues().length} ${this.selectedCountLabel}`;
    }
    return this.selectedOptions.map((option) => option.name).join(', ');
  }

  get filteredOptions(): readonly CommonDropdownOption[] {
    const query = this.searchQuery().trim().toLocaleLowerCase();
    return query ? this.options.filter((option) => option.name.toLocaleLowerCase().includes(query)) : this.options;
  }

  ngOnDestroy(): void {
    if (CommonMultiDropdownComponent.openDropdown === this) {
      CommonMultiDropdownComponent.openDropdown = null;
    }
  }

  writeValue(value: unknown): void {
    if (!Array.isArray(value)) {
      this.selectedValues.set([]);
      return;
    }

    this.selectedValues.set(
      value
        .map((item) => {
          if (typeof item === 'number' || typeof item === 'string') return item;
          if (item && typeof item === 'object') {
            const record = item as { id?: unknown; value?: unknown; tax_id?: unknown };
            const raw = record.id ?? record.value ?? record.tax_id;
            if (typeof raw === 'number' || typeof raw === 'string') return raw;
          }
          return null;
        })
        .filter((item): item is CommonDropdownValue => item !== null),
    );
  }

  registerOnChange(onChange: (value: CommonDropdownValue[]) => void): void {
    this.onChange = onChange;
  }

  registerOnTouched(onTouched: () => void): void {
    this.onTouched = onTouched;
  }

  setDisabledState(disabled: boolean): void {
    this.disabledByForm.set(disabled);

    if (disabled) {
      this.close();
    }
  }

  toggle(event: Event): void {
    event.preventDefault();

    if (this.isDisabled) {
      return;
    }

    if (this.isOpen()) {
      this.close();
      return;
    }

    this.closeOtherDropdown();
    this.updateMenuPosition();

    CommonMultiDropdownComponent.openDropdown = this;
    this.isOpen.set(true);
    this.openStateChange.emit(true);
  }

  toggleOption(option: CommonDropdownOption, event: Event): void {
    event.preventDefault();
    event.stopPropagation();

    if (option.disabled || this.isDisabled) {
      return;
    }

    const value = this.getValue(option);
    const currentValues = this.isAllSelected() ? [] : this.selectedValues();
    const isSelected = this.isValueSelected(value, currentValues);

    const values = this.isAllSelected()
      ? [value]
      : isSelected
      ? currentValues.filter((item) => this.toCompareKey(item) !== this.toCompareKey(value))
      : [...currentValues, value];

    this.selectedValues.set(values);
    this.onChange(values);
    this.valueChange.emit(values);
  }

  selectAll(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.setValues(this.allSelectionValue !== null
      ? [this.allSelectionValue]
      : this.options.map((option) => this.getValue(option)));
  }

  clearSelection(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.setValues(this.allSelectionValue !== null ? [this.allSelectionValue] : []);
  }

  isSelected(option: CommonDropdownOption): boolean {
    return (
      this.isAllSelected() ||
      this.selectedValues().some((item) => this.toCompareKey(item) === this.toCompareKey(this.getValue(option)))
    );
  }

  isAllSelected(): boolean {
    if (this.allSelectionValue !== null) {
      return this.selectedValues().some(
        (item) => this.toCompareKey(item) === this.toCompareKey(this.allSelectionValue!),
      );
    }

    // When every option is selected (e.g. Partners "All Partners"), clicking one
    // option should select only that option — not deselect it from the full set.
    return (
      this.showSelectionActions &&
      this.options.length > 0 &&
      this.selectedValues().length === this.options.length
    );
  }

  private setValues(values: CommonDropdownValue[]): void {
    this.selectedValues.set(values);
    this.onChange(values);
    this.onTouched();
    this.valueChange.emit(values);
  }

  removeOption(option: CommonDropdownOption, event: Event): void {
    event.preventDefault();
    event.stopPropagation();

    if (option.disabled || this.isDisabled) {
      return;
    }

    const value = this.getValue(option);
    const values = this.selectedValues().filter(
      (item) => this.toCompareKey(item) !== this.toCompareKey(value)
    );

    this.selectedValues.set(values);
    this.onChange(values);
    this.onTouched();
    this.valueChange.emit(values);
  }

  requestRetry(event: Event): void {
    event.preventDefault();
    event.stopPropagation();

    this.retry.emit();
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target;

    if (target instanceof Node && !this.elementRef.nativeElement.contains(target)) {
      this.close();
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.close();
  }

  private getValue(option: CommonDropdownOption): CommonDropdownValue {
    return option.value ?? option.id;
  }

  private isValueSelected(
    value: CommonDropdownValue,
    selected: readonly CommonDropdownValue[],
  ): boolean {
    const key = this.toCompareKey(value);
    return selected.some((item) => this.toCompareKey(item) === key);
  }

  private toCompareKey(value: CommonDropdownValue): string {
    return String(value);
  }

  private closeOtherDropdown(): void {
    const dropdown = CommonMultiDropdownComponent.openDropdown;

    if (dropdown && dropdown !== this) {
      dropdown.close();
    }
  }

  private updateMenuPosition(): void {
    const trigger = this.trigger?.nativeElement;

    if (!trigger) {
      return;
    }

    const triggerRect = trigger.getBoundingClientRect();

    const container = this.elementRef.nativeElement.closest('.modal-form-scroll, .modal-sheet');

    const containerRect = container?.getBoundingClientRect();

    const top = Math.max(0, containerRect?.top ?? 0);
    const bottom = Math.min(window.innerHeight, containerRect?.bottom ?? window.innerHeight);

    const spaceAbove = Math.max(0, triggerRect.top - top);
    const spaceBelow = Math.max(0, bottom - triggerRect.bottom);

    const dropdownHeight = Math.min(240, Math.max(48, this.options.length * 48 + 12));

    const openUp = spaceBelow < dropdownHeight + 8 && spaceAbove > spaceBelow;

    this.opensUp.set(openUp);

    const availableSpace = openUp ? spaceAbove : spaceBelow;

    this.menuMaxHeight.set(Math.max(48, Math.min(240, availableSpace - 8)));
  }

  private close(): void {
    if (!this.isOpen()) {
      return;
    }

    this.isOpen.set(false);
    this.openStateChange.emit(false);

    if (CommonMultiDropdownComponent.openDropdown === this) {
      CommonMultiDropdownComponent.openDropdown = null;
    }

    this.onTouched();
  }
}

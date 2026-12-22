import { ChangeDetectionStrategy, Component, ContentChild, ElementRef, EventEmitter, HostListener, Input, OnDestroy, Output, TemplateRef, ViewChild, computed, forwardRef, inject, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
export type CommonDropdownValue = number | string;
export interface CommonDropdownOption {
  id: CommonDropdownValue;
  name: string;
  /** Value written to the bound control. Defaults to the option id. */
  value?: CommonDropdownValue;
  subtitle?: string;
  disabled?: boolean;
  suffix?: string;
  /** Optional thumbnail (e.g. station logo/photo) rendered next to the option name. */
  imageUrl?: string | null;
  meta?: Record<string, unknown>;
}
let dropdownSequence = 0;
@Component({
  selector: 'app-common-dropdown',
  standalone: false,
  templateUrl: './common-dropdown.component.html',
  styleUrl: './common-dropdown.component.scss',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => CommonDropdownComponent),
      multi: true,
    },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommonDropdownComponent implements ControlValueAccessor, OnDestroy {
  private static activeDropdown: CommonDropdownComponent | null = null;
  private readonly hostElement = inject(ElementRef<HTMLElement>);
  @ViewChild('trigger') private readonly trigger?: ElementRef<HTMLButtonElement>;
  @ViewChild('inlineSearchInput') private readonly inlineSearchInput?: ElementRef<HTMLInputElement>;
  @ViewChild('optionsList') private readonly optionsList?: ElementRef<HTMLUListElement>;
  @ContentChild('optionTemplate') optionTemplate?: TemplateRef<{ $implicit: CommonDropdownOption }>;
  @Input() label = '';
  @Input() placeholder = 'Select an option';
  private readonly selectedLabelSignal = signal('');
  /** Label to display before lazily loaded options contain the current value. */
  @Input()
  set selectedLabel(value: string | null | undefined) {
    this.selectedLabelSignal.set(value ?? '');
  }
  get selectedLabel(): string {
    return this.selectedLabelSignal();
  }
  private readonly optionsSignal = signal<readonly CommonDropdownOption[]>([]);
  @Input()
  set options(value: readonly CommonDropdownOption[] | null | undefined) {
    this.optionsSignal.set(Array.isArray(value) ? value : []);
  }
  get options(): readonly CommonDropdownOption[] {
    return this.optionsSignal();
  }
  @Input() loading = false;
  @Input() loadFailed = false;
  @Input() errorMessage = '';
  @Input() emptyMessage = 'No options available';
  @Input() retryLabel = 'Unable to load options — retry';
  @Input() required = false;
  @Input() invalid = false;
  @Input() icon = '';
  @Input() showSelectedAsTag = false;
  @Input() id = `common-dropdown-${++dropdownSequence}`;
  @Input() searchable = true;
  get isSearchable(): boolean {
    return this.searchable && !this.showSelectedAsTag;
  }
  @Input()
  set disabled(value: boolean) {
    this.isInputDisabled.set(value);
  }
  @Input()
  set value(value: CommonDropdownValue | null | undefined) {
    this.setValue(value ?? null, false);
  }
  @Output() readonly valueChange = new EventEmitter<CommonDropdownValue | null>();
  @Output() readonly optionSelected = new EventEmitter<CommonDropdownOption>();
  @Output() readonly opened = new EventEmitter<void>();
  @Output() readonly openStateChange = new EventEmitter<boolean>();
  @Output() readonly retry = new EventEmitter<void>();
  readonly isOpen = signal(false);
  readonly opensUp = signal(false);
  readonly menuMaxHeight = signal(240);
  readonly selectedValue = signal<CommonDropdownValue | null>(null);
  readonly activeIndex = signal(-1);
  readonly searchQuery = signal('');
  readonly isSearching = signal(false);
  private readonly failedOptionImages = signal<ReadonlySet<CommonDropdownValue>>(new Set());
  readonly searchInputValue = computed(() => {
    if (this.isSearching()) {
      return this.searchQuery();
    }
    const option = this.selectedOption;
    if (option) {
      return option.name;
    }
    if (this.selectedLabel) {
      return this.selectedLabel;
    }
    return '';
  });
  readonly filteredOptions = computed<readonly CommonDropdownOption[]>(() => {
    const options = this.optionsSignal();
    if (!this.isSearchable) {
      return options;
    }
    const query = this.searchQuery().trim().toLowerCase();
    if (!query) {
      return options;
    }
    return options.filter((option) => {
      const name = option.name?.toLowerCase() ?? '';
      const subtitle = option.subtitle?.toLowerCase() ?? '';
      const suffix = option.suffix?.toLowerCase() ?? '';
      return name.includes(query) || subtitle.includes(query) || suffix.includes(query);
    });
  });
  private readonly isInputDisabled = signal(false);
  private readonly isControlDisabled = signal(false);
  private onChange: (value: CommonDropdownValue | null) => void = () => { };
  private onTouched: () => void = () => { };
  get triggerId(): string {
    return `${this.id}-trigger`;
  }
  get errorId(): string {
    return `${this.id}-error`;
  }
  get selectedOption(): CommonDropdownOption | undefined {
    return this.options.find((option) => this.optionValue(option) === this.selectedValue());
  }
  get isDisabled(): boolean {
    return this.isInputDisabled() || this.isControlDisabled() || this.loading;
  }
  /** True when the option should render its thumbnail (image present and not broken). */
  hasOptionImage(option: CommonDropdownOption): boolean {
    return !!option.imageUrl && !this.failedOptionImages().has(option.id);
  }
  /** Fallback initials shown when an option has an image that failed to load. */
  optionInitials(name: string): string {
    const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    const first = parts[0].charAt(0);
    const last = parts.length > 1 ? parts[parts.length - 1].charAt(0) : '';
    return `${first}${last}`.toUpperCase();
  }
  onOptionImageError(option: CommonDropdownOption): void {
    this.failedOptionImages.update((failed) => {
      if (failed.has(option.id)) return failed;
      const next = new Set(failed);
      next.add(option.id);
      return next;
    });
  }
  ngOnDestroy(): void {
    if (CommonDropdownComponent.activeDropdown === this) {
      CommonDropdownComponent.activeDropdown = null;
    }
  }
  writeValue(value: unknown): void {
    this.setValue(this.toDropdownValue(value), false);
  }
  registerOnChange(onChange: (value: CommonDropdownValue | null) => void): void {
    this.onChange = onChange;
  }
  registerOnTouched(onTouched: () => void): void {
    this.onTouched = onTouched;
  }
  setDisabledState(isDisabled: boolean): void {
    this.isControlDisabled.set(isDisabled);
    if (isDisabled) this.close();
  }
  toggle(event: Event): void {
    event.preventDefault();
    if (this.isDisabled) return;
    if (this.isOpen()) {
      this.close();
      return;
    }
    this.open();
  }
  select(option: CommonDropdownOption, event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();
    if (option.disabled) return;
    this.optionSelected.emit(option);
    this.setValue(this.optionValue(option), true);
    this.isSearching.set(false);
    this.searchQuery.set('');
    this.close();
    if (this.inlineSearchInput) {
      this.inlineSearchInput.nativeElement.value = option.name;
    }
    if (!this.isSearchable) {
      this.trigger?.nativeElement.focus();
    }
  }
  clearSelection(event: Event): void {
    event.stopPropagation();
    event.preventDefault();
    if (this.isDisabled) return;
    this.setValue(null, true);
    this.close();
  }
  requestRetry(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.retry.emit();
  }
  onInlineInputFocus(): void {
    if (this.isDisabled) return;
    if (!this.isOpen()) {
      this.open();
    }
    setTimeout(() => {
      this.inlineSearchInput?.nativeElement.select();
    }, 0);
  }
  onInlineInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.isSearching.set(true);
    this.searchQuery.set(value);
    this.activeIndex.set(0);
    if (!this.isOpen()) {
      this.open();
    }
  }
  onInlineInputKeydown(event: KeyboardEvent): void {
    if (this.isDisabled) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      this.close();
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!this.isOpen()) {
        this.open();
      }
      this.moveActiveOption(event.key === 'ArrowDown' ? 1 : -1);
      this.scrollActiveOptionIntoView(this.activeIndex());
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      if (!this.isOpen()) {
        this.open();
        return;
      }
      const list = this.filteredOptions();
      const activeIdx = this.activeIndex();
      const option = activeIdx >= 0 && activeIdx < list.length ? list[activeIdx] : list[0];
      if (option && !option.disabled) {
        this.select(option);
      }
      return;
    }
    if (event.key === 'Tab') {
      if (this.isOpen()) {
        this.close();
      }
    }
  }
  onSearchableTriggerClick(event: MouseEvent): void {
    if (this.isDisabled) return;
    const target = event.target as HTMLElement | null;
    if (target === this.inlineSearchInput?.nativeElement) {
      return;
    }
    if (this.isOpen()) {
      this.close();
    } else {
      this.open();
      this.inlineSearchInput?.nativeElement.focus();
      this.inlineSearchInput?.nativeElement.select();
    }
  }
  onKeydown(event: KeyboardEvent): void {
    if (this.isDisabled) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      this.close();
      this.trigger?.nativeElement.focus();
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!this.isOpen()) {
        this.openFromKeyboard();
        return;
      }
      const option = this.filteredOptions()[this.activeIndex()];
      if (option) this.select(option);
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!this.isOpen()) {
        this.openFromKeyboard();
      }
      this.moveActiveOption(event.key === 'ArrowDown' ? 1 : -1);
      this.scrollActiveOptionIntoView(this.activeIndex());
    }
  }
  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as Node | null;
    if (target && !this.hostElement.nativeElement.contains(target)) {
      this.close();
    }
  }
  private openFromKeyboard(): void {
    this.open();
  }
  private open(): void {
    const activeDropdown = CommonDropdownComponent.activeDropdown;
    if (activeDropdown && activeDropdown !== this) {
      activeDropdown.close();
    }
    CommonDropdownComponent.activeDropdown = this;
    this.updateMenuPlacement();
    this.isOpen.set(true);
    this.activeIndex.set(this.selectedOptionIndex());
    this.opened.emit();
    this.openStateChange.emit(true);
  }
  private close(): void {
    const wasOpen = this.isOpen();
    if (CommonDropdownComponent.activeDropdown === this) {
      CommonDropdownComponent.activeDropdown = null;
    }
    this.isOpen.set(false);
    this.activeIndex.set(-1);
    this.isSearching.set(false);
    this.searchQuery.set('');
    if (this.inlineSearchInput) {
      this.inlineSearchInput.nativeElement.value = this.searchInputValue();
    }
    if (wasOpen) this.openStateChange.emit(false);
    if (wasOpen) this.onTouched();
  }
  private updateMenuPlacement(): void {
    const trigger = this.isSearchable
      ? this.inlineSearchInput?.nativeElement
      : this.trigger?.nativeElement;
    if (!trigger) return;
    const triggerRect = trigger.getBoundingClientRect();
    const clippingContainer = this.hostElement.nativeElement.closest(
      '.modal-form-scroll, .modal-sheet',
    );
    const boundaryRect = clippingContainer?.getBoundingClientRect();
    const boundaryTop = Math.max(0, boundaryRect?.top ?? 0);
    const boundaryBottom = Math.min(window.innerHeight, boundaryRect?.bottom ?? window.innerHeight);
    const spaceAbove = Math.max(0, triggerRect.top - boundaryTop);
    const spaceBelow = Math.max(0, boundaryBottom - triggerRect.bottom);
    const expectedHeight = Math.min(240, Math.max(48, this.options.length * 40 + 12));
    const shouldOpenUp = spaceBelow < expectedHeight + 8 && spaceAbove > spaceBelow;
    const availableSpace = shouldOpenUp ? spaceAbove : spaceBelow;
    this.opensUp.set(shouldOpenUp);
    this.menuMaxHeight.set(Math.max(48, Math.min(240, availableSpace - 8)));
  }
  private moveActiveOption(direction: 1 | -1): void {
    const list = this.filteredOptions();
    const enabledOptions = list
      .map((option, index) => ({ option, index }))
      .filter(({ option }) => !option.disabled);
    if (enabledOptions.length === 0) return;
    const currentIndex = enabledOptions.findIndex(({ index }) => index === this.activeIndex());
    const nextIndex =
      currentIndex === -1
        ? direction === 1
          ? 0
          : enabledOptions.length - 1
        : (currentIndex + direction + enabledOptions.length) % enabledOptions.length;
    this.activeIndex.set(enabledOptions[nextIndex].index);
  }
  private scrollActiveOptionIntoView(index: number): void {
    const list = this.optionsList?.nativeElement;
    if (!list) return;
    const items = list.querySelectorAll<HTMLElement>('.common-dropdown__option');
    items[index]?.scrollIntoView({ block: 'nearest' });
  }
  private selectedOptionIndex(): number {
    return this.filteredOptions().findIndex(
      (option) => this.optionValue(option) === this.selectedValue(),
    );
  }
  optionValue(option: CommonDropdownOption): CommonDropdownValue {
    return option.value ?? option.id;
  }
  private setValue(value: CommonDropdownValue | null, emit: boolean): void {
    this.selectedValue.set(value);
    if (!emit) return;
    this.onChange(value);
    this.valueChange.emit(value);
    this.onTouched();
  }
  private toDropdownValue(value: unknown): CommonDropdownValue | null {
    return typeof value === 'string' || typeof value === 'number' ? value : null;
  }
}

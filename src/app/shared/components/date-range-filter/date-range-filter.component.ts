import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  OnInit,
  Output,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  DateFilterPreset,
  DateRangeUtcResult,
  computeDateFilterRange,
  parseLocalDateTime,
  toApiDate,
} from '../../utils/date.util';

export interface DateFilterPresetOption {
  label: string;
  value: DateFilterPreset;
}

let dateRangeFilterSequence = 0;

function formatDisplayRange(fromStr: string | null, toStr: string | null): string {
  if (!fromStr && !toStr) {
    return 'Select Date Range';
  }
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  if (fromStr && !toStr) {
    const [y, m, d] = fromStr.slice(0, 10).split('-').map(Number);
    return `${monthNames[m - 1]} ${String(d).padStart(2, '0')}, ${y}`;
  }
  if (!fromStr && toStr) {
    const [y, m, d] = toStr.slice(0, 10).split('-').map(Number);
    return `${monthNames[m - 1]} ${String(d).padStart(2, '0')}, ${y}`;
  }

  const [y1, m1, d1] = fromStr!.slice(0, 10).split('-').map(Number);
  const [y2, m2, d2] = toStr!.slice(0, 10).split('-').map(Number);

  const m1Name = monthNames[m1 - 1];
  const m2Name = monthNames[m2 - 1];
  const d1Str = String(d1).padStart(2, '0');
  const d2Str = String(d2).padStart(2, '0');

  if (y1 === y2) {
    if (m1 === m2) {
      return `${m1Name} ${d1Str} - ${d2Str}, ${y1}`;
    }
    return `${m1Name} ${d1Str} - ${m2Name} ${d2Str}, ${y1}`;
  }
  return `${m1Name} ${d1Str}, ${y1} - ${m2Name} ${d2Str}, ${y2}`;
}

@Component({
  selector: 'app-date-range-filter',
  standalone: false,
  templateUrl: './date-range-filter.component.html',
  styleUrl: './date-range-filter.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DateRangeFilterComponent implements OnInit {
  private readonly hostElement = inject(ElementRef<HTMLElement>);

  @Input() label = '';
  @Input() id = `date-range-filter-${++dateRangeFilterSequence}`;
  @Input() initialPreset: DateFilterPreset = 'all';
  @Input() showPresetDropdown = true;
  /** When false the range is display-only; users cannot open or edit a custom range. */
  @Input() allowCustomRange = true;
  /** When true the label shows only the month and year (e.g. "Dec 2026"). */
  @Input() monthOnly = false;

  private readonly singleDateModeSignal = signal(false);

  /** When true the picker selects one calendar date instead of a range. */
  @Input()
  set singleDate(value: boolean) {
    this.singleDateModeSignal.set(!!value);
  }
  get singleDate(): boolean {
    return this.singleDateModeSignal();
  }

  @Output() readonly filterChange = new EventEmitter<DateRangeUtcResult>();

  readonly isOpenPresets = signal(false);
  readonly isOpenCustom = signal(false);
  readonly selectedPreset = signal<DateFilterPreset>('all');
  readonly localFrom = signal('');
  readonly localTo = signal('');

  readonly activeRangeResult = signal<DateRangeUtcResult>({
    preset: 'all',
    from_date: null,
    to_date: null,
    localFrom: null,
    localTo: null,
    label: 'All Dates',
  });

  readonly isFilterActive = computed(
    () => this.selectedPreset() !== 'all' || !!this.localFrom() || !!this.localTo(),
  );

  readonly presetDisplayLabel = computed(() => {
    switch (this.selectedPreset()) {
      case 'today':
        return 'Today';
      case 'this_week':
        return 'This Week';
      case 'last_week':
        return 'Last Week';
      case 'this_month':
        return 'This Month';
      case 'last_month':
        return 'Last Month';
      case 'custom':
        return 'Custom';
      default:
        return 'All Dates';
    }
  });

  readonly rangeDisplayLabel = computed(() => {
    const from = this.localFrom();
    const to = this.localTo();
    if (this.singleDate) {
      return from || to ? formatDisplayRange(from || to, null) : 'Select Date';
    }
    if (!from && !to) {
      return 'Select Date Range';
    }
    if (this.monthOnly) {
      const source = from || to;
      const [year, month] = source.slice(0, 10).split('-').map(Number);
      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return `${monthNames[month - 1]} ${year}`;
    }
    return formatDisplayRange(from, to);
  });

  readonly presetOptions: DateFilterPresetOption[] = [
    { label: 'All Dates', value: 'all' },
    { label: 'Today', value: 'today' },
    { label: 'This Week', value: 'this_week' },
    { label: 'Last Week', value: 'last_week' },
    { label: 'This Month', value: 'this_month' },
    { label: 'Last Month', value: 'last_month' },
    { label: 'Custom', value: 'custom' },
  ];

  ngOnInit(): void {
    if (this.initialPreset !== 'all') {
      this.applyPreset(this.initialPreset, false);
    }
  }

  togglePresets(): void {
    const nextState = !this.isOpenPresets();
    this.closeAll();
    this.isOpenPresets.set(nextState);
  }

  toggleCustom(): void {
    if (!this.allowCustomRange) return;
    const nextState = !this.isOpenCustom();
    this.closeAll();
    this.isOpenCustom.set(nextState);
  }

  closeAll(): void {
    this.isOpenPresets.set(false);
    this.isOpenCustom.set(false);
  }

  onPresetClick(preset: DateFilterPreset): void {
    if (preset === 'all') {
      this.clearFilter();
      this.closeAll();
      return;
    }

    if (preset === 'custom') {
      this.closeAll();
      this.isOpenCustom.set(true);
      return;
    }

    this.applyPreset(preset, true);
    this.closeAll();
  }

  onFromDateChange(event: Event): void {
    const val = (event.target as HTMLInputElement).value?.trim() || '';
    this.localFrom.set(val);
    this.onCustomRangeChange();
  }

  onToDateChange(event: Event): void {
    const val = (event.target as HTMLInputElement).value?.trim() || '';
    this.localTo.set(val);
    this.onCustomRangeChange();
  }

  onSingleDateChange(event: Event): void {
    const val = (event.target as HTMLInputElement).value?.trim() || '';
    this.setSingleDate(val, true);
  }

  private onCustomRangeChange(): void {
    const from = this.localFrom();
    const to = this.localTo();

    if (!from && !to) {
      this.clearFilter();
      return;
    }

    this.selectedPreset.set('custom');
    const result = computeDateFilterRange('custom', from, to);
    this.activeRangeResult.set(result);
    this.filterChange.emit(result);
  }

  setSingleDate(dateStr: string | null, emit = true): void {
    const date = (dateStr || '').trim();
    if (!date) {
      return;
    }

    this.selectedPreset.set('custom');
    this.localFrom.set(date);
    this.localTo.set('');
    const result = computeDateFilterRange('custom', date, date);
    this.activeRangeResult.set(result);
    if (emit) {
      this.filterChange.emit(result);
    }
    this.closeAll();
  }

  setCustomRange(fromStr: string | null, toStr: string | null, emit = true): void {
    if (!fromStr && !toStr) {
      this.clearFilter();
      return;
    }

    this.selectedPreset.set('custom');
    this.localFrom.set(fromStr || '');
    this.localTo.set(toStr || '');
    const result = computeDateFilterRange('custom', fromStr, toStr);
    this.activeRangeResult.set(result);
    if (emit) {
      this.filterChange.emit(result);
    }
  }

  navigatePreviousPeriod(months = 1, fallbackDate?: string | null): void {
    const current = parseLocalDateTime(this.localFrom() || fallbackDate) ?? new Date();
    const periodMonths = Math.max(1, Math.trunc(months));
    const start = new Date(current.getFullYear(), current.getMonth() - periodMonths, 1);
    const end = new Date(start.getFullYear(), start.getMonth() + periodMonths, 0);
    this.setCustomRange(toApiDate(start), toApiDate(end), true);
  }

  navigateNextPeriod(months = 1, fallbackDate?: string | null): void {
    const current = parseLocalDateTime(this.localTo() || this.localFrom() || fallbackDate) ?? new Date();
    const periodMonths = Math.max(1, Math.trunc(months));
    const start = new Date(current.getFullYear(), current.getMonth() + 1, 1);
    const end = new Date(start.getFullYear(), start.getMonth() + periodMonths, 0);
    this.setCustomRange(toApiDate(start), toApiDate(end), true);
  }

  clearFilter(event?: Event): void {
    event?.stopPropagation();
    this.selectedPreset.set('all');
    this.localFrom.set('');
    this.localTo.set('');

    const result: DateRangeUtcResult = {
      preset: 'all',
      from_date: null,
      to_date: null,
      localFrom: null,
      localTo: null,
      label: 'All Dates',
    };
    this.activeRangeResult.set(result);
    this.filterChange.emit(result);
  }

  private applyPreset(preset: DateFilterPreset, emit = true): void {
    const result = computeDateFilterRange(preset);
    this.selectedPreset.set(preset);
    this.localFrom.set(result.localFrom || '');
    this.localTo.set(result.localTo || '');
    this.activeRangeResult.set(result);
    if (emit) {
      this.filterChange.emit(result);
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.isOpenPresets() && !this.isOpenCustom()) return;
    const clickedInside = this.hostElement.nativeElement.contains(event.target as Node);
    if (!clickedInside) {
      this.closeAll();
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.closeAll();
  }
}

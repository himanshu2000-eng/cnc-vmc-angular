import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, HostListener, Input, OnInit, ViewChild, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { Industry } from '../../../../../core/models/industry.model';
import { IndustryService } from '../../../../../core/services/industry.service';
import { ToastService } from '../../../../../core/services/toast.service';
import { TopbarService } from '../../../../../layout/components/topbar/topbar.service';
import { UsersService } from '../../users-page/users-page.service';

export interface IndustryOption {
  id: number;
  name: string;
}

@Component({
  selector: 'app-add-industry-modal',
  standalone: false,
  templateUrl: './add-industry-modal.component.html',
  styleUrl: './add-industry-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddIndustryModalComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly usersService = inject(UsersService);
  private readonly industryService = inject(IndustryService);
  private readonly toastService = inject(ToastService);
  private readonly topbarService = inject(TopbarService);
  private readonly destroyRef = inject(DestroyRef);

  @ViewChild('dropdownContainer') private readonly dropdownContainer?: ElementRef<HTMLElement>;
  @ViewChild('dropdownTrigger') private readonly dropdownTrigger?: ElementRef<HTMLButtonElement>;

  @Input() mobileUserId = 0;
  @Input() userRoleId = 0;
  @Input() assignedIndustryIds: readonly number[] = [];
  @Input() assignmentSubject = 'user';

  readonly industries = signal<Industry[]>([]);
  readonly selectedIndustryId = signal<number | null>(null);
  readonly isIndustriesLoading = signal(false);
  readonly loadFailed = signal(false);
  readonly isSubmitting = signal(false);

  readonly isDropdownOpen = signal(false);
  readonly opensUp = signal(false);
  readonly menuMaxHeight = signal(240);
  readonly activeOptionIndex = signal(-1);

  readonly industryOptions = computed<IndustryOption[]>(() => {
    const assignedIds = new Set(this.assignedIndustryIds.map((id) => Number(id)));

    return this.industries().filter((station) => !assignedIds.has(station.id)).map((station) => ({
      id: station.id,
      name: station.name,
    }));
  });

  readonly selectedIndustry = computed(() => {
    const id = this.selectedIndustryId();
    if (!id) return null;
    return this.industries().find((station) => station.id === id) ?? null;
  });

  ngOnInit(): void {
    this.loadIndustries();
  }

  toggleDropdown(event: Event): void {
    event.preventDefault();
    if (this.isSubmitting() || this.isIndustriesLoading()) return;

    if (this.isDropdownOpen()) {
      this.closeDropdown();
    } else {
      this.openDropdown();
    }
  }

  openDropdown(): void {
    this.updateMenuPlacement();
    this.isDropdownOpen.set(true);
    const selectedIdx = this.industryOptions().findIndex(
      (option) => option.id === this.selectedIndustryId(),
    );
    this.activeOptionIndex.set(selectedIdx);
  }

  closeDropdown(): void {
    this.isDropdownOpen.set(false);
    this.activeOptionIndex.set(-1);
  }

  selectIndustry(option: IndustryOption, event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();

    this.selectedIndustryId.set(option.id);
    this.closeDropdown();
    this.dropdownTrigger?.nativeElement.focus();
  }

  retryLoadIndustries(event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();
    if (this.isIndustriesLoading()) return;

    this.loadIndustries();
  }

  onDropdownKeydown(event: KeyboardEvent): void {
    if (this.isSubmitting() || this.isIndustriesLoading()) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      this.closeDropdown();
      this.dropdownTrigger?.nativeElement.focus();
      return;
    }

    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!this.isDropdownOpen()) {
        this.openDropdown();
        return;
      }

      const option = this.industryOptions()[this.activeOptionIndex()];
      if (option) {
        this.selectIndustry(option);
      }
      return;
    }

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!this.isDropdownOpen()) {
        this.openDropdown();
      }
      this.moveActiveOption(event.key === 'ArrowDown' ? 1 : -1);
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as Node | null;
    if (this.isDropdownOpen() && target && !this.dropdownContainer?.nativeElement.contains(target)) {
      this.closeDropdown();
    }
  }

  close(): void {
    if (!this.isSubmitting()) this.activeModal.dismiss();
  }

  submit(event: Event): void {
    event.preventDefault();
    if (this.isSubmitting()) return;

    const industryId = this.selectedIndustryId();
    if (!industryId) {
      this.toastService.error('Select a fuel station');
      return;
    }

    if (!this.isValidId(this.mobileUserId) || !this.isValidId(this.userRoleId)) {
      this.toastService.error('User information is unavailable');
      return;
    }

    this.isSubmitting.set(true);
    this.usersService.createMobileUserIndustryRelation({
      industry_id: industryId,
      mobile_user_id: this.mobileUserId,
      user_role_id: this.userRoleId,
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isSubmitting.set(false);
        if (response.status === false) {
          this.toastService.error(response.message?.trim() || 'Failed to add industry');
          return;
        }

        this.toastService.success(response.message?.trim() || 'Industry added successfully');
        this.topbarService.requestIndustryListRefresh();
        this.activeModal.close(true);
      },
      error: (error: Error) => {
        this.isSubmitting.set(false);
        this.toastService.error(error.message?.trim() || 'Failed to add industry');
      },
    });
  }

  private moveActiveOption(direction: 1 | -1): void {
    const options = this.industryOptions();
    if (options.length === 0) return;

    const currentIndex = this.activeOptionIndex();
    const nextIndex = currentIndex === -1 ? direction === 1 ? 0 : options.length - 1
      : (currentIndex + direction + options.length) % options.length;

    this.activeOptionIndex.set(nextIndex);
  }

  private updateMenuPlacement(): void {
    const trigger = this.dropdownTrigger?.nativeElement;
    if (!trigger) return;

    const triggerRect = trigger.getBoundingClientRect();
    const spaceBelow = window.innerHeight - triggerRect.bottom;
    const spaceAbove = triggerRect.top;
    const expectedHeight = Math.min(240, Math.max(48, this.industryOptions().length * 40 + 12));
    const shouldOpenUp = spaceBelow < expectedHeight + 12 && spaceAbove > spaceBelow;
    const availableSpace = shouldOpenUp ? spaceAbove : spaceBelow;

    this.opensUp.set(shouldOpenUp);
    this.menuMaxHeight.set(Math.max(48, Math.min(240, availableSpace - 16)));
  }

  private loadIndustries(): void {
    this.isIndustriesLoading.set(true);
    this.loadFailed.set(false);
    this.industryService.getIndustryDropdownList({ search_word: '' }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isIndustriesLoading.set(false);
        if (response.status === false) {
          this.loadFailed.set(true);
          this.toastService.error(response.message?.trim() || 'Failed to load industries');
          return;
        }

        this.industries.set(response.data ?? []);
      },
      error: (error: Error) => {
        this.isIndustriesLoading.set(false);
        this.loadFailed.set(true);
        this.toastService.error(error.message?.trim() || 'Failed to load industries');
      },
    });
  }

  private isValidId(value: number): boolean {
    return Number.isFinite(value) && value > 0;
  }
}

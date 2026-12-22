import { ChangeDetectionStrategy, Component, DestroyRef, EventEmitter, HostBinding, HostListener, OnInit, Output, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { ToastService } from '../../../core/services/toast.service';
import { CommonDropdownValue } from '../../../shared/components/common-dropdown/common-dropdown.component';
import { ChangePasswordStep, TopbarBranch, TopbarStation } from './topbar.model';
import { TopbarService } from './topbar.service';

@Component({
  selector: 'app-topbar',
  templateUrl: './topbar.component.html',
  styleUrl: './topbar.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TopbarComponent implements OnInit {
  @Output() sidebarToggle = new EventEmitter<void>();

  private readonly toastService = inject(ToastService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  readonly topbarService = inject(TopbarService);
  readonly authService = {
    currentUser: this.topbarService.currentUser,
  };
  private readonly modalService = inject(NgbModal);

  readonly isDropdownOpen = signal(false);
  readonly isChangePasswordOpen = signal(false);
  readonly changePasswordStep = signal<ChangePasswordStep>('confirm');
  readonly isSendingChangePassword = signal(false);
  readonly accessIndustries = signal<TopbarStation[]>([]);
  readonly selectedStationId = signal<number | null>(null);
  readonly isAccessIndustriesLoading = signal(false);
  readonly accessIndustriesLoadFailed = signal(false);
  readonly isIndustryChanging = signal(false);
  readonly accessBranches = signal<TopbarBranch[]>([]);
  readonly selectedBranchId = signal<number | null>(null);
  readonly isBranchesLoading = signal(false);
  readonly branchesLoadFailed = signal(false);
  readonly isBranchChanging = signal(false);
  readonly profileImageUrl = this.topbarService.profileImageUrl;
  private accessIndustriesLoaded = false;
  private accessBranchesLoaded = false;

  @HostBinding('class.has-modal-open')
  get hasModalOpen(): boolean {
    return this.isChangePasswordOpen();
  }

  ngOnInit(): void {
    this.loadAccessIndustries();
    this.topbarService.industryListRefreshRequested$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() =>
      this.loadAccessIndustries(true)
    );
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    if (!target.closest('.profile-dropdown') && this.isDropdownOpen()) {
      this.isDropdownOpen.set(false);
    }
  }

  toggleSidebar(): void {
    this.sidebarToggle.emit();
  }

  toggleDropdown(): void {
    this.isDropdownOpen.update((isOpen) => !isOpen);
  }

  onProfileImageError(): void {
    this.topbarService.setProfileImage(null);
  }

  onStationSelected(value: CommonDropdownValue | null): void {
    const stationId = Number(value);
    const station = this.accessIndustries().find((item) => item.id === stationId);
    if (!station || station.id === this.selectedStationId() || this.isIndustryChanging()) return;

    if (!Number.isFinite(station.relationId) || station.relationId <= 0) {
      this.toastService.error('Fuel station selection is unavailable');
      return;
    }

    this.isIndustryChanging.set(true);
    this.topbarService.changeIndustry(station.relationId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        if (!response.status) {
          this.isIndustryChanging.set(false);
          this.toastService.error(response.message?.trim() || 'Failed to change fuel station');
          return;
        }

        this.applySelectedStation(station);
        this.isIndustryChanging.set(false);
        this.toastService.success(response.message?.trim() || 'Industry changed successfully');
        this.loadAccessIndustries(true);
        this.loadAccessBranches(true);
      },
      error: (error: Error) => {
        this.isIndustryChanging.set(false);
        this.toastService.error(error.message?.trim() || 'Failed to change fuel station');
      },
    });
  }

  retryLoadAccessIndustries(): void {
    this.loadAccessIndustries(true);
  }

  loadAccessIndustries(force = false): void {
    if (this.isAccessIndustriesLoading() || (this.accessIndustriesLoaded && !force)) return;

    this.isAccessIndustriesLoading.set(true);
    this.accessIndustriesLoadFailed.set(false);

    this.topbarService.getAccessIndustryList(force).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isAccessIndustriesLoading.set(false);
        if (!response.status) {
          this.accessIndustriesLoadFailed.set(true);
          return;
        }

        const stations = (response.industries ?? response.data ?? []).map((station) => ({
          // `id` is the user/industry relation ID; the application context
          // must use `industry_id` for subsequent industry APIs.
          id: Number(station.industry_id ?? station.id),
          relationId: Number(station.id),
          name: String(
            station.industry_name ?? station.industry ?? station.company_name ?? '',
          ).trim(),
          logoUrl: station.logo_url ?? null,
          imageUrl: (station.image_url ?? station.logo_url ?? null)?.trim() || null,
        })).filter((station) => Number.isFinite(station.id) && station.id > 0 && !!station.name);
        this.accessIndustries.set(stations);
        this.accessIndustriesLoaded = true;

        const selectedIndustryId = Number(
          response.selected_industry?.industry_id ?? response.selected_company,
        );
        const selectedStationImageUrl = response.selected_industry?.image_url?.trim() || null;

        const selectedStation = stations.find((station) => station.id === selectedIndustryId);
        if (selectedStation) {
          this.applySelectedStation(selectedStation);
          // `selected_industry.image_url` is the signed-in user's photo, not the
          // industry image, so it must never replace `station.imageUrl` (which the
          // station switcher renders as the industry logo).
          this.topbarService.setProfileImage(selectedStationImageUrl);
          this.loadAccessBranches(true);
        } else {
          this.selectedStationId.set(null);
          this.topbarService.setProfileImage(selectedStationImageUrl);
          this.topbarService.clearStation();
          this.accessBranches.set([]);
          this.selectedBranchId.set(null);
          this.topbarService.clearBranch();
        }
      },
      error: () => {
        this.isAccessIndustriesLoading.set(false);
        this.accessIndustriesLoadFailed.set(true);
      },
    });
  }

  private applySelectedStation(station: TopbarStation): void {
    this.selectedStationId.set(station.id);
    this.topbarService.setStation(station);
  }

  onBranchSelected(value: CommonDropdownValue | null): void {
    const branchId = Number(value);
    const branch = this.accessBranches().find((item) => item.id === branchId);
    if (!branch || branch.id === this.selectedBranchId() || this.isBranchChanging()) return;

    this.isBranchChanging.set(true);
    this.topbarService.switchBranch(branch.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isBranchChanging.set(false);
        if (!response.status) {
          this.toastService.error(response.message?.trim() || 'Failed to switch branch');
          return;
        }
        this.selectedBranchId.set(branch.id);
        this.topbarService.setBranch(branch);
        this.toastService.success(response.message?.trim() || 'Branch switched successfully');
      },
      error: (error: Error) => {
        this.isBranchChanging.set(false);
        this.toastService.error(error.message?.trim() || 'Failed to switch branch');
      },
    });
  }

  retryLoadAccessBranches(): void {
    this.loadAccessBranches(true);
  }

  loadAccessBranches(force = false): void {
    if (this.isBranchesLoading() || (this.accessBranchesLoaded && !force)) return;

    this.isBranchesLoading.set(true);
    this.branchesLoadFailed.set(false);

    this.topbarService.getAccessBranchList(force).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isBranchesLoading.set(false);
        if (!response.status) {
          this.branchesLoadFailed.set(true);
          return;
        }
        const branches = (response.branches ?? []).filter((b) => Number.isFinite(b.id) && b.id > 0);
        this.accessBranches.set(branches);
        this.accessBranchesLoaded = true;
        const activeId = Number(response.selected_branch_id);
        const selected = branches.find((b) => b.id === activeId) ?? branches[0] ?? null;
        if (selected) {
          this.selectedBranchId.set(selected.id);
          this.topbarService.setBranch(selected);
        } else {
          this.selectedBranchId.set(null);
          this.topbarService.clearBranch();
        }
      },
      error: () => {
        this.isBranchesLoading.set(false);
        this.branchesLoadFailed.set(true);
      },
    });
  }

  goToProfile(): void {
    this.isDropdownOpen.set(false);
    this.router.navigate(['/profile']).catch(() => { });
  }

  goToChangePassword(): void {
    this.isDropdownOpen.set(false);
    this.changePasswordStep.set('confirm');
    this.isChangePasswordOpen.set(true);
  }

  closeChangePasswordModal(): void {
    if (this.isSendingChangePassword()) return;
    this.isChangePasswordOpen.set(false);
  }

  confirmSendChangePasswordLink(): void {
    const user = this.topbarService.currentUser();
    const email = user?.email?.trim();
    if (!email) {
      this.toastService.error('Logged in user email not found');
      return;
    }

    this.isSendingChangePassword.set(true);
    const resetUrl = `${window.location.origin}/reset-password`;

    this.topbarService.sendForgotPasswordLink(email, resetUrl).subscribe({
      next: () => {
        this.isSendingChangePassword.set(false);
        this.changePasswordStep.set('sent');
      },
      error: (error: { message?: string }) => {
        this.isSendingChangePassword.set(false);
        this.toastService.error(error?.message || 'Failed to send reset link');
      },
    });
  }

  openEmailApp(): void {
    window.open('https://mail.google.com', '_blank');
  }

  resendPasswordLink(): void {
    const user = this.topbarService.currentUser();
    const email = user?.email?.trim();
    if (!email || this.isSendingChangePassword()) return;

    this.isSendingChangePassword.set(true);
    const resetUrl = `${window.location.origin}/reset-password`;

    this.topbarService.sendForgotPasswordLink(email, resetUrl).subscribe({
      next: () => {
        this.isSendingChangePassword.set(false);
        this.toastService.success('Reset link resent successfully');
      },
      error: (error: { message?: string }) => {
        this.isSendingChangePassword.set(false);
        this.toastService.error(error?.message || 'Failed to resend reset link');
      },
    });
  }

  logout(): void {
    this.isDropdownOpen.set(false);
    this.topbarService.logout();
    this.router.navigate(['/login']).catch(() => { });
  }
}

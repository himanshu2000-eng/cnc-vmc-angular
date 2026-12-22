import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { ActivatedRoute, Router } from '@angular/router';
import { take } from 'rxjs/operators';
import { Industry, IndustryFormResponse, IndustryMobileUserRelation } from '../../../core/models/industry.model';
import { IndustryService } from '../../../core/services/industry.service';
import { ToastService } from '../../../core/services/toast.service';
import { extractApiErrorMessage, isApiSuccess } from '../../../core/utils/api-error.util';
import { ConfirmModalComponent } from '../../../shared/components/confirm-modal/confirm-modal.component';
import { formatLocalTimeFromUtc } from '../../../shared/utils/date.util';
import { InitialDataTemplateModalComponent } from '../initial-data-template/initial-data-template-modal.component';
import { AddIndustryUserComponent } from './add-industry-user/add-industry-user.component';
import { AddEditIndustryComponent } from '../add-edit-industry/add-edit-industry.component';
import { EntityLinkOrigin, readEntityLinkOrigin } from '../../../shared/utils/entity-route.util';

@Component({
  selector: 'app-industry-detail',
  standalone: false,
  templateUrl: './industry-detail.component.html',
  styleUrl: './industry-detail.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IndustryDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly modalService = inject(NgbModal);
  private readonly industryService = inject(IndustryService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly industry = signal<IndustryFormResponse['data'] | null>(null);
  readonly isLoading = signal(false);
  readonly recordId = signal<number | null>(null);
  readonly userRelations = signal<IndustryMobileUserRelation[]>([]);
  readonly isUserRelationsLoading = signal(false);
  readonly deletingUserId = signal<number | null>(null);
  readonly activeTab = signal<'users' | 'branches'>('users');
  readonly branches = signal<any[]>([]);
  readonly isBranchesLoading = signal(false);
  readonly isBranchFormOpen = signal(false);
  readonly isSavingBranch = signal(false);
  readonly editingBranchId = signal<number | null>(null);
  readonly branchName = signal('');
  readonly branchCode = signal('');
  readonly branchPhone = signal('');
  readonly branchEmail = signal('');
  readonly branchStreet = signal('');
  readonly branchStateId = signal<number | null>(null);
  readonly branchCityId = signal<number | null>(null);
  readonly branchStates = signal<{ id: number; name: string }[]>([]);
  readonly branchCities = signal<{ id: number; name: string }[]>([]);
  readonly branchIsDefault = signal(false);

  readonly stationIds = signal<number[]>([]);
  origin: EntityLinkOrigin | null = null;

  readonly linkOrigin = computed<EntityLinkOrigin>(() => {
    const item = this.industry();
    const id = item?.id ?? this.recordId();
    return {
      label: 'Industries',
      commands: ['/industries'],
      iconSrc: 'assets/industry/fuel.png',
      recordLabel: item?.name || (id ? `Fuel station #${id}` : null),
      recordCommands: id ? ['/industries', 'details', id] : ['/industries'],
    };
  });

  ngOnInit(): void {
    this.origin = readEntityLinkOrigin(this.router);
    const stateIds = history.state?.stationIds;
    if (Array.isArray(stateIds) && stateIds.length > 0) {
      this.stationIds.set(stateIds);
    }

    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const recordId = Number(params.get('id'));
      if (!Number.isFinite(recordId) || recordId <= 0) {
        this.toastService.error('Fuel station ID not found');
        return;
      }

      this.recordId.set(recordId);
      this.loadIndustry(recordId);
      this.loadUserRelations(recordId);
      this.loadBranches(recordId);
      this.loadBranchStates();
      this.loadBranches(recordId);
    });
  }

  canNavigatePrevious(): boolean {
    const ids = this.stationIds();
    const currentId = this.recordId();
    if (!currentId || ids.length === 0) return false;
    return ids.indexOf(currentId) > 0;
  }

  canNavigateNext(): boolean {
    const ids = this.stationIds();
    const currentId = this.recordId();
    if (!currentId || ids.length === 0) return false;
    const index = ids.indexOf(currentId);
    return index >= 0 && index < ids.length - 1;
  }

  onPreviousStation(): void {
    const ids = this.stationIds();
    const currentId = this.recordId();
    const index = ids.indexOf(currentId ?? 0);
    if (index > 0) {
      const prevId = ids[index - 1];
      void this.router.navigate(['/industries', 'details', prevId], {
        state: { stationIds: ids, origin: this.origin },
      });
    }
  }

  onNextStation(): void {
    const ids = this.stationIds();
    const currentId = this.recordId();
    const index = ids.indexOf(currentId ?? 0);
    if (index >= 0 && index < ids.length - 1) {
      const nextId = ids[index + 1];
      void this.router.navigate(['/industries', 'details', nextId], {
        state: { stationIds: ids, origin: this.origin },
      });
    }
  }

  backToIndustries(): void {
    if (this.origin) {
      void this.router.navigate(this.origin.commands);
      return;
    }
    void this.router.navigate(['/industries']);
  }

  backToOriginRecord(): void {
    const origin = this.origin;
    if (!origin?.recordCommands) return;
    void this.router.navigate(origin.recordCommands, { state: origin.recordState });
  }

  openLoadData(): void {
    const industryId = Number(this.industry()?.id ?? this.recordId());
    if (!Number.isFinite(industryId) || industryId <= 0) {
      this.toastService.error('Fuel station ID not found');
      return;
    }

    const modalRef = this.modalService.open(InitialDataTemplateModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
      windowClass: 'initial-data-template-window',
    });
    modalRef.componentInstance.industryId = industryId;
  }

  openEditIndustry(): void {
    const station = this.industry();
    const stationId = station?.id ?? this.recordId();
    if (!stationId) {
      this.toastService.error('Fuel station ID not found');
      return;
    }

    const modalRef = this.modalService.open(AddEditIndustryComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.industry = (station as Industry) ?? ({ id: stationId } as Industry);
    modalRef.result.then((saved) => {
      if (!saved) return;
      this.loadIndustry(stationId);
      this.industryService.loadIndustries();
    }).catch(() => { });
  }

  openAddUser(): void {
    const industryId = Number(this.industry()?.id ?? this.recordId());
    if (!Number.isFinite(industryId) || industryId <= 0) {
      this.toastService.error('Fuel station ID not found');
      return;
    }

    const modalRef = this.modalService.open(AddIndustryUserComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: false,
    });
    modalRef.componentInstance.industryId = industryId;
    modalRef.componentInstance.relation = null;
    modalRef.closed.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.loadUserRelations(industryId);
    });
  }

  openEditUser(relation: IndustryMobileUserRelation): void {
    const industryId = Number(this.industry()?.id ?? this.recordId() ?? relation.industry_id);
    if (!Number.isFinite(industryId) || industryId <= 0) {
      this.toastService.error('Fuel station ID not found');
      return;
    }

    const modalRef = this.modalService.open(AddIndustryUserComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: false,
    });
    modalRef.componentInstance.industryId = industryId;
    modalRef.componentInstance.relation = relation;
    modalRef.result.then((saved) => {
      if (saved) this.loadUserRelations(industryId);
    }).catch(() => { });
  }

  deleteUser(relation: IndustryMobileUserRelation): void {
    const userId = Number(relation.mobile_user_id);
    const industryId = Number(this.industry()?.id ?? this.recordId() ?? relation.industry_id);
    if (!Number.isFinite(userId) || userId <= 0) {
      this.toastService.error('User ID not found');
      return;
    }
    if (!Number.isFinite(industryId) || industryId <= 0) {
      this.toastService.error('Fuel station ID not found');
      return;
    }
    if (this.deletingUserId()) return;

    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.title = 'Delete User?';
    modalRef.componentInstance.message = 'This will delete the user from this fuel station without deleting the account.';
    modalRef.componentInstance.entityName = relation.mobile_user_name || undefined;
    modalRef.componentInstance.confirmLabel = 'Delete';
    modalRef.componentInstance.variant = 'destructive';

    modalRef.result.then((confirmed) => {
      if (confirmed) this.confirmDeleteUser(userId, industryId);
    }).catch(() => { });
  }

  isDeletingUser(userId: number): boolean {
    return this.deletingUserId() === userId;
  }

  formatDayStartTime(timeValue: string | number | null | undefined): string {
    return formatLocalTimeFromUtc(timeValue) || '—';
  }

  private confirmDeleteUser(userId: number, industryId: number): void {
    this.deletingUserId.set(userId);
    this.industryService.deleteIndustryUser({
      user_id: userId,
      industry_id: industryId,
    }).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.deletingUserId.set(null);
        if (!isApiSuccess(response)) {
          this.toastService.error(response.message?.trim() || 'Failed to delete user');
          return;
        }

        this.toastService.success(response.message?.trim() || 'Fuel station user relation deleted successfully');
        this.loadUserRelations(industryId);
      },
      error: (error: unknown) => {
        this.deletingUserId.set(null);
        this.toastService.error(extractApiErrorMessage(error, 'Failed to delete user'));
      },
    });
  }

  private loadIndustry(recordId: number): void {
    this.isLoading.set(true);
    this.industryService.getIndustryForm(recordId).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isLoading.set(false);
        if (response.status === false || !response.data) {
          this.toastService.error(response.message?.trim() || 'Failed to load fuel station details');
          return;
        }

        this.industry.set(response.data);
      },
      error: (error: Error) => {
        this.isLoading.set(false);
        this.toastService.error(error.message?.trim() || 'Failed to load fuel station details');
      },
    });
  }

  private loadUserRelations(industryId: number): void {
    this.isUserRelationsLoading.set(true);
    this.industryService.getIndustryMobileUsersRelationList({
      industry_id: industryId,
      limit: 80,
      page: 1,
    }).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isUserRelationsLoading.set(false);
        if (response.status === false) {
          this.userRelations.set([]);
          this.toastService.error(response.message?.trim() || 'Failed to load fuel station users');
          return;
        }

        this.userRelations.set(response.data ?? []);
      },
      error: (error: Error) => {
        this.isUserRelationsLoading.set(false);
        this.userRelations.set([]);
        this.toastService.error(error.message?.trim() || 'Failed to load fuel station users');
      },
    });
  }

  private loadBranches(industryId: number): void {
    this.isBranchesLoading.set(true);
    this.industryService.getIndustryBranchList(industryId).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.isBranchesLoading.set(false);
        this.branches.set(res.status ? (res.data ?? []) : []);
      },
      error: () => {
        this.isBranchesLoading.set(false);
        this.branches.set([]);
      },
    });
  }

  private loadBranchStates(): void {
    this.industryService.getStateDropdown().pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res: any) => this.branchStates.set(res?.status ? (res.data ?? []) : []),
    });
  }

  onBranchStateChange(stateId: number | null): void {
    this.branchStateId.set(stateId);
    this.branchCityId.set(null);
    this.branchCities.set([]);
    if (stateId) {
      this.industryService.getCityDropdown(stateId).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (res: any) => this.branchCities.set(res?.status ? (res.data ?? []) : []),
      });
    }
  }

  openAddBranchForm(): void {
    this.editingBranchId.set(null);
    this.branchName.set('');
    this.branchCode.set('');
    this.branchPhone.set('');
    this.branchEmail.set('');
    this.branchStreet.set('');
    this.branchStateId.set(null);
    this.branchCityId.set(null);
    this.branchCities.set([]);
    this.branchIsDefault.set(false);
    this.isBranchFormOpen.set(true);
  }

  openEditBranchForm(branch: any): void {
    this.editingBranchId.set(branch.id);
    this.branchName.set(branch.name || '');
    this.branchCode.set(branch.code || '');
    this.branchPhone.set(branch.phone || '');
    this.branchEmail.set(branch.email || '');
    this.branchStreet.set(branch.street || '');
    this.branchStateId.set(branch.state_id ?? null);
    this.branchCityId.set(branch.city_id ?? null);
    this.branchCities.set([]);
    if (branch.state_id) {
      this.industryService.getCityDropdown(branch.state_id).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (res: any) => this.branchCities.set(res?.status ? (res.data ?? []) : []),
      });
    }
    this.branchIsDefault.set(!!branch.is_default);
    this.isBranchFormOpen.set(true);
  }

  closeBranchForm(): void {
    if (this.isSavingBranch()) return;
    this.isBranchFormOpen.set(false);
  }

  saveBranch(): void {
    const industryId = this.recordId();
    const name = this.branchName().trim();
    if (!industryId || !name) {
      this.toastService.error('Branch name is required');
      return;
    }

    this.isSavingBranch.set(true);
    const editId = this.editingBranchId();
    const req$ = editId
      ? this.industryService.updateIndustryBranch({
          id: editId,
          name,
          code: this.branchCode().trim() || null,
          phone: this.branchPhone().trim() || null,
          email: this.branchEmail().trim() || null,
          street: this.branchStreet().trim() || null,
          state_id: this.branchStateId(),
          city_id: this.branchCityId(),
          is_default: this.branchIsDefault(),
        })
      : this.industryService.createIndustryBranch({
          industry_id: industryId,
          name,
          code: this.branchCode().trim() || null,
          phone: this.branchPhone().trim() || null,
          email: this.branchEmail().trim() || null,
          street: this.branchStreet().trim() || null,
          state_id: this.branchStateId(),
          city_id: this.branchCityId(),
          is_default: this.branchIsDefault(),
        });

    req$.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.isSavingBranch.set(false);
        if (!res.status) {
          this.toastService.error(res.message || 'Failed to save branch');
          return;
        }
        this.toastService.success(res.message || 'Branch saved successfully');
        this.isBranchFormOpen.set(false);
        this.loadBranches(industryId);
      },
      error: (err: Error) => {
        this.isSavingBranch.set(false);
        this.toastService.error(err.message || 'Failed to save branch');
      },
    });
  }

  deleteBranch(branch: any): void {
    const industryId = this.recordId();
    if (!industryId || branch.is_default) return;
    this.industryService.deleteIndustryBranch(branch.id).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        if (!res.status) {
          this.toastService.error(res.message || 'Failed to delete branch');
          return;
        }
        this.toastService.success(res.message || 'Branch deleted successfully');
        this.loadBranches(industryId);
      },
      error: (err: Error) => {
        this.toastService.error(err.message || 'Failed to delete branch');
      },
    });
  }
}

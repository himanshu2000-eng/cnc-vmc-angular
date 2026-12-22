import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { AuthService } from '../../../../core/services/auth.service';
import { ToastService } from '../../../../core/services/toast.service';
import { ConfirmModalComponent } from '../../../../shared/components/confirm-modal/confirm-modal.component';
import { TopbarService } from '../../../../layout/components/topbar/topbar.service';
import { AddIndustryModalComponent } from './add-industry-modal/add-industry-modal.component';
import { AddEditUserComponent } from '../users-page/add-edit-user/add-edit-user.component';
import { MobileUserFormData, MobileUserIndustryRelation, StationUserListItem, UpdateUserRequest } from '../users-page/users-page.model';
import { UsersService } from '../users-page/users-page.service';
import { EntityLinkOrigin, readEntityLinkOrigin } from '../../../../shared/utils/entity-route.util';

@Component({
  selector: 'app-user-detail',
  standalone: false,
  templateUrl: './user-detail.component.html',
  styleUrl: './user-detail.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly usersService = inject(UsersService);
  private readonly authService = inject(AuthService);
  private readonly modalService = inject(NgbModal);
  private readonly toastService = inject(ToastService);
  private readonly topbarService = inject(TopbarService);
  private readonly destroyRef = inject(DestroyRef);

  readonly user = signal<MobileUserFormData | null>(null);
  readonly isLoading = signal(false);
  readonly relations = signal<MobileUserIndustryRelation[]>([]);
  readonly isRelationsLoading = signal(false);
  readonly deletingRelationId = signal<number | null>(null);
  readonly isStatusUpdating = signal(false);

  readonly currentUserId = signal<number | null>(null);
  readonly userIds = signal<number[]>([]);
  origin: EntityLinkOrigin | null = null;

  readonly linkOrigin = computed<EntityLinkOrigin>(() => {
    const item = this.user();
    const id = item?.id ?? this.currentUserId();
    return {
      label: 'Users',
      commands: ['/users'],
      iconSrc: 'assets/users/users.png',
      recordLabel: item?.name || (id ? `User #${id}` : null),
      recordCommands: id ? ['/users', 'details', id] : ['/users'],
    };
  });

  ngOnInit(): void {
    this.origin = readEntityLinkOrigin(this.router);
    const stateIds = history.state?.userIds;
    if (Array.isArray(stateIds) && stateIds.length > 0) {
      this.userIds.set(stateIds);
    }

    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const userId = Number(params.get('id'));
      if (!Number.isFinite(userId) || userId <= 0) {
        this.toastService.error('User ID not found');
        return;
      }

      this.currentUserId.set(userId);
      this.loadUser(userId);
      this.loadRelations(userId);
    });
  }

  canNavigatePrevious(): boolean {
    const ids = this.userIds();
    const currentId = this.currentUserId();
    if (!currentId || ids.length === 0) return false;
    return ids.indexOf(currentId) > 0;
  }

  canNavigateNext(): boolean {
    const ids = this.userIds();
    const currentId = this.currentUserId();
    if (!currentId || ids.length === 0) return false;
    const index = ids.indexOf(currentId);
    return index >= 0 && index < ids.length - 1;
  }

  onPreviousUser(): void {
    const ids = this.userIds();
    const currentId = this.currentUserId();
    const index = ids.indexOf(currentId ?? 0);
    if (index > 0) {
      const prevId = ids[index - 1];
      void this.router.navigate(['/users', 'details', prevId], {
        state: { userIds: ids, origin: this.origin },
      });
    }
  }

  onNextUser(): void {
    const ids = this.userIds();
    const currentId = this.currentUserId();
    const index = ids.indexOf(currentId ?? 0);
    if (index >= 0 && index < ids.length - 1) {
      const nextId = ids[index + 1];
      void this.router.navigate(['/users', 'details', nextId], {
        state: { userIds: ids, origin: this.origin },
      });
    }
  }

  backToUsers(): void {
    if (this.origin) {
      void this.router.navigate(this.origin.commands);
      return;
    }
    void this.router.navigate(['/users']);
  }

  backToOriginRecord(): void {
    const origin = this.origin;
    if (!origin?.recordCommands) return;
    void this.router.navigate(origin.recordCommands, { state: origin.recordState });
  }

  openEditUser(): void {
    const user = this.user();
    if (!user) return;

    const modalRef = this.modalService.open(AddEditUserComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.user = {
      id: String(user.id),
      name: user.name || '',
      email: user.email || '',
      mobile_number: user.mobile_number || '',
      role: user.user_role_name || undefined,
      user_role_id: user.user_role_id ?? undefined,
      street: user.street || '',
      city_id: user.city_id,
      city_name: user.city_name,
      state_id: user.state_id ?? undefined,
      is_active: user.is_active,
      image_url: user.image_url,
    } as StationUserListItem;

    modalRef.result.then((saved) => saved && this.loadUser(user.id)).catch(() => { });
  }

  toggleUserStatus(): void {
    const currentUser = this.user();
    if (!currentUser || this.isStatusUpdating()) return;

    const nextStatus = !currentUser.is_active;
    const payload: UpdateUserRequest = {
      id: currentUser.id,
      is_active: nextStatus,
    };

    this.isStatusUpdating.set(true);
    this.usersService.updateUser(payload).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isStatusUpdating.set(false);
        if (response.status === false) {
          this.toastService.error(response.message?.trim() || 'Failed to update user status');
          return;
        }

        this.user.update((user) =>
          user?.id === currentUser.id ? { ...user, is_active: nextStatus } : user,
        );
        this.toastService.success(
          response.message?.trim() || `User ${nextStatus ? 'activated' : 'deactivated'} successfully`,
        );
      },
      error: (error: Error) => {
        this.isStatusUpdating.set(false);
        this.toastService.error(error.message?.trim() || 'Failed to update user status');
      },
    });
  }

  openAddIndustryModal(): void {
    const user = this.user();
    const userRoleId = Number(user?.user_role_id);

    if (!user || !Number.isFinite(userRoleId) || userRoleId <= 0) {
      this.toastService.error('User role is unavailable for this user');
      return;
    }

    const modalRef = this.modalService.open(AddIndustryModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.mobileUserId = user.id;
    modalRef.componentInstance.userRoleId = userRoleId;
    modalRef.componentInstance.assignedIndustryIds = this.relations().map(
      (relation) => relation.industry_id,
    );
    modalRef.result.then((saved) => saved && this.loadRelations(user.id)).catch(() => { });
  }

  deleteIndustryRelation(relation: MobileUserIndustryRelation): void {
    const relationId = Number(relation.id);
    if (!Number.isFinite(relationId) || relationId <= 0 || this.deletingRelationId()) return;

    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.title = 'Remove Industry?';
    modalRef.componentInstance.message = 'This will remove the industry access assigned to this user.';
    modalRef.componentInstance.confirmLabel = 'Remove';
    modalRef.componentInstance.variant = 'destructive';

    modalRef.result.then((confirmed) => confirmed && this.confirmDeleteIndustryRelation(relationId)).catch(() => { });
  }

  isDeletingRelation(relationId: number): boolean {
    return this.deletingRelationId() === relationId;
  }

  private loadUser(userId: number): void {
    this.isLoading.set(true);
    this.usersService.getMobileUserForm(userId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isLoading.set(false);
        if (response.status === false || !response.data) {
          this.toastService.error(response.message?.trim() || 'Failed to load user details');
          return;
        }

        this.user.set(response.data);
      },
      error: (error: Error) => {
        this.isLoading.set(false);
        this.toastService.error(error.message?.trim() || 'Failed to load user details');
      },
    });
  }

  private loadRelations(mobileUserId: number): void {
    this.isRelationsLoading.set(true);
    this.usersService.getMobileUserIndustryRelations({
      limit: 80,
      mobile_user_id: mobileUserId,
      page: 1,
      user_id: this.getRequestingUserId(mobileUserId),
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isRelationsLoading.set(false);
        if (response.status === false) {
          this.relations.set([]);
          this.toastService.error(response.message?.trim() || 'Failed to load industries');
          return;
        }
        this.relations.set(response.data ?? []);
      },
      error: (error: Error) => {
        this.isRelationsLoading.set(false);
        this.relations.set([]);
        this.toastService.error(error.message?.trim() || 'Failed to load industries');
      },
    });
  }

  private confirmDeleteIndustryRelation(relationId: number): void {
    this.deletingRelationId.set(relationId);
    this.usersService.deleteMobileUserIndustryRelation(relationId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.deletingRelationId.set(null);
        if (response.status === false) {
          this.toastService.error(response.message?.trim() || 'Failed to remove industry');
          return;
        }

        this.toastService.success(response.message?.trim() || 'Industry removed successfully');
        this.topbarService.requestIndustryListRefresh();
        const mobileUserId = this.user()?.id;
        if (mobileUserId) this.loadRelations(mobileUserId);
      },
      error: (error: Error) => {
        this.deletingRelationId.set(null);
        this.toastService.error(error.message?.trim() || 'Failed to remove industry');
      },
    });
  }

  private getRequestingUserId(fallbackUserId: number): number {
    const currentUserId = Number(this.authService.currentUser()?.id);
    return Number.isFinite(currentUserId) && currentUserId > 0 ? currentUserId : fallbackUserId;
  }
}

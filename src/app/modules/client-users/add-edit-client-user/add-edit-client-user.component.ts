import { ChangeDetectionStrategy, Component, DestroyRef, Input, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, Validators } from '@angular/forms';
import { NgbActiveModal, NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { Observable, switchMap, throwError } from 'rxjs';
import { take } from 'rxjs/operators';
import { ToastService } from '../../../core/services/toast.service';
import { AuthService } from '../../../core/services/auth.service';
import { ChatService } from '../../../core/services/chat.service';
import { CloakroomInviteRole, CloakroomInviteService } from '../../../core/services/cloakroom-invite.service';
import { extractApiErrorMessage, isApiSuccess } from '../../../core/utils/api-error.util';
import { confirmMemberChatAction } from '../../../shared/utils/chat-confirmation.util';
import { CityApiItem, IdName, StateApiItem } from '../../../core/models/common.model';
import {
  ClientUserFormData,
  ClientUserListItem,
  CreateClientUserRequest,
  CreateClientUserResponse,
  GetClientUserFormResponse,
  UpdateClientUserRequest,
  UpdateClientUserResponse,
} from '../client-users.model';
import { ClientUsersService } from '../client-users.service';
import { CommonHelperService } from '../../../shared/services/common-helper.service';
import { LogoDocument } from '../../../shared/components/logo-upload/logo-upload.model';
import { UsersService } from '../../users/pages/users-page/users-page.service';

@Component({
  selector: 'app-add-edit-client-user',
  standalone: false,
  templateUrl: './add-edit-client-user.component.html',
  styleUrl: './add-edit-client-user.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddEditClientUserComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly formBuilder = inject(FormBuilder);
  private readonly clientUsersService = inject(ClientUsersService);
  private readonly usersService = inject(UsersService);
  private readonly toastService = inject(ToastService);
  private readonly authService = inject(AuthService);
  private readonly chatService = inject(ChatService);
  private readonly cloakroomInviteService = inject(CloakroomInviteService);
  private readonly modalService = inject(NgbModal);
  private readonly destroyRef = inject(DestroyRef);
  private readonly commonHelper = inject(CommonHelperService);

  readonly canManageUsers = this.authService.canManageUsers;
  readonly canInviteToChat = this.authService.canInviteToChat;
  readonly isStationEnabled = this.chatService.isStationEnabled;

  @Input() user: ClientUserListItem | null = null;

  originalData: any = {};
  readonly isSubmitting = signal(false);
  readonly inviteToCloakroom = signal(false);
  readonly cloakroomRole = signal<CloakroomInviteRole>('member');
  readonly isInvitingCloakroom = signal(false);
  readonly isRemovingCloakroom = signal(false);
  readonly isTogglingChatActive = signal(false);
  readonly isCloakroomInvited = signal(false);
  readonly isChatActive = signal(true);

  readonly formData = signal<ClientUserFormData | null>(null);

  readonly userRoles = signal<IdName[]>([]);
  readonly isRolesLoading = signal(false);
  readonly rolesLoadFailed = signal(false);
  readonly rolesLoaded = signal(false);
  private rolesRequestInFlight = false;

  readonly states = signal<StateApiItem[]>([]);
  readonly isStatesLoading = signal(false);
  readonly statesLoadFailed = signal(false);
  readonly statesLoaded = signal(false);
  private statesRequestInFlight = false;

  readonly cities = signal<CityApiItem[]>([]);
  readonly isCitiesLoading = signal(false);
  readonly citiesLoadFailed = signal(false);
  readonly citiesLoaded = signal(false);
  private citiesRequestInFlight = false;
  private loadedStateIdForCities: number | null = null;

  private readonly formRevision = signal(0);

  readonly form = this.formBuilder.group({
    document: [null as LogoDocument | null],
    name: ['', [Validators.required]],
    email: ['', [Validators.required, Validators.email]],
    mobile_number: [''],
    user_role_id: [null as number | null, [Validators.required, Validators.min(1)]],
    state_id: [null as number | null],
    city_id: [null as number | null],
    street: [''],
    is_active: [true],
  });

  readonly isActive = computed(() => {
    this.formRevision();
    return this.form.controls.is_active.value !== false;
  });

  readonly selectedRole = computed(() => {
    this.formRevision();
    const roleId = this.commonHelper.toPositiveNumber(this.form.controls.user_role_id.value);
    if (!roleId) return '';
    const match = this.userRoles().find((r) => this.commonHelper.toNumber(r.id) === roleId);
    if (match) return match.name;
    const fd = this.formData();
    return fd?.user_role_name || fd?.role || this.user?.user_role_name || this.user?.role || '';
  });

  readonly selectedStateLabel = computed(() => {
    this.formRevision();
    const id = this.commonHelper.toPositiveNumber(this.form.controls.state_id.value);
    if (!id) return '';
    const match = this.states().find((s) => this.commonHelper.toNumber(s.id) === id);
    if (match) return match.name;
    const fd = this.formData();
    return (fd as any)?.state_name || (fd as any)?.state || '';
  });

  readonly selectedCityLabel = computed(() => {
    this.formRevision();
    const id = this.commonHelper.toPositiveNumber(this.form.controls.city_id.value);
    if (!id) {
      const fd = this.formData();
      return (
        fd?.city_name ||
        (typeof fd?.city === 'string' ? fd.city : '') ||
        this.user?.city_name ||
        (typeof this.user?.city === 'string' ? this.user.city : '') ||
        ''
      );
    }
    const match = this.cities().find((c) => this.commonHelper.toNumber(c.id) === id);
    if (match) return match.name;
    const fd = this.formData();
    return (
      fd?.city_name ||
      (typeof fd?.city === 'string' ? fd.city : '') ||
      this.user?.city_name ||
      (typeof this.user?.city === 'string' ? this.user.city : '') ||
      ''
    );
  });

  get isUpdateMode(): boolean {
    return !!this.user;
  }

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.formRevision.update((r) => r + 1);
    });
  }

  ngOnInit(): void {
    this.loadUserRoles();
    this.loadStates();

    if (this.user) {
      this.isCloakroomInvited.set(Boolean(this.user.is_cloakroom_invited));
      if (this.user.is_cloakroom_invited && this.user.email && this.isStationEnabled()) {
        const userEmail = this.user.email;
        this.cloakroomInviteService
          .syncMemberStatuses([userEmail])
          .pipe(take(1), takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: (syncRes) => {
              const emailKey = userEmail.trim().toLowerCase();
              const st = emailKey ? syncRes?.data?.statuses?.[emailKey] : undefined;
              if (st && !st.is_invited_or_connected) {
                this.isCloakroomInvited.set(false);
                if (this.user) {
                  this.user.is_cloakroom_invited = false;
                }
              } else if (st) {
                this.isChatActive.set(st.is_chat_active !== false && !st.is_deactivated);
              }
            },
            error: () => { },
          });
      }
      this.originalData = JSON.parse(JSON.stringify(this.user));
      this.form.controls.document.clearValidators();
      this.form.controls.document.updateValueAndValidity({ emitEvent: false });
      this.populateForm(this.user);
      const recordId = this.commonHelper.toPositiveNumber(this.user.id);
      if (recordId !== null) {
        this.loadUserFormData(recordId);
      }
    } else {
      this.form.controls.document.setValidators([Validators.required]);
      this.form.controls.document.updateValueAndValidity({ emitEvent: false });
    }

    this.cloakroomInviteService.memberRemoved$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(({ email }) => {
        const currentEmail = this.user?.email?.trim().toLowerCase();
        if (currentEmail && currentEmail === email && this.isCloakroomInvited()) {
          this.isCloakroomInvited.set(false);
          if (this.user) {
            this.user.is_cloakroom_invited = false;
          }
        }
      });

    this.cloakroomInviteService.memberStatusChanged$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(({ email, isActive }) => {
        const currentEmail = this.user?.email?.trim().toLowerCase();
        if (currentEmail && currentEmail === email) {
          this.isChatActive.set(isActive);
        }
      });

    this.form.controls.state_id.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((stateId) => {
      const normalized = Number(stateId) || null;
      if (this.loadedStateIdForCities !== normalized) {
        this.form.controls.city_id.setValue(null);
        this.form.controls.city_id.markAsDirty();
        this.cities.set([]);
        this.citiesLoaded.set(false);
        if (normalized) {
          this.loadCities(normalized);
        }
      }
    });
  }

  onMobileInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const digits = input.value.replace(/\D+/g, '').slice(0, 10);
    this.form.controls.mobile_number.setValue(digits, { emitEvent: false });
  }

  toggleRoleMenu(): void {
    if (!this.rolesLoaded() && !this.isRolesLoading()) {
      this.loadUserRoles();
    }
  }

  retryLoadUserRoles(): void {
    this.loadUserRoles();
  }

  toggleStateMenu(): void {
    if (!this.statesLoaded() && !this.isStatesLoading()) {
      this.loadStates();
    }
  }

  retryLoadStates(): void {
    this.loadStates();
  }

  toggleCityMenu(): void {
    const stateId = this.commonHelper.toPositiveNumber(this.form.controls.state_id.value);
    if (!this.citiesLoaded() || this.loadedStateIdForCities !== stateId) {
      this.loadCities(stateId);
    }
  }

  retryLoadCities(): void {
    const stateId = this.commonHelper.toPositiveNumber(this.form.controls.state_id.value);
    this.loadCities(stateId);
  }

  toggleActiveStatus(): void {
    this.form.controls.is_active.setValue(!this.form.controls.is_active.value);
    this.form.controls.is_active.markAsDirty();
    this.formRevision.update((r) => r + 1);
  }

  close(): void {
    if (this.isSubmitting()) return;
    this.activeModal.dismiss();
  }

  submit(event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();

    if (this.isSubmitting() || this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const formValue = this.form.getRawValue();
    const name = formValue.name?.trim() || '';
    const email = formValue.email?.trim() || '';

    if (!name || !email) {
      return;
    }

    if (this.isUpdateMode && this.user) {
      const recordId = this.commonHelper.toPositiveNumber(this.user.id);
      if (recordId === null) {
        this.toastService.error('User ID not found');
        return;
      }

      const document = formValue.document ?? null;
      const updatePayload = this.createUpdatePayload(recordId);

      const modifiedFieldKeys = Object.keys(updatePayload).filter((k) => k !== 'id');
      if (modifiedFieldKeys.length === 0 && !document) {
        this.toastService.info('No changes detected');
        this.activeModal.close(false);
        return;
      }

      const updateRequest = document
        ? this.usersService.clientUpdateMobileUserProfile(
            {
              base64_data: document.base64_data,
              content_type: document.content_type,
              filename: document.filename,
              id: recordId,
            },
            recordId,
          ).pipe(
            switchMap((imageResponse) => {
              if (!isApiSuccess(imageResponse)) {
                return throwError(() => new Error(imageResponse.message?.trim() || 'Failed to update profile image'));
              }
              return modifiedFieldKeys.length > 0
                ? this.clientUsersService.updateClientUser(updatePayload)
                : new Observable<UpdateClientUserResponse>((subscriber) => {
                    subscriber.next({ status: true, message: 'User updated successfully' });
                    subscriber.complete();
                  });
            }),
          )
        : this.clientUsersService.updateClientUser(updatePayload);

      this.saveUser(updateRequest, 'update');
      return;
    }

    this.saveUser(this.clientUsersService.createClientUser(this.createPayload(name, email)), 'create');
  }

  private saveUser(
    request: Observable<CreateClientUserResponse | UpdateClientUserResponse>,
    action: 'create' | 'update',
  ): void {
    this.isSubmitting.set(true);
    request.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isSubmitting.set(false);

        if (!isApiSuccess(response)) {
          this.toastService.error(response.message?.trim() || `Failed to ${action} user`);
          return;
        }

        this.toastService.success(
          response.message?.trim() || `User ${action === 'create' ? 'created' : 'updated'} successfully`,
        );

        const email = this.form.controls.email.value?.trim() || '';
        if (action === 'create' && this.canInviteToChat() && this.isStationEnabled() && this.inviteToCloakroom() && email) {
          this.cloakroomInviteService
            .sendWorkspaceInvite({ email, entity_type: 'user', role: this.cloakroomRole() })
            .pipe(take(1), takeUntilDestroyed(this.destroyRef))
            .subscribe({
              next: (invRes) => {
                if (isApiSuccess(invRes)) {
                  this.toastService.success(invRes.message?.trim() || 'Chat invite sent');
                } else {
                  this.toastService.warning(invRes.message?.trim() || 'User created, but Chat invite failed');
                }
                this.activeModal.close(true);
              },
              error: (err: unknown) => {
                this.toastService.warning(
                  extractApiErrorMessage(err, 'User created, but Chat invite failed'),
                );
                this.activeModal.close(true);
              },
            });
          return;
        }

        this.activeModal.close(true);
      },
      error: (error: unknown) => {
        this.isSubmitting.set(false);
        this.toastService.error(extractApiErrorMessage(error, `Failed to ${action} user`));
      },
    });
  }

  async toggleCloakroomInvite(): Promise<void> {
    if (this.inviteToCloakroom()) {
      this.inviteToCloakroom.set(false);
      return;
    }

    const displayName =
      this.form.controls.name.value?.trim() ||
      this.form.controls.email.value?.trim() ||
      'this user';
    const confirmed = await confirmMemberChatAction(this.modalService, {
      action: 'invite',
      entityType: 'user',
      displayName,
    });
    if (!confirmed) return;
    this.inviteToCloakroom.set(true);
  }

  onCloakroomRoleChange(event: Event): void {
    const val = (event.target as HTMLSelectElement)?.value;
    if (val === 'member' || val === 'manager' || val === 'owner') {
      this.cloakroomRole.set(val);
    }
  }

  async sendCloakroomInviteFromEdit(): Promise<void> {
    const email = this.user?.email?.trim() || '';
    const recordId = this.commonHelper.toPositiveNumber(this.user?.id) ?? undefined;
    if (!email || this.isInvitingCloakroom()) return;

    const confirmed = await confirmMemberChatAction(this.modalService, {
      action: 'invite',
      entityType: 'user',
      displayName: this.user?.name || email,
    });
    if (!confirmed) return;

    this.isInvitingCloakroom.set(true);
    this.cloakroomInviteService
      .sendWorkspaceInvite({
        mobile_user_id: recordId,
        email,
        entity_type: 'user',
        role: this.cloakroomRole(),
      })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isInvitingCloakroom.set(false);
          if (isApiSuccess(res)) {
            this.isCloakroomInvited.set(true);
            this.isChatActive.set(true);
            if (this.user) {
              this.user.is_cloakroom_invited = true;
            }
            this.toastService.success(res.message?.trim() || 'Chat invite sent');
          } else {
            this.toastService.error(res.message?.trim() || 'Failed to send Chat invite');
          }
        },
        error: (err: unknown) => {
          this.isInvitingCloakroom.set(false);
          this.toastService.error(extractApiErrorMessage(err, 'Failed to send Chat invite'));
        },
      });
  }

  async removeCloakroomFromEdit(): Promise<void> {
    const email = this.user?.email?.trim() || '';
    const recordId = this.commonHelper.toPositiveNumber(this.user?.id) ?? undefined;
    if (!email || this.isRemovingCloakroom()) return;

    const confirmed = await confirmMemberChatAction(this.modalService, {
      action: 'remove',
      entityType: 'user',
      displayName: this.user?.name || email,
    });
    if (!confirmed) return;

    this.isRemovingCloakroom.set(true);
    this.cloakroomInviteService
      .removeWorkspaceMember({
        mobile_user_id: recordId,
        email,
        entity_type: 'user',
      })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isRemovingCloakroom.set(false);
          if (isApiSuccess(res)) {
            this.isCloakroomInvited.set(false);
            if (this.user) {
              this.user.is_cloakroom_invited = false;
            }
            this.toastService.success(res.message?.trim() || 'Removed from Chat workspace');
          } else {
            this.toastService.error(res.message?.trim() || 'Failed to remove from Chat');
          }
        },
        error: (err: unknown) => {
          this.isRemovingCloakroom.set(false);
          this.toastService.error(extractApiErrorMessage(err, 'Failed to remove from Chat'));
        },
      });
  }

  async toggleChatActiveFromEdit(): Promise<void> {
    const email = this.user?.email?.trim() || '';
    const recordId = this.commonHelper.toPositiveNumber(this.user?.id) ?? undefined;
    if (!email || this.isTogglingChatActive()) return;

    const nextActive = !this.isChatActive();
    const confirmed = await confirmMemberChatAction(this.modalService, {
      action: nextActive ? 'activate' : 'deactivate',
      entityType: 'user',
      displayName: this.user?.name || email,
    });
    if (!confirmed) return;

    this.isTogglingChatActive.set(true);
    this.cloakroomInviteService
      .toggleMemberActive({
        mobile_user_id: recordId,
        email,
        entity_type: 'user',
        is_active: nextActive,
      })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isTogglingChatActive.set(false);
          if (isApiSuccess(res)) {
            this.isChatActive.set(nextActive);
            this.toastService.success(
              res.message?.trim() || (nextActive ? 'User chat access activated' : 'User chat access deactivated'),
            );
          } else {
            this.toastService.error(res.message?.trim() || 'Failed to update chat status');
          }
        },
        error: (err: unknown) => {
          this.isTogglingChatActive.set(false);
          this.toastService.error(extractApiErrorMessage(err, 'Failed to update chat status'));
        },
      });
  }

  private createPayload(name: string, email: string): CreateClientUserRequest {
    const formValue = this.form.getRawValue();
    return {
      document: formValue.document ?? null,
      name,
      email,
      mobile_number: this.commonHelper.toNullableText(formValue.mobile_number) ?? '',
      user_role_id: this.commonHelper.toPositiveNumber(formValue.user_role_id) || null,
      street: this.commonHelper.toNullableText(formValue.street) ?? '',
      city_id: this.commonHelper.toPositiveNumber(formValue.city_id) || null,
      state_id: this.commonHelper.toPositiveNumber(formValue.state_id) || null,
      is_active: formValue.is_active !== false,
      is_dealer: false,
      is_fuel_customer: false,
      is_fuel_vendor: false,
      is_super_user: false,
    };
  }

  private createUpdatePayload(recordId: number): UpdateClientUserRequest {
    const formValue = this.form.getRawValue();
    const baseline = this.formData() ?? this.user;
    const payload: UpdateClientUserRequest = { id: recordId };

    const name = formValue.name?.trim() || '';
    if (name !== (baseline?.name ?? '').trim()) {
      payload.name = name;
    }

    const newMobile = this.commonHelper.toNullableText(formValue.mobile_number) ?? '';
    const initialMobile = this.commonHelper.toNullableText(baseline?.mobile_number ?? (baseline as any)?.mobile) ?? '';
    if (newMobile !== initialMobile) {
      payload.mobile_number = newMobile;
    }

    const newRoleId = this.commonHelper.toPositiveNumber(formValue.user_role_id) || 0;
    const initialRoleId = this.commonHelper.toPositiveNumber(baseline?.user_role_id ?? (baseline as any)?.role_id) || 0;
    if (newRoleId !== initialRoleId) {
      payload.user_role_id = newRoleId;
    }

    const newStreet = this.commonHelper.toNullableText(formValue.street) ?? '';
    const initialStreet = this.commonHelper.toNullableText(baseline?.street) ?? '';
    if (newStreet !== initialStreet) {
      payload.street = newStreet;
    }

    const newStateId = this.commonHelper.toPositiveNumber(formValue.state_id) || 0;
    const initialStateId = this.commonHelper.toPositiveNumber(baseline?.state_id) || 0;
    if (newStateId !== initialStateId) {
      payload.state_id = newStateId;
    }

    const newCityId = this.commonHelper.toPositiveNumber(formValue.city_id) || 0;
    const initialCityId = this.commonHelper.toPositiveNumber(
      baseline?.city_id ?? (typeof (baseline as any)?.city === 'number' ? (baseline as any).city : null),
    ) || 0;
    if (newCityId !== initialCityId) {
      payload.city_id = newCityId;
    }

    const newActive = formValue.is_active !== false;
    const initialActive = baseline?.is_active !== false;
    if (newActive !== initialActive) {
      payload.is_active = newActive;
    }

    return payload;
  }

  private loadUserFormData(recordId: number): void {
    this.clientUsersService.getClientUserForm(recordId).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response: GetClientUserFormResponse) => {
        if (response.status === false) {
          return;
        }

        const rawData = response.data || (response as any);
        if (rawData) {
          this.originalData = JSON.parse(JSON.stringify(rawData));
          this.formData.set(rawData);
          this.populateForm(rawData);
          if (rawData.image_url && this.user) {
            this.user = { ...this.user, image_url: rawData.image_url };
          }
        }
      },
      error: () => { },
    });
  }

  private populateForm(data: any): void {
    if (!data) return;

    const name = data.name ?? '';
    const email = data.email ?? '';
    const mobileNumber = data.mobile_number ?? data.mobile ?? '';
    const roleId = this.commonHelper.toPositiveNumber(data.user_role_id ?? data.role_id);
    const stateId = this.commonHelper.toPositiveNumber(data.state_id);
    const cityId = this.commonHelper.toPositiveNumber(data.city_id ?? (typeof data.city === 'number' ? data.city : null));
    const street = data.street ?? '';
    const isActive = data.is_active !== undefined ? data.is_active !== false : true;

    this.loadedStateIdForCities = stateId;

    this.form.patchValue({
      document: null,
      name,
      email,
      mobile_number: mobileNumber,
      user_role_id: roleId,
      state_id: stateId,
      city_id: cityId,
      street,
      is_active: isActive,
    });

    if (stateId) {
      this.loadCities(stateId);
    }
    this.formRevision.update((r) => r + 1);
  }

  private loadUserRoles(): void {
    if (this.rolesRequestInFlight) return;
    this.rolesRequestInFlight = true;
    this.isRolesLoading.set(true);
    this.rolesLoadFailed.set(false);

    this.clientUsersService.getClientUserRoleDropdown().pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.rolesRequestInFlight = false;
        this.isRolesLoading.set(false);
        if (response.status === false) {
          this.rolesLoadFailed.set(true);
          return;
        }

        const rows = Array.isArray(response.data) ? response.data : [];
        this.userRoles.set(
          rows.filter((role) => this.commonHelper.toNumber(role.id) > 0 && Boolean(role.name?.trim())),
        );
        this.rolesLoaded.set(true);

        if (!this.form.controls.user_role_id.value) {
          const roleName =
            this.formData()?.user_role_name ||
            this.formData()?.role ||
            this.user?.user_role_name ||
            this.user?.role;
          if (roleName) {
            const matchedRole = rows.find(
              (r) => r.name?.trim().toLowerCase() === String(roleName).trim().toLowerCase(),
            );
            if (matchedRole) {
              this.form.controls.user_role_id.setValue(this.commonHelper.toNumber(matchedRole.id));
            }
          }
        }

        this.formRevision.update((r) => r + 1);
      },
      error: () => {
        this.rolesRequestInFlight = false;
        this.isRolesLoading.set(false);
        this.rolesLoadFailed.set(true);
      },
    });
  }

  private loadStates(): void {
    if (this.statesRequestInFlight) return;
    this.statesRequestInFlight = true;
    this.isStatesLoading.set(true);
    this.statesLoadFailed.set(false);

    this.clientUsersService.getAllStates().pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.statesRequestInFlight = false;
        this.isStatesLoading.set(false);
        if (response.status === false) {
          this.statesLoadFailed.set(true);
          return;
        }

        const rows = Array.isArray(response.data) ? response.data : [];
        this.states.set(
          rows.filter((state) => this.commonHelper.toNumber(state.id) > 0 && Boolean(state.name?.trim())),
        );
        this.statesLoaded.set(true);

        if (!this.form.controls.state_id.value) {
          const stateName = (this.formData() as any)?.state_name || (this.formData() as any)?.state;
          if (stateName) {
            const matchedState = rows.find(
              (s) => s.name?.trim().toLowerCase() === String(stateName).trim().toLowerCase(),
            );
            if (matchedState) {
              this.form.controls.state_id.setValue(this.commonHelper.toNumber(matchedState.id));
              this.loadCities(this.commonHelper.toNumber(matchedState.id));
            }
          }
        }

        this.formRevision.update((r) => r + 1);
      },
      error: () => {
        this.statesRequestInFlight = false;
        this.isStatesLoading.set(false);
        this.statesLoadFailed.set(true);
      },
    });
  }

  private loadCities(stateId?: number | null): void {
    if (this.citiesRequestInFlight) return;
    const normalizedStateId = stateId && stateId > 0 ? stateId : null;
    this.citiesRequestInFlight = true;
    this.isCitiesLoading.set(true);
    this.citiesLoadFailed.set(false);
    this.loadedStateIdForCities = normalizedStateId;

    this.clientUsersService.getCityDropdown(normalizedStateId).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.citiesRequestInFlight = false;
        this.isCitiesLoading.set(false);
        if (response.status === false) {
          this.citiesLoadFailed.set(true);
          return;
        }

        const rows = Array.isArray(response.data) ? response.data : [];
        this.cities.set(rows.filter((city) => Boolean(city.name?.trim())));
        this.citiesLoaded.set(true);
        this.loadedStateIdForCities = normalizedStateId;

        if (!this.form.controls.city_id.value) {
          const cityName =
            this.formData()?.city_name ||
            (typeof this.formData()?.city === 'string' ? this.formData().city : null) ||
            this.user?.city_name ||
            (typeof this.user?.city === 'string' ? this.user.city : null);
          if (cityName) {
            const matchedCity = rows.find(
              (c) => c.name?.trim().toLowerCase() === String(cityName).trim().toLowerCase(),
            );
            if (matchedCity) {
              this.form.controls.city_id.setValue(this.commonHelper.toNumber(matchedCity.id));
            }
          }
        }

        this.formRevision.update((r) => r + 1);
      },
      error: () => {
        this.citiesRequestInFlight = false;
        this.isCitiesLoading.set(false);
        this.citiesLoadFailed.set(true);
      },
    });
  }
}

import { ChangeDetectionStrategy, Component, DestroyRef, Input, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, Validators } from '@angular/forms';
import { NgbActiveModal, NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { Observable, switchMap, throwError } from 'rxjs';
import { take } from 'rxjs/operators';
import { AuthService } from '../../../core/services/auth.service';
import { ChatService } from '../../../core/services/chat.service';
import { ToastService } from '../../../core/services/toast.service';
import { CloakroomInviteService } from '../../../core/services/cloakroom-invite.service';
import { extractApiErrorMessage, isApiSuccess } from '../../../core/utils/api-error.util';
import { CityApiItem, StateApiItem } from '../../../core/models/common.model';
import {
  ClientCustomerVendorFormData,
  ClientVendorListItem,
  CreateClientCustomerVendorRequest,
  CreateClientCustomerVendorResponse,
  GetClientCustomerVendorFormResponse,
  UpdateClientCustomerVendorRequest,
  UpdateClientCustomerVendorResponse,
  ClientAccountDropdownItem,
} from '../client-vendor.model';
import { CommonDropdownOption } from '../../../shared/components/common-dropdown/common-dropdown.component';
import { ClientVendorService } from '../client-vendor.service';
import { CommonHelperService } from '../../../shared/services/common-helper.service';
import { confirmMemberChatAction } from '../../../shared/utils/chat-confirmation.util';
import { LogoDocument } from '../../../shared/components/logo-upload/logo-upload.model';
import { UsersService } from '../../users/pages/users-page/users-page.service';

@Component({
  selector: 'app-add-edit-client-vendor',
  standalone: false,
  templateUrl: './add-edit-client-vendor.component.html',
  styleUrl: './add-edit-client-vendor.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddEditClientVendorComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly modalService = inject(NgbModal);
  private readonly formBuilder = inject(FormBuilder);
  private readonly clientVendorService = inject(ClientVendorService);
  private readonly usersService = inject(UsersService);
  private readonly toastService = inject(ToastService);
  private readonly authService = inject(AuthService);
  private readonly chatService = inject(ChatService);
  private readonly cloakroomInviteService = inject(CloakroomInviteService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly commonHelper = inject(CommonHelperService);

  readonly canInviteToChat = this.authService.canInviteToChat;
  readonly isStationEnabled = this.chatService.isStationEnabled;

  @Input() vendor: ClientVendorListItem | null = null;

  originalData: any = {};
  readonly isSubmitting = signal(false);
  readonly inviteToCloakroom = signal(false);
  readonly formData = signal<ClientCustomerVendorFormData | null>(null);

  readonly states = signal<StateApiItem[]>([]);
  readonly isStatesLoading = signal(false);
  readonly statesLoadFailed = signal(false);
  readonly statesLoaded = signal(false);
  private isStatesRequestInFlight = false;

  readonly cities = signal<CityApiItem[]>([]);
  readonly isCitiesLoading = signal(false);
  readonly citiesLoadFailed = signal(false);
  readonly citiesLoaded = signal(false);
  private isCitiesRequestInFlight = false;
  private loadedStateIdForCities: number | null = null;

  readonly accounts = signal<ClientAccountDropdownItem[]>([]);
  readonly isAccountsLoading = signal(false);
  readonly accountsLoadFailed = signal(false);
  readonly accountsLoaded = signal(false);
  private isAccountsRequestInFlight = false;

  readonly receivableAccountLabel = signal<string | null>(null);
  readonly payableAccountLabel = signal<string | null>(null);

  readonly accountOptions = computed<CommonDropdownOption[]>(() =>
    this.accounts().map((acc) => ({
      id: acc.id,
      name: `${acc.code} - ${acc.name}`,
    })),
  );

  readonly form = this.formBuilder.group({
    document: [null as LogoDocument | null],
    name: ['', [Validators.required]],
    email: ['', [Validators.required, Validators.email]],
    mobile_number: [''],
    state_id: [null as number | null],
    city_id: [null as number | null],
    street: [''],
    account_receivable_id: [null as number | null],
    account_payable_id: [null as number | null],
    credit_limit: [null as number | null, [Validators.required]],
    apply_credit: [true],
  });

  readonly selectedStateId = toSignal(this.form.controls.state_id.valueChanges, {
    initialValue: this.form.controls.state_id.value,
  });

  readonly selectedCityId = toSignal(this.form.controls.city_id.valueChanges, {
    initialValue: this.form.controls.city_id.value,
  });

  readonly selectedStateLabel = computed(() => {
    const stateId = this.commonHelper.toPositiveNumber(this.selectedStateId());
    if (!stateId) return '';

    const matchedState = this.states().find((stateItem) => this.commonHelper.toNumber(stateItem.id) === stateId);
    if (matchedState) return matchedState.name;

    const vendorFormData = this.formData();
    return vendorFormData?.state_name || vendorFormData?.state || this.vendor?.state_name || this.vendor?.state || '';
  });

  readonly selectedCityLabel = computed(() => {
    const cityId = this.commonHelper.toPositiveNumber(this.selectedCityId());
    const vendorFormData = this.formData();

    if (!cityId) {
      return (
        vendorFormData?.city_name ||
        (typeof vendorFormData?.city === 'string' ? vendorFormData.city : '') ||
        this.vendor?.city_name ||
        (typeof this.vendor?.city === 'string' ? this.vendor.city : '') ||
        ''
      );
    }

    const matchedCity = this.cities().find((cityItem) => this.commonHelper.toNumber(cityItem.id) === cityId);
    if (matchedCity) return matchedCity.name;

    return (
      vendorFormData?.city_name ||
      (typeof vendorFormData?.city === 'string' ? vendorFormData.city : '') ||
      this.vendor?.city_name ||
      (typeof this.vendor?.city === 'string' ? this.vendor.city : '') ||
      ''
    );
  });

  get isUpdateMode(): boolean {
    return Boolean(this.vendor);
  }

  ngOnInit(): void {
    this.loadStates();
    this.loadAccounts();

    if (this.vendor) {
      this.originalData = JSON.parse(JSON.stringify(this.vendor));
      this.form.controls.document.clearValidators();
      this.form.controls.document.updateValueAndValidity({ emitEvent: false });
      this.populateForm(this.vendor);
      const recordId = this.commonHelper.toPositiveNumber(this.vendor.id);
      if (recordId !== null) {
        this.loadVendorFormData(recordId);
      }
    } else {
      this.form.controls.document.setValidators([Validators.required]);
      this.form.controls.document.updateValueAndValidity({ emitEvent: false });
      this.syncCreditLimitRequirement();
    }

    this.form.controls.state_id.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((stateId) => {
      const normalizedStateId = Number(stateId) || null;
      if (this.loadedStateIdForCities !== normalizedStateId) {
        this.form.controls.city_id.setValue(null);
        this.form.controls.city_id.markAsDirty();
        this.cities.set([]);
        this.citiesLoaded.set(false);
        if (normalizedStateId) {
          this.loadCities(normalizedStateId);
        }
      }
    });
  }

  onMobileInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const mobileDigits = input.value.replace(/\D+/g, '').slice(0, 10);
    this.form.controls.mobile_number.setValue(mobileDigits, { emitEvent: false });
  }

  toggleApplyCredit(event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();
    this.form.controls.apply_credit.setValue(!this.form.controls.apply_credit.value);
    this.form.controls.apply_credit.markAsDirty();
    this.syncCreditLimitRequirement();
  }

  private syncCreditLimitRequirement(): void {
    const creditLimitControl = this.form.controls.credit_limit;
    if (this.form.controls.apply_credit.value) {
      creditLimitControl.setValidators([Validators.required]);
    } else {
      creditLimitControl.clearValidators();
    }
    creditLimitControl.updateValueAndValidity({ emitEvent: false });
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

  toggleAccountMenu(): void {
    if (!this.accountsLoaded() && !this.isAccountsLoading()) {
      this.loadAccounts();
    }
  }

  retryLoadAccounts(): void {
    this.loadAccounts();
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
    const vendorName = formValue.name?.trim() || '';
    const vendorEmail = formValue.email?.trim() || '';
    if (!vendorName || !vendorEmail) return;

    if (this.isUpdateMode) {
      const recordId = this.commonHelper.toPositiveNumber(this.vendor?.id);
      if (recordId === null) {
        this.toastService.error('Vendor ID not found');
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
                ? this.clientVendorService.updateClientVendor(updatePayload)
                : new Observable<UpdateClientCustomerVendorResponse>((subscriber) => {
                    subscriber.next({ status: true, message: 'Vendor profile updated successfully' });
                    subscriber.complete();
                  });
            }),
          )
        : this.clientVendorService.updateClientVendor(updatePayload);

      this.saveVendor(updateRequest, 'update');
      return;
    }

    this.saveVendor(
      this.clientVendorService.createClientVendor(this.createPayload()),
      'create',
    );
  }

  async toggleCloakroomInvite(): Promise<void> {
    if (this.inviteToCloakroom()) {
      this.inviteToCloakroom.set(false);
      return;
    }

    const displayName =
      this.form.controls.name.value?.trim() ||
      this.form.controls.email.value?.trim() ||
      'this vendor';
    const confirmed = await confirmMemberChatAction(this.modalService, {
      action: 'invite',
      entityType: 'vendor',
      displayName,
    });
    if (!confirmed) return;
    this.inviteToCloakroom.set(true);
  }

  private saveVendor(
    request: Observable<CreateClientCustomerVendorResponse | UpdateClientCustomerVendorResponse>,
    action: 'create' | 'update',
  ): void {
    this.isSubmitting.set(true);
    request.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isSubmitting.set(false);

        if (!isApiSuccess(response)) {
          this.toastService.error(response.message?.trim() || `Failed to ${action} vendor`);
          return;
        }

        this.toastService.success(
          response.message?.trim() || `Vendor ${action === 'create' ? 'created' : 'updated'} successfully`,
        );

        const email = this.form.controls.email.value?.trim() || '';
        if (action === 'create' && this.canInviteToChat() && this.isStationEnabled() && this.inviteToCloakroom() && email) {
          this.cloakroomInviteService
            .sendWorkspaceInvite({ email, entity_type: 'vendor', role: 'anonymous_member' })
            .pipe(take(1), takeUntilDestroyed(this.destroyRef))
            .subscribe({
              next: (invRes) => {
                if (isApiSuccess(invRes)) {
                  this.toastService.success(invRes.message?.trim() || 'Chat invite sent');
                } else {
                  this.toastService.warning(invRes.message?.trim() || 'Vendor created, but Chat invite failed');
                }
                this.activeModal.close(true);
              },
              error: (err: unknown) => {
                this.toastService.warning(
                  extractApiErrorMessage(err, 'Vendor created, but Chat invite failed'),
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
        this.toastService.error(extractApiErrorMessage(error, `Failed to ${action} vendor`));
      },
    });
  }

  private createPayload(): CreateClientCustomerVendorRequest {
    const formValue = this.form.getRawValue();
    return {
      document: formValue.document ?? null,
      name: formValue.name?.trim() || '',
      email: this.commonHelper.toNullableText(formValue.email) ?? '',
      mobile_number: this.commonHelper.toNullableText(formValue.mobile_number) ?? '',
      street: this.commonHelper.toNullableText(formValue.street) ?? '',
      city_id: this.commonHelper.toPositiveNumber(formValue.city_id) || null,
      state_id: this.commonHelper.toPositiveNumber(formValue.state_id) || null,
      account_receivable_id: this.commonHelper.toPositiveNumber(formValue.account_receivable_id) || null,
      account_payable_id: this.commonHelper.toPositiveNumber(formValue.account_payable_id) || null,
      is_fuel_customer: false,
      is_fuel_vendor: true,
      is_active: false,
      credit_limit: formValue.apply_credit ? (this.toNullableFloat(formValue.credit_limit) ?? 0) : 0,
      apply_credit: Boolean(formValue.apply_credit),
    };
  }

  private createUpdatePayload(recordId: number): UpdateClientCustomerVendorRequest {
    const formValue = this.form.getRawValue();
    const baseline = this.originalData ?? this.formData() ?? this.vendor;
    const payload: UpdateClientCustomerVendorRequest = { id: recordId };

    const trimmedName = formValue.name?.trim() || '';
    if (trimmedName !== (baseline?.name ?? '').trim()) {
      payload.name = trimmedName;
    }

    const newMobile = this.commonHelper.toNullableText(formValue.mobile_number) ?? '';
    const initialMobile = this.commonHelper.toNullableText(baseline?.mobile_number) ?? '';
    if (newMobile !== initialMobile) {
      payload.mobile_number = newMobile;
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
      baseline?.city_id ?? (typeof baseline?.city === 'number' ? baseline.city : null),
    ) || 0;
    if (newCityId !== initialCityId) {
      payload.city_id = newCityId;
    }

    const newReceivableId = this.commonHelper.toPositiveNumber(formValue.account_receivable_id) || null;
    const initialReceivableId = this.commonHelper.toPositiveNumber(baseline?.account_receivable_id) || null;
    if (newReceivableId !== initialReceivableId) {
      payload.account_receivable_id = newReceivableId;
    }

    const newPayableId = this.commonHelper.toPositiveNumber(formValue.account_payable_id) || null;
    const initialPayableId = this.commonHelper.toPositiveNumber(baseline?.account_payable_id) || null;
    if (newPayableId !== initialPayableId) {
      payload.account_payable_id = newPayableId;
    }

    const newApplyCredit = Boolean(formValue.apply_credit);
    const initialApplyCredit = baseline?.apply_credit ?? true;
    if (newApplyCredit !== initialApplyCredit) {
      payload.apply_credit = newApplyCredit;
    }

    const newCreditLimit = formValue.apply_credit ? (this.toNullableFloat(formValue.credit_limit) ?? 0) : 0;
    const initialCreditLimit = baseline?.credit_limit !== undefined && baseline?.credit_limit !== null
      ? (this.toNullableFloat(baseline.credit_limit) ?? 0)
      : 0;
    if (newCreditLimit !== initialCreditLimit) {
      payload.credit_limit = newCreditLimit;
    }

    return payload;
  }

  private loadVendorFormData(recordId: number): void {
    this.clientVendorService.getClientVendorForm(recordId).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response: GetClientCustomerVendorFormResponse) => {
        if (response.status === false) {
          return;
        }

        if (response.data) {
          this.formData.set(response.data);
          this.originalData = JSON.parse(JSON.stringify(response.data));
          this.populateForm(response.data);
        }
      },
      error: (error: unknown) => {
        this.toastService.error(extractApiErrorMessage(error, 'Failed to load vendor details'));
      },
    });
  }

  private populateForm(vendorDetails: ClientCustomerVendorFormData | ClientVendorListItem | null): void {
    if (!vendorDetails) return;

    const name = vendorDetails.name ?? '';
    const email = vendorDetails.email ?? '';
    const mobileNumber = vendorDetails.mobile_number ?? '';
    const stateId = this.commonHelper.toPositiveNumber(vendorDetails.state_id);
    const cityId = this.commonHelper.toPositiveNumber(
      vendorDetails.city_id ?? (typeof vendorDetails.city === 'number' ? vendorDetails.city : null),
    );
    const street = vendorDetails.street ?? '';
    const accountReceivableId = this.commonHelper.toPositiveNumber(vendorDetails.account_receivable_id);
    const accountPayableId = this.commonHelper.toPositiveNumber(vendorDetails.account_payable_id);

    if (vendorDetails.account_receivable_name) {
      this.receivableAccountLabel.set(
        vendorDetails.account_receivable_code
          ? `${vendorDetails.account_receivable_code} - ${vendorDetails.account_receivable_name}`
          : vendorDetails.account_receivable_name,
      );
    }
    if (vendorDetails.account_payable_name) {
      this.payableAccountLabel.set(
        vendorDetails.account_payable_code
          ? `${vendorDetails.account_payable_code} - ${vendorDetails.account_payable_name}`
          : vendorDetails.account_payable_name,
      );
    }

    this.loadedStateIdForCities = stateId;

    this.form.patchValue({
      name,
      email,
      mobile_number: mobileNumber,
      state_id: stateId,
      city_id: cityId,
      street,
      account_receivable_id: accountReceivableId,
      account_payable_id: accountPayableId,
      credit_limit: this.toNullableFloat(vendorDetails.credit_limit),
      apply_credit: vendorDetails.apply_credit ?? true,
    });
    this.syncCreditLimitRequirement();

    if (stateId) {
      this.loadCities(stateId);
    }
  }

  private loadStates(): void {
    if (this.isStatesRequestInFlight) return;
    this.isStatesRequestInFlight = true;
    this.isStatesLoading.set(true);
    this.statesLoadFailed.set(false);

    this.clientVendorService.getAllStates().pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isStatesRequestInFlight = false;
        this.isStatesLoading.set(false);
        if (response.status === false) {
          this.statesLoadFailed.set(true);
          return;
        }

        const stateItems = this.getValidStates(response.data);
        this.states.set(stateItems);
        this.statesLoaded.set(true);

        if (!this.form.controls.state_id.value) {
          const stateName = this.formData()?.state_name || this.formData()?.state;
          if (stateName) {
            const matchedState = stateItems.find(
              (stateItem) => stateItem.name?.trim().toLowerCase() === String(stateName).trim().toLowerCase(),
            );
            if (matchedState) {
              this.form.controls.state_id.setValue(this.commonHelper.toNumber(matchedState.id));
              this.loadCities(this.commonHelper.toNumber(matchedState.id));
            }
          }
        }
      },
      error: () => {
        this.isStatesRequestInFlight = false;
        this.isStatesLoading.set(false);
        this.statesLoadFailed.set(true);
      },
    });
  }

  private loadCities(stateId?: number | null): void {
    if (this.isCitiesRequestInFlight) return;
    const normalizedStateId = stateId && stateId > 0 ? stateId : null;
    this.isCitiesRequestInFlight = true;
    this.isCitiesLoading.set(true);
    this.citiesLoadFailed.set(false);
    this.loadedStateIdForCities = normalizedStateId;

    this.clientVendorService.getCityDropdown(normalizedStateId).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isCitiesRequestInFlight = false;
        this.isCitiesLoading.set(false);
        if (response.status === false) {
          this.citiesLoadFailed.set(true);
          return;
        }

        const cityItems = this.getValidCities(response.data);
        this.cities.set(cityItems);
        this.citiesLoaded.set(true);

        if (!this.form.controls.city_id.value) {
          const cityName =
            this.formData()?.city_name ||
            (typeof this.formData()?.city === 'string' ? this.formData().city : null) ||
            this.vendor?.city_name ||
            (typeof this.vendor?.city === 'string' ? this.vendor.city : null);
          if (cityName) {
            const matchedCity = cityItems.find(
              (cityItem) => cityItem.name?.trim().toLowerCase() === String(cityName).trim().toLowerCase(),
            );
            if (matchedCity) {
              this.form.controls.city_id.setValue(this.commonHelper.toNumber(matchedCity.id));
            }
          }
        }
      },
      error: () => {
        this.isCitiesRequestInFlight = false;
        this.isCitiesLoading.set(false);
        this.citiesLoadFailed.set(true);
      },
    });
  }

  private loadAccounts(): void {
    if (this.isAccountsRequestInFlight) return;
    this.isAccountsRequestInFlight = true;
    this.isAccountsLoading.set(true);
    this.accountsLoadFailed.set(false);

    this.clientVendorService.getAccountDropdown().pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isAccountsRequestInFlight = false;
        this.isAccountsLoading.set(false);
        if (response.status === false) {
          this.accountsLoadFailed.set(true);
          return;
        }

        const validAccounts = (response.data ?? []).filter(
          (acc) => this.commonHelper.toNumber(acc.id) > 0 && Boolean(acc.name?.trim()),
        );
        this.accounts.set(validAccounts);
        this.accountsLoaded.set(true);
      },
      error: () => {
        this.isAccountsRequestInFlight = false;
        this.isAccountsLoading.set(false);
        this.accountsLoadFailed.set(true);
      },
    });
  }

  private getValidStates(items?: StateApiItem[]): StateApiItem[] {
    if (!Array.isArray(items)) return [];
    return items.filter((item) => this.commonHelper.toNumber(item?.id) > 0 && Boolean(item?.name?.trim()));
  }

  private getValidCities(items?: CityApiItem[]): CityApiItem[] {
    if (!Array.isArray(items)) return [];
    return items.filter((item) => this.commonHelper.toNumber(item?.id) > 0 && Boolean(item?.name?.trim()));
  }

  private toNullableFloat(value: unknown): number | null {
    if (value === null || value === undefined || value === '') return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
}

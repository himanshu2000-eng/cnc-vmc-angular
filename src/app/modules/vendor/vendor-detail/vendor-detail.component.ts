import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { ToastService } from '../../../core/services/toast.service';
import { MobileUserFormData } from '../../users/pages/users-page/users-page.model';
import { UsersService } from '../../users/pages/users-page/users-page.service';
import { CommonHelperService } from '../../../shared/services/common-helper.service';
import { AddUpdateVendorComponent } from '../add-update-vendor/add-update-vendor.component';
import { VendorListItem } from '../vendor.model';
import { ENTITY_LINK_ORIGIN_KEY, EntityLinkOrigin, readEntityLinkOrigin } from '../../../shared/utils/entity-route.util';

@Component({
  selector: 'app-vendor-detail',
  standalone: false,
  templateUrl: './vendor-detail.component.html',
  styleUrl: './vendor-detail.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VendorDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly usersService = inject(UsersService);
  private readonly toastService = inject(ToastService);
  private readonly modalService = inject(NgbModal);
  private readonly destroyRef = inject(DestroyRef);
  private readonly commonHelper = inject(CommonHelperService);

  readonly vendor = signal<MobileUserFormData | null>(null);
  readonly isLoading = signal(false);

  readonly currentVendorId = signal<number | null>(null);
  readonly vendorIds = signal<number[]>([]);
  origin: EntityLinkOrigin | null = null;

  ngOnInit(): void {
    this.origin = readEntityLinkOrigin(this.router);
    const stateIds = history.state?.vendorIds;
    if (Array.isArray(stateIds) && stateIds.length > 0) {
      this.vendorIds.set(stateIds);
    }

    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const vendorId = Number(params.get('id'));
      if (!Number.isFinite(vendorId) || vendorId <= 0) {
        this.toastService.error('Vendor ID not found');
        return;
      }

      this.currentVendorId.set(vendorId);
      this.loadVendor(vendorId);
    });
  }

  canNavigatePrevious(): boolean {
    const ids = this.vendorIds();
    const currentId = this.currentVendorId();
    if (!currentId || ids.length === 0) return false;
    return ids.indexOf(currentId) > 0;
  }

  canNavigateNext(): boolean {
    const ids = this.vendorIds();
    const currentId = this.currentVendorId();
    if (!currentId || ids.length === 0) return false;
    const index = ids.indexOf(currentId);
    return index >= 0 && index < ids.length - 1;
  }

  onPreviousVendor(): void {
    const ids = this.vendorIds();
    const currentId = this.currentVendorId();
    const index = ids.indexOf(currentId ?? 0);
    if (index > 0) {
      const prevId = ids[index - 1];
      void this.router.navigate(['/vendors', 'vendors', 'details', prevId], {
        state: { vendorIds: ids, origin: this.origin },
      });
    }
  }

  onNextVendor(): void {
    const ids = this.vendorIds();
    const currentId = this.currentVendorId();
    const index = ids.indexOf(currentId ?? 0);
    if (index >= 0 && index < ids.length - 1) {
      const nextId = ids[index + 1];
      void this.router.navigate(['/vendors', 'vendors', 'details', nextId], {
        state: { vendorIds: ids, origin: this.origin },
      });
    }
  }

  backToVendors(): void {
    if (this.origin) {
      void this.router.navigate(this.origin.commands);
      return;
    }
    void this.router.navigate(['/vendors', 'vendors']);
  }

  backToOriginRecord(): void {
    const origin = this.origin;
    if (!origin?.recordCommands) return;
    void this.router.navigate(origin.recordCommands, { state: origin.recordState });
  }

  openPartnerLedger(): void {
    const partnerId = this.currentVendorId();
    if (!partnerId || partnerId <= 0) return;

    void this.router.navigate(['/admin-reporting', 'partner-ledger'], {
      queryParams: { partner_id: partnerId },
      state: {
        [ENTITY_LINK_ORIGIN_KEY]: {
          label: 'Vendors',
          commands: ['/vendors', 'vendors', 'details', partnerId],
          iconSrc: 'assets/vendors.png',
        } satisfies EntityLinkOrigin,
      },
    });
  }

  openEditVendor(): void {
    const currentVendor = this.vendor();
    if (!currentVendor) return;

    const modalRef = this.modalService.open(AddUpdateVendorComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.vendor = {
      id: currentVendor.id,
      name: currentVendor.name,
      email: currentVendor.email,
      mobile_number: currentVendor.mobile_number,
      street: currentVendor.street,
      state_id: currentVendor.state_id,
      state_name: currentVendor.state_name,
      city_id: currentVendor.city_id,
      city_name: currentVendor.city_name,
      image_url: currentVendor.image_url,
      account_receivable_id: currentVendor.account_receivable_id,
      account_receivable_code: currentVendor.account_receivable_code,
      account_receivable_name: currentVendor.account_receivable_name,
      account_payable_id: currentVendor.account_payable_id,
      account_payable_code: currentVendor.account_payable_code,
      account_payable_name: currentVendor.account_payable_name,
    } as VendorListItem;

    modalRef.result
      .then((saved) => {
        if (saved) this.loadVendor(currentVendor.id);
      })
      .catch(() => { });
  }

  formatAmount(amount: number | null | undefined): string {
    return this.commonHelper.formatAmount(amount, { fallback: '0.00', style: 'simple' }).replace(/^₹/, '');
  }

  formatAccount(code?: string | null, name?: string | null): string {
    const cleanCode = code?.trim();
    const cleanName = name?.trim();
    if (cleanCode && cleanName) return `${cleanCode} - ${cleanName}`;
    return cleanCode || cleanName || '-';
  }


  private loadVendor(vendorId: number): void {
    this.isLoading.set(true);
    this.usersService.getMobileUserForm(vendorId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isLoading.set(false);
        if (response.status === false || !response.data) {
          this.toastService.error(response.message?.trim() || 'Failed to load vendor details');
          return;
        }

        this.vendor.set(response.data);
      },
      error: (error: Error) => {
        this.isLoading.set(false);
        this.toastService.error(error.message?.trim() || 'Failed to load vendor details');
      },
    });
  }
}

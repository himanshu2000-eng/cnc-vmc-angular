import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Location } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { take } from 'rxjs';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { ToastService } from '../../../../core/services/toast.service';
import { AuthService } from '../../../../core/services/auth.service';
import { ENTITY_LINK_ORIGIN_KEY, EntityLinkOrigin, readEntityLinkOrigin } from '../../../../shared/utils/entity-route.util';
import { BrowsersService } from '../../../browsers/browser-list-page/browser-list-page.service';
import { ShiftViewService } from '../../../operation/components/operation-detail/tabs/shifts-list-tab/shift-view/shift-view.service';
import {
  AccountMoveSplitData,
  AccountMoveSplitInvoiceItem,
} from '../../client-customer.model';
import { SplitByAmountModalComponent } from '../split-by-amount-modal/split-by-amount-modal.component';

@Component({
  selector: 'app-split-invoice-details',
  standalone: false,
  templateUrl: './split-invoice-details.component.html',
  styleUrl: './split-invoice-details.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SplitInvoiceDetailsComponent implements OnInit {
  // 1. Injected Dependencies
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly shiftViewService = inject(ShiftViewService);
  private readonly modalService = inject(NgbModal);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly authService = inject(AuthService);

  // 2. Signals & State Variables
  readonly canCreateInvoices = this.authService.canCreateInvoices;
  readonly canCreateDebitInvoices = this.authService.canCreateDebitInvoices;
  readonly canCreateBrowserSaleInvoice = this.authService.canCreateBrowserSaleInvoice;
  readonly invoiceId = signal<number | null>(null);
  readonly isLoading = signal(true);
  readonly splitData = signal<AccountMoveSplitData | null>(null);
  private readonly browsersService = inject(BrowsersService);
  private fetchedBrowserLabelId: number | null = null;

  readonly stateBrowserId = signal<number | null>(null);
  readonly stateBrowserTitle = signal<string | null>(null);
  readonly stateBrowserName = signal<string | null>(null);
  readonly resolvedBrowserLabel = signal<string | null>(null);
  readonly resolvedBrowserName = signal<string | null>(null);
  shiftId: string | number | null = null;
  shiftName: string | null = null;
  operationId: string | number | null = null;
  shiftTab: string | null = null;
  origin: EntityLinkOrigin | null = null;

  readonly move = computed(() => this.splitData()?.move ?? null);
  readonly split = computed(() => this.splitData()?.split ?? null);
  readonly effectiveBrowserId = computed<number | null>(() => {
    const raw = this.stateBrowserId() ?? this.split()?.browser_id ?? this.move()?.browser_id;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  });

  readonly effectiveBrowserLabel = computed<string>(() => {
    const label =
      this.stateBrowserTitle() ||
      this.origin?.recordLabel ||
      this.resolvedBrowserLabel();
    if (label) return label;
    const bId = this.effectiveBrowserId();
    return bId ? `Browser #${bId}` : '';
  });

  readonly effectiveBrowserName = computed<string | null>(() =>
    this.stateBrowserName() ||
    String(this.origin?.recordState?.['browserName'] ?? '').trim() ||
    this.resolvedBrowserName() ||
    null,
  );
  readonly invoices = computed<AccountMoveSplitInvoiceItem[]>(() => {
    const data = this.splitData();
    if (!data) return [];
    if (Array.isArray(data.invoices)) return data.invoices;
    const splitRecord = data.split as Record<string, unknown> | undefined;
    if (splitRecord && Array.isArray(splitRecord['invoices'])) {
      return splitRecord['invoices'] as AccountMoveSplitInvoiceItem[];
    }
    return [];
  });

  readonly totalInvoiceAmount = computed<number>(() => {
    const fromSplit = Number(this.split()?.total_amount);
    if (Number.isFinite(fromSplit) && fromSplit > 0) return fromSplit;
    const fromMove = Number(this.move()?.amount_total);
    if (Number.isFinite(fromMove) && fromMove > 0) return fromMove;
    return this.invoices().reduce((acc, inv) => acc + (Number(inv.amount_total) || 0), 0);
  });

  // 3. Lifecycle Hooks
  ngOnInit(): void {
    this.origin = readEntityLinkOrigin(this.router);
    const state = (this.router.getCurrentNavigation()?.extras.state ?? history.state) as
      | Record<string, unknown>
      | undefined;
    if (state?.['shiftId']) {
      this.shiftId = state['shiftId'] as string | number;
      this.shiftName = (state['shiftName'] as string | undefined) || 'Shift';
      this.operationId = (state['operationId'] as string | number | null | undefined) ?? null;
      this.shiftTab = (state['shiftTab'] as string | null | undefined) ?? null;
    }
    const parsedBrowserId = Number(state?.['browserId']);
    if (Number.isFinite(parsedBrowserId) && parsedBrowserId > 0) {
      this.stateBrowserId.set(parsedBrowserId);
      const title = String(state?.['browserTitle'] ?? '').trim() || this.origin?.recordLabel || null;
      const name = String(state?.['browserName'] ?? this.origin?.recordState?.['browserName'] ?? '').trim() || null;
      this.stateBrowserTitle.set(title);
      this.stateBrowserName.set(name);
      if (!title) {
        this.ensureBrowserLabelResolved(parsedBrowserId);
      }
    } else if (this.origin?.recordState?.['browserId']) {
      const origBrowserId = Number(this.origin.recordState['browserId']);
      if (Number.isFinite(origBrowserId) && origBrowserId > 0) {
        this.stateBrowserId.set(origBrowserId);
        const title =
          String(this.origin.recordState['browserTitle'] ?? this.origin.recordLabel ?? '').trim() || null;
        const name = String(this.origin.recordState['browserName'] ?? '').trim() || null;
        this.stateBrowserTitle.set(title);
        this.stateBrowserName.set(name);
        if (!title) {
          this.ensureBrowserLabelResolved(origBrowserId);
        }
      }
    }

    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const rawId = params.get('id');
      const parsedId = Number(rawId);
      if (Number.isFinite(parsedId) && parsedId > 0) {
        this.invoiceId.set(parsedId);
        this.loadSplitDetails(parsedId);
      } else {
        this.isLoading.set(false);
        this.toastService.error('Invalid invoice ID');
      }
    });
  }

  // 4. Public Template Methods
  backToOperations(): void {
    void this.router.navigate(this.operationId ? ['/operation', this.operationId] : ['/operation']);
  }

  backToShift(): void {
    if (this.operationId && this.shiftId) {
      void this.router.navigate(['/operation', this.operationId, 'shifts', this.shiftId, this.shiftTab || 'overview']);
    } else {
      this.backToOperations();
    }
  }

  backToBrowserList(): void {
    void this.router.navigate(this.origin?.commands?.length ? this.origin.commands : ['/browsers/browser']);
  }

  backToBrowserTrip(): void {
    const bId = this.effectiveBrowserId();
    if (!bId) {
      this.backToBrowserList();
      return;
    }
    const tripTitle = this.effectiveBrowserLabel() || `Browser #${bId}`;
    const browserName = this.effectiveBrowserName();
    void this.router.navigate(this.origin?.recordCommands?.length ? this.origin.recordCommands : ['/browsers/browser'], {
      state: {
        ...(this.origin?.recordState ?? {}),
        browserId: bId,
        browserTitle: tripTitle,
        ...(browserName ? { browserName } : {}),
      },
    });
  }

  canShowSplitButton(): boolean {
    if (this.canCreateInvoices()) return true;
    if (this.shiftId && this.canCreateDebitInvoices()) return true;
    return !!this.effectiveBrowserId() && this.canCreateBrowserSaleInvoice();
  }

  openSplitByAmountModal(): void {
    if (!this.canShowSplitButton()) return;
    const modalRef = this.modalService.open(SplitByAmountModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: false,
    });

    const instance = modalRef.componentInstance as SplitByAmountModalComponent;
    instance.moveId = this.move()?.id ?? this.invoiceId();
    instance.shiftId = this.split()?.shift_id ?? null;
    instance.splitId = this.split()?.split_id ?? null;
    instance.totalInvoiceAmount = this.totalInvoiceAmount();
    instance.move = this.move();
    instance.split = this.split();
    instance.invoices = this.invoices();

    modalRef.result.then(
      (result) => {
        if (result) {
          const moveId = this.move()?.id ?? this.invoiceId();
          if (moveId) this.loadSplitDetails(moveId);
        }
      },
      () => {},
    );
  }

  openClientInvoice(invoice: AccountMoveSplitInvoiceItem): void {
    const parsedId = Number(invoice.id);
    if (!Number.isFinite(parsedId) || parsedId <= 0) return;

    const invoiceIds = this.invoices()
      .map((item) => Number(item.id))
      .filter((id) => Number.isFinite(id) && id > 0);

    const bId = this.effectiveBrowserId();
    const browserLabel = this.effectiveBrowserLabel() || (bId ? `Browser #${bId}` : null);
    const browserName = this.effectiveBrowserName();
    const state: Record<string, unknown> = {
      invoiceIds,
      operationId: this.operationId,
      shiftId: this.shiftId,
      shiftName: this.shiftName,
      shiftTab: this.shiftTab,
      browserId: bId,
      browserTitle: browserLabel,
      ...(browserName ? { browserName } : {}),
      splitInvoiceId: this.invoiceId(),
      splitMoveName: this.move()?.name || (this.invoiceId() ? 'Move #' + this.invoiceId() : ''),
    };
    if (this.origin) {
      state[ENTITY_LINK_ORIGIN_KEY] = this.origin;
    } else if (bId) {
      const tripTitle = browserLabel || `Browser #${bId}`;
      state[ENTITY_LINK_ORIGIN_KEY] = {
        label: 'Browser',
        commands: ['/browsers/browser'],
        iconSrc: 'assets/browsers/Browsers.png',
        recordLabel: tripTitle,
        recordCommands: ['/browsers/browser'],
        recordState: {
          browserId: bId,
          browserTitle: tripTitle,
          ...(browserName ? { browserName } : {}),
        },
      } satisfies EntityLinkOrigin;
    }

    void this.router.navigate(['/client-customers/invoices/details', parsedId], { state });
  }

  goBack(): void {
    if (this.shiftId) {
      this.backToShift();
      return;
    }
    if (this.effectiveBrowserId()) {
      this.backToBrowserTrip();
      return;
    }
    if (window.history.length > 1) {
      this.location.back();
    } else {
      void this.router.navigate(['/client-customers/invoices']);
    }
  }

  // 5. Private Helper & Business Logic Methods
  private loadSplitDetails(invoiceId: number): void {
    this.isLoading.set(true);
    this.shiftViewService
      .getAccountMoveSplitForm({ rec_id: invoiceId })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isLoading.set(false);
          const raw =
            (response?.data as unknown as { data?: AccountMoveSplitData })?.data ??
            response?.data ??
            null;
          if (!raw) {
            this.toastService.error(response?.message || 'No split invoice data returned');
            return;
          }
          this.splitData.set(raw);
          const resolvedBId = this.effectiveBrowserId();
          if (resolvedBId && !this.stateBrowserTitle() && !this.origin?.recordLabel && !this.resolvedBrowserLabel()) {
            this.ensureBrowserLabelResolved(resolvedBId);
          }
        },
        error: (err: { error?: { message?: string }; message?: string }) => {
          this.isLoading.set(false);
          this.toastService.error(
            err?.error?.message || err?.message || 'Failed to load split invoice details',
          );
        },
      });
  }

  private ensureBrowserLabelResolved(browserId: number | null): void {
    if (!browserId || this.fetchedBrowserLabelId === browserId) return;
    this.fetchedBrowserLabelId = browserId;
    this.browsersService
      .getFuelstationBrowserForm(browserId)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          const form = res?.data;
          if (!form) return;
          const code = String(form.name ?? '').trim();
          const vehicleName = String(form.browser_vehicle_name ?? '').trim();
          const vehicleNumber = String(form.browser_vehicle_number ?? '').trim();
          const vehicle =
            vehicleName && vehicleNumber && !vehicleName.includes(vehicleNumber)
              ? `${vehicleName}/${vehicleNumber}`
              : vehicleName || vehicleNumber;
          const label = code || vehicle;
          if (code) {
            this.resolvedBrowserName.set(code);
          }
          if (label) {
            this.resolvedBrowserLabel.set(label);
          }
        },
      });
  }
}

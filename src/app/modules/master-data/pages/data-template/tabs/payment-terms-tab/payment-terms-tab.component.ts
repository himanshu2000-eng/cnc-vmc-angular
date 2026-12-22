import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs/operators';
import { ToastService } from '../../../../../../core/services/toast.service';
import { ConfirmModalComponent } from '../../../../../../shared/components/confirm-modal/confirm-modal.component';
import { ERP_PAGE_SIZE_OPTIONS, PAGINATION_ALL_PAGE_SIZE } from '../../../../../../shared/components/pagination/app-pagination.component';
import { SearchFieldOption } from '../../../../../../shared/components/search-bar/app-search-bar.component';
import { GetTemplatePaymentTermListPayload, TemplatePaymentTermListItem } from './payment-terms-tab.model';
import { DataTemplatePaymentTermsService } from './payment-terms-tab.service';
import { AddEditTemplatePaymentTermModalComponent } from './add-edit-payment-term-modal/add-edit-payment-term-modal.component';

@Component({
  selector: 'app-data-template-payment-terms-tab',
  templateUrl: './payment-terms-tab.component.html',
  styleUrls: ['./payment-terms-tab.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DataTemplatePaymentTermsTabComponent implements OnInit {
  private readonly paymentTermsService = inject(DataTemplatePaymentTermsService);
  private readonly toastService = inject(ToastService);
  private readonly modalService = inject(NgbModal);
  private readonly destroyRef = inject(DestroyRef);

  readonly paymentTerms = signal<TemplatePaymentTermListItem[]>([]);
  readonly isLoading = signal(false);
  readonly searchQuery = signal('');
  readonly currentPage = signal(1);
  readonly pageSize = signal(80);
  readonly totalRecords = signal(0);
  readonly pageSizeOptions = ERP_PAGE_SIZE_OPTIONS;
  readonly allPageSize = PAGINATION_ALL_PAGE_SIZE;
  readonly searchFields: SearchFieldOption[] = [{ label: 'Name', value: 'name' }];

  ngOnInit(): void {
    this.loadPaymentTermsList();
  }

  loadPaymentTermsList(): void {
    this.isLoading.set(true);
    const payload: GetTemplatePaymentTermListPayload = {
      page: this.currentPage(),
    };

    payload.limit = this.pageSize() === this.allPageSize ? this.totalRecords() : this.pageSize();

    const search = this.searchQuery().trim();
    if (search) {
      payload.search_word = search;
    }

    this.paymentTermsService
      .getPaymentTermList(payload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isLoading.set(false);
          if (res?.status) {
            const records = Array.isArray(res.data) ? res.data : [];
            this.paymentTerms.set(records);
            this.totalRecords.set(res.total_records ?? records.length);
          } else {
            this.paymentTerms.set([]);
            this.totalRecords.set(0);
          }
        },
        error: (err) => {
          this.isLoading.set(false);
          this.paymentTerms.set([]);
          this.totalRecords.set(0);
          this.toastService.error(err?.error?.message || err?.message || 'Failed to load payment term templates');
        },
      });
  }

  onSearchInput(value: string): void {
    this.searchQuery.set(value);
  }

  onSearchSubmit(value: string): void {
    this.searchQuery.set(value);
    this.resetAndLoad();
  }

  onSearchClear(): void {
    this.searchQuery.set('');
    this.resetAndLoad();
  }

  onSearchFieldChange(field?: string): void {
    void field;
    this.resetAndLoad();
  }

  onPageChange(page: number): void {
    if (page === this.currentPage()) return;
    this.currentPage.set(page);
    this.loadPaymentTermsList();
  }

  onPageSizeChange(size: number): void {
    if (size === this.pageSize()) return;
    this.pageSize.set(size);
    this.resetAndLoad();
  }

  resetAndLoad(): void {
    this.currentPage.set(1);
    this.loadPaymentTermsList();
  }

  addUpdatePaymentTerm(paymentTerm?: TemplatePaymentTermListItem): void {
    const modalRef = this.modalService.open(AddEditTemplatePaymentTermModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.paymentTerm = paymentTerm ?? null;
    modalRef.result.then((saved) => saved && this.loadPaymentTermsList()).catch(() => {});
  }

  openDeleteConfirm(paymentTerm: TemplatePaymentTermListItem): void {
    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.title = 'Delete Payment Term Template?';
    modalRef.componentInstance.message = 'This will permanently delete ';
    modalRef.componentInstance.entityName = paymentTerm.name;
    modalRef.componentInstance.confirmLabel = 'Delete';
    modalRef.componentInstance.variant = 'destructive';

    modalRef.result
      .then((confirmed) => {
        if (confirmed) this.confirmDelete(paymentTerm.id);
      })
      .catch(() => {});
  }

  private confirmDelete(id: number): void {
    this.paymentTermsService
      .deletePaymentTerm(id)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          if (res?.status) {
            this.toastService.success(res.message || 'Payment term template deleted successfully');
            this.loadPaymentTermsList();
          } else {
            this.toastService.error(res?.message || 'Failed to delete payment term template');
          }
        },
        error: (err) => {
          this.toastService.error(err?.error?.message || 'Failed to delete payment term template');
        },
      });
  }
}

import { ChangeDetectionStrategy, Component, Injector, computed, inject, signal } from '@angular/core';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { ToastService } from '../../../../../core/services/toast.service';
import { ConfirmModalComponent } from '../../../../../shared/components/confirm-modal/confirm-modal.component';
import { SearchFieldOption } from '../../../../../shared/components/search-bar/app-search-bar.component';
import { InitialPaymentTerm } from '../../initial-data-template.model';
import { InitialDataTemplateStore } from '../../initial-data-template.store';
import { AddEditInitialPaymentTermModalComponent } from './add-edit-payment-term-modal/add-edit-initial-payment-term-modal.component';

@Component({
  selector: 'app-initial-payment-terms-tab',
  templateUrl: './initial-payment-terms-tab.component.html',
  styleUrls: ['./initial-payment-terms-tab.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InitialPaymentTermsTabComponent {
  private readonly templateStore = inject(InitialDataTemplateStore);
  private readonly toastService = inject(ToastService);
  private readonly modalService = inject(NgbModal);
  private readonly injector = inject(Injector);

  readonly searchQuery = signal('');
  readonly appliedSearch = signal('');
  readonly searchFields: SearchFieldOption[] = [
    { label: 'Name', value: 'name' },
    { label: 'Days', value: 'days' },
  ];

  readonly filteredPaymentTerms = computed(() => {
    const query = this.appliedSearch().trim().toLowerCase();
    const paymentTerms = this.templateStore.template().payment_terms || [];
    if (!query) return paymentTerms;
    return paymentTerms.filter(
      (paymentTerm) =>
        paymentTerm.name.toLowerCase().includes(query) ||
        String(paymentTerm.days).includes(query),
    );
  });

  onSearchInput(value: string): void {
    this.searchQuery.set(value);
  }

  onSearchSubmit(value: string): void {
    this.searchQuery.set(value);
    this.appliedSearch.set(value);
  }

  onSearchClear(): void {
    this.searchQuery.set('');
    this.appliedSearch.set('');
  }

  addUpdatePaymentTerm(paymentTerm?: InitialPaymentTerm): void {
    const modalRef = this.modalService.open(AddEditInitialPaymentTermModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
      injector: this.injector,
    });
    modalRef.componentInstance.paymentTerm = paymentTerm ?? null;
  }

  openDeleteConfirm(paymentTerm: InitialPaymentTerm): void {
    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.title = 'Delete Payment Term?';
    modalRef.componentInstance.message = 'This will permanently delete ';
    modalRef.componentInstance.entityName = paymentTerm.name;
    modalRef.componentInstance.confirmLabel = 'Delete';
    modalRef.componentInstance.variant = 'destructive';

    modalRef.result
      .then((confirmed) => {
        if (!confirmed) return;
        this.templateStore.deletePaymentTerm(paymentTerm.id);
        this.toastService.success('Payment term deleted successfully');
      })
      .catch(() => {});
  }
}

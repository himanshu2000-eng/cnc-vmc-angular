import { ChangeDetectionStrategy, Component, Injector, computed, inject, signal } from '@angular/core';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { ToastService } from '../../../../../core/services/toast.service';
import { ConfirmModalComponent } from '../../../../../shared/components/confirm-modal/confirm-modal.component';
import { SearchFieldOption } from '../../../../../shared/components/search-bar/app-search-bar.component';
import { InitialPaymentType } from '../../initial-data-template.model';
import { InitialDataTemplateStore } from '../../initial-data-template.store';
import { AddEditInitialPaymentTypeModalComponent } from './add-edit-payment-type-modal/add-edit-initial-payment-type-modal.component';

@Component({
  selector: 'app-initial-payment-types-tab',
  templateUrl: './initial-payment-types-tab.component.html',
  styleUrls: ['./initial-payment-types-tab.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InitialPaymentTypesTabComponent {
  private readonly templateStore = inject(InitialDataTemplateStore);
  private readonly toastService = inject(ToastService);
  private readonly modalService = inject(NgbModal);
  private readonly injector = inject(Injector);

  readonly searchQuery = signal('');
  readonly appliedSearch = signal('');
  readonly searchFields: SearchFieldOption[] = [{ label: 'Name', value: 'name' }];

  readonly filteredPaymentTypes = computed(() => {
    const query = this.appliedSearch().trim().toLowerCase();
    const paymentTypes = this.templateStore.template().payment_types;
    if (!query) return paymentTypes;
    return paymentTypes.filter((paymentType) => paymentType.name.toLowerCase().includes(query));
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

  addUpdatePaymentType(paymentType?: InitialPaymentType): void {
    const modalRef = this.modalService.open(AddEditInitialPaymentTypeModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
      injector: this.injector,
    });
    modalRef.componentInstance.paymentType = paymentType ?? null;
  }

  openDeleteConfirm(paymentType: InitialPaymentType): void {
    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.title = 'Delete Payment Method?';
    modalRef.componentInstance.message = 'This will permanently delete ';
    modalRef.componentInstance.entityName = paymentType.name;
    modalRef.componentInstance.confirmLabel = 'Delete';
    modalRef.componentInstance.variant = 'destructive';

    modalRef.result
      .then((confirmed) => {
        if (!confirmed) return;
        this.templateStore.deletePaymentType(paymentType.id);
        this.toastService.success('Payment method deleted successfully');
      })
      .catch(() => {});
  }
}

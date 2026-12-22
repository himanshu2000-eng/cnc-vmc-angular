import { ChangeDetectionStrategy, Component, Injector, computed, inject, signal } from '@angular/core';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { ToastService } from '../../../../../core/services/toast.service';
import { ConfirmModalComponent } from '../../../../../shared/components/confirm-modal/confirm-modal.component';
import { SearchFieldOption } from '../../../../../shared/components/search-bar/app-search-bar.component';
import { InitialTax } from '../../initial-data-template.model';
import { InitialDataTemplateStore } from '../../initial-data-template.store';
import { AddEditInitialTaxModalComponent } from './add-edit-tax-modal/add-edit-initial-tax-modal.component';

@Component({
  selector: 'app-initial-tax-tab',
  templateUrl: './initial-tax-tab.component.html',
  styleUrls: ['./initial-tax-tab.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InitialTaxTabComponent {
  private readonly templateStore = inject(InitialDataTemplateStore);
  private readonly toastService = inject(ToastService);
  private readonly modalService = inject(NgbModal);
  private readonly injector = inject(Injector);

  readonly searchQuery = signal('');
  readonly appliedSearch = signal('');
  readonly searchFields: SearchFieldOption[] = [{ label: 'Name', value: 'name' }];

  readonly filteredTaxes = computed(() => {
    const query = this.appliedSearch().trim().toLowerCase();
    const taxes = this.templateStore.template().taxes;
    if (!query) return taxes;
    return taxes.filter((tax) => tax.name.toLowerCase().includes(query));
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

  isPurchaseType(typeName: string | null | undefined): boolean {
    return (typeName ?? '').toLowerCase().includes('purchase');
  }

  addUpdateTax(tax?: InitialTax): void {
    const modalRef = this.modalService.open(AddEditInitialTaxModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
      injector: this.injector,
    });
    modalRef.componentInstance.tax = tax ?? null;
  }

  openDeleteConfirm(tax: InitialTax): void {
    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.title = 'Delete Tax Template?';
    modalRef.componentInstance.message = 'This will permanently delete ';
    modalRef.componentInstance.entityName = tax.name;
    modalRef.componentInstance.confirmLabel = 'Delete';
    modalRef.componentInstance.variant = 'destructive';

    modalRef.result
      .then((confirmed) => {
        if (!confirmed) return;
        this.templateStore.deleteTax(tax.id);
        this.toastService.success('Tax template deleted successfully');
      })
      .catch(() => {});
  }
}

import { ChangeDetectionStrategy, Component, Injector, computed, inject, signal } from '@angular/core';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { ToastService } from '../../../../../core/services/toast.service';
import { ConfirmModalComponent } from '../../../../../shared/components/confirm-modal/confirm-modal.component';
import { SearchFieldOption } from '../../../../../shared/components/search-bar/app-search-bar.component';
import { InitialFuelType } from '../../initial-data-template.model';
import { InitialDataTemplateStore } from '../../initial-data-template.store';
import { AddEditInitialFuelModalComponent } from './add-edit-fuel-modal/add-edit-initial-fuel-modal.component';

@Component({
  selector: 'app-initial-fuel-tab',
  templateUrl: './initial-fuel-tab.component.html',
  styleUrls: ['./initial-fuel-tab.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InitialFuelTabComponent {
  private readonly templateStore = inject(InitialDataTemplateStore);
  private readonly toastService = inject(ToastService);
  private readonly modalService = inject(NgbModal);
  private readonly injector = inject(Injector);

  readonly searchQuery = signal('');
  readonly appliedSearch = signal('');
  readonly searchFields: SearchFieldOption[] = [{ label: 'Name', value: 'name' }];

  readonly filteredFuelTypes = computed(() => {
    const query = this.appliedSearch().trim().toLowerCase();
    const fuelTypes = this.templateStore.template().fuel_types;
    if (!query) return fuelTypes;
    return fuelTypes.filter((fuel) => fuel.name.toLowerCase().includes(query));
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

  addUpdateFuel(fuel?: InitialFuelType): void {
    const modalRef = this.modalService.open(AddEditInitialFuelModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
      injector: this.injector,
    });
    modalRef.componentInstance.fuel = fuel ?? null;
  }

  openDeleteConfirm(fuel: InitialFuelType): void {
    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.title = 'Delete Fuel Template?';
    modalRef.componentInstance.message = 'This will permanently delete ';
    modalRef.componentInstance.entityName = fuel.name;
    modalRef.componentInstance.confirmLabel = 'Delete';
    modalRef.componentInstance.variant = 'destructive';

    modalRef.result
      .then((confirmed) => {
        if (!confirmed) return;
        this.templateStore.deleteFuel(fuel.id);
        this.toastService.success('Fuel template deleted successfully');
      })
      .catch(() => {});
  }
}

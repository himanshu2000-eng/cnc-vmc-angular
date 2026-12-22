import { ChangeDetectionStrategy, Component, Injector, computed, inject, signal } from '@angular/core';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { ToastService } from '../../../../../core/services/toast.service';
import { ConfirmModalComponent } from '../../../../../shared/components/confirm-modal/confirm-modal.component';
import { SearchFieldOption } from '../../../../../shared/components/search-bar/app-search-bar.component';
import { InitialShiftType, formatClockTime } from '../../initial-data-template.model';
import { InitialDataTemplateStore } from '../../initial-data-template.store';
import { AddEditInitialShiftTypeModalComponent } from './add-edit-shift-type-modal/add-edit-initial-shift-type-modal.component';

@Component({
  selector: 'app-initial-shift-types-tab',
  templateUrl: './initial-shift-types-tab.component.html',
  styleUrls: ['./initial-shift-types-tab.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InitialShiftTypesTabComponent {
  private readonly templateStore = inject(InitialDataTemplateStore);
  private readonly toastService = inject(ToastService);
  private readonly modalService = inject(NgbModal);
  private readonly injector = inject(Injector);

  readonly searchQuery = signal('');
  readonly appliedSearch = signal('');
  readonly searchFields: SearchFieldOption[] = [{ label: 'Name', value: 'name' }];

  readonly filteredShiftTypes = computed(() => {
    const query = this.appliedSearch().trim().toLowerCase();
    const shiftTypes = this.templateStore.template().shift_types;
    if (!query) return shiftTypes;
    return shiftTypes.filter((shiftType) => shiftType.name.toLowerCase().includes(query));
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

  formatShiftTime(timeValue: string | null | undefined): string {
    return formatClockTime(timeValue);
  }

  addUpdateShiftType(shiftType?: InitialShiftType): void {
    const modalRef = this.modalService.open(AddEditInitialShiftTypeModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
      injector: this.injector,
    });
    modalRef.componentInstance.shiftType = shiftType ?? null;
  }

  openDeleteConfirm(shiftType: InitialShiftType): void {
    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.title = 'Delete Shift Type Template?';
    modalRef.componentInstance.message = 'This will permanently delete ';
    modalRef.componentInstance.entityName = shiftType.name;
    modalRef.componentInstance.confirmLabel = 'Delete';
    modalRef.componentInstance.variant = 'destructive';

    modalRef.result
      .then((confirmed) => {
        if (!confirmed) return;
        this.templateStore.deleteShiftType(shiftType.id);
        this.toastService.success('Shift type template deleted successfully');
      })
      .catch(() => {});
  }
}

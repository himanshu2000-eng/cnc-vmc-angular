import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs/operators';
import { ToastService } from '../../../../../../core/services/toast.service';
import { ConfirmModalComponent } from '../../../../../../shared/components/confirm-modal/confirm-modal.component';
import { ERP_PAGE_SIZE_OPTIONS, PAGINATION_ALL_PAGE_SIZE } from '../../../../../../shared/components/pagination/app-pagination.component';
import { SearchFieldOption } from '../../../../../../shared/components/search-bar/app-search-bar.component';
import { ShiftTypeListItem, ShiftTypeListRequest } from '../../../../../configuration/shift-type/shift-type.model';
import { formatLocalTimeFromUtc } from '../../../../../../shared/utils/date.util';
import { DataTemplateShiftTypesService } from './shift-types-tab.service';
import { AddEditTemplateShiftTypeModalComponent } from './add-edit-shift-type-modal/add-edit-shift-type-modal.component';

@Component({
  selector: 'app-data-template-shift-types-tab',
  templateUrl: './shift-types-tab.component.html',
  styleUrls: ['./shift-types-tab.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DataTemplateShiftTypesTabComponent implements OnInit {
  private readonly shiftTypeService = inject(DataTemplateShiftTypesService);
  private readonly toastService = inject(ToastService);
  private readonly modalService = inject(NgbModal);
  private readonly destroyRef = inject(DestroyRef);

  readonly shiftTypes = signal<ShiftTypeListItem[]>([]);
  readonly isLoading = signal(false);
  readonly searchQuery = signal('');
  readonly currentPage = signal(1);
  readonly pageSize = signal(80);
  readonly totalRecords = signal(0);
  readonly pageSizeOptions = ERP_PAGE_SIZE_OPTIONS;
  readonly allPageSize = PAGINATION_ALL_PAGE_SIZE;
  readonly searchFields: SearchFieldOption[] = [{ label: 'Name', value: 'name' }];

  ngOnInit(): void {
    this.loadShiftTypesList();
  }

  loadShiftTypesList(): void {
    this.isLoading.set(true);
    const payload: ShiftTypeListRequest = {
      page: this.currentPage(),
      column: 'name',
      search_word: this.searchQuery().trim() || null,
    };

    payload.limit = this.pageSize() === this.allPageSize ? this.totalRecords() : this.pageSize();

    this.shiftTypeService
      .getFuelShiftTypesList(payload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isLoading.set(false);
          if (res?.status) {
            this.shiftTypes.set(res.data ?? []);
            this.totalRecords.set(res.total_records ?? res.data?.length ?? 0);
          } else {
            this.shiftTypes.set([]);
            this.totalRecords.set(0);
          }
        },
        error: (err) => {
          this.isLoading.set(false);
          this.shiftTypes.set([]);
          this.totalRecords.set(0);
          this.toastService.error(err?.error?.message || 'Failed to load shift type templates');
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

  onSearchFieldChange(): void {
    this.resetAndLoad();
  }

  onPageChange(page: number): void {
    if (page === this.currentPage()) return;
    this.currentPage.set(page);
    this.loadShiftTypesList();
  }

  onPageSizeChange(size: number): void {
    if (size === this.pageSize()) return;
    this.pageSize.set(size);
    this.resetAndLoad();
  }

  resetAndLoad(): void {
    this.currentPage.set(1);
    this.loadShiftTypesList();
  }

  formatLocalTime(timeValue: string | null | undefined): string {
    return formatLocalTimeFromUtc(timeValue) || '—';
  }

  addUpdateShiftType(shiftType?: ShiftTypeListItem): void {
    const modalRef = this.modalService.open(AddEditTemplateShiftTypeModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.shiftType = shiftType ?? null;
    modalRef.result.then((saved) => saved && this.loadShiftTypesList()).catch(() => {});
  }

  openDeleteConfirm(shiftType: ShiftTypeListItem): void {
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
        if (confirmed) this.confirmDelete(shiftType.id);
      })
      .catch(() => {});
  }

  private confirmDelete(id: number): void {
    this.shiftTypeService
      .deleteFuelShiftType(id)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          if (res?.status) {
            this.toastService.success(res.message || 'Shift type template deleted successfully');
            this.loadShiftTypesList();
          } else {
            this.toastService.error(res?.message || 'Failed to delete shift type template');
          }
        },
        error: (err) => {
          this.toastService.error(err?.error?.message || 'Failed to delete shift type template');
        },
      });
  }
}

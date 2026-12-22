import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs/operators';
import { SearchFieldOption } from '../../../../core/models/common.model';
import { ToastService } from '../../../../core/services/toast.service';
import { ConfirmModalComponent } from '../../../../shared/components/confirm-modal/confirm-modal.component';
import {
  ERP_PAGE_SIZE_OPTIONS,
  PAGINATION_ALL_PAGE_SIZE,
} from '../../../../shared/components/pagination/app-pagination.component';
import { CommonHelperService } from '../../../../shared/services/common-helper.service';
import { AddEditStatesComponent } from './add-edit-states/add-edit-states.component';
import { GetStateListPayload, StateListItem } from './states.model';
import { StateService } from './states.service';

@Component({
  selector: 'app-states',
  standalone: false,
  templateUrl: './states.component.html',
  styleUrl: './states.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatesComponent implements OnInit {
  private readonly stateService = inject(StateService);
  private readonly toastService = inject(ToastService);
  private readonly modalService = inject(NgbModal);
  private readonly destroyRef = inject(DestroyRef);
  private readonly commonHelper = inject(CommonHelperService);

  readonly states = signal<StateListItem[]>([]);
  readonly isStatesLoading = signal(false);
  readonly searchQuery = signal('');
  readonly selectedSearchField = signal('name');
  readonly currentPage = signal(1);
  readonly pageSize = signal(80);
  readonly totalRecords = signal(0);
  readonly pageSizeOptions = ERP_PAGE_SIZE_OPTIONS;
  readonly allPageSize = PAGINATION_ALL_PAGE_SIZE;
  readonly searchFields: SearchFieldOption[] = [
    { label: 'Name', value: 'name' },
    { label: 'Country', value: 'country' },
  ];

  ngOnInit(): void {
    this.loadStates();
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

  onSearchFieldChange(field: string): void {
    this.selectedSearchField.set(field);
    this.resetAndLoad();
  }

  onPageChange(page: number): void {
    if (this.isStatesLoading() || page === this.currentPage() || page < 1) return;

    this.currentPage.set(page);
    this.loadStates();
  }

  onPageSizeChange(size: number): void {
    if (this.isStatesLoading() || size === this.pageSize()) return;

    this.pageSize.set(size);
    this.resetAndLoad();
  }

  openCreateStateModal(): void {
    this.openStateModal();
  }

  openUpdateStateModal(state: StateListItem, event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.openStateModal(state);
  }

  deleteState(state: StateListItem, event: Event): void {
    event.preventDefault();
    event.stopPropagation();

    const recordId = this.commonHelper.getRecordId(state.id);
    if (recordId === null) {
      this.toastService.error('State ID not found');
      return;
    }

    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.title = 'Delete State?';
    modalRef.componentInstance.message = 'Are you sure you want to delete this state?';
    modalRef.componentInstance.confirmLabel = 'Delete';
    modalRef.componentInstance.variant = 'destructive';

    modalRef.result.then((confirmed) => confirmed && this.confirmDeleteState(recordId)).catch(() => { });
  }

  private openStateModal(state: StateListItem | null = null): void {
    const modalRef = this.modalService.open(AddEditStatesComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.state = state;
    modalRef.result.then((saved) => saved && this.loadStates()).catch(() => { });
  }

  private resetAndLoad(): void {
    this.currentPage.set(1);
    this.loadStates();
  }

  private loadStates(): void {
    this.isStatesLoading.set(true);
    this.stateService.getStateList(this.createListRequest()).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isStatesLoading.set(false);

        if (response.status === false) {
          this.resetStateList();
          this.toastService.error(response.message?.trim() || 'Failed to load states');
          return;
        }

        const states = Array.isArray(response.data)
          ? response.data.filter((state): state is StateListItem => Boolean(state))
          : [];
        this.states.set(states);
        this.totalRecords.set(this.commonHelper.getTotalRecords(response.total_records, states.length));
      },
      error: (error: Error) => {
        this.isStatesLoading.set(false);
        this.resetStateList();
        this.toastService.error(error.message?.trim() || 'Failed to load states');
      },
    });
  }

  private createListRequest(): GetStateListPayload {
    const request: GetStateListPayload = { page: this.currentPage() };
    const searchWord = this.searchQuery().trim();

    request.limit = this.pageSize() === this.allPageSize ? this.totalRecords() : this.pageSize();
    if (searchWord) {
      request.column = this.selectedSearchField();
      request.search_word = searchWord;
    }

    return request;
  }

  private resetStateList(): void {
    this.states.set([]);
    this.totalRecords.set(0);
  }

  private confirmDeleteState(recordId: number): void {
    this.stateService.deleteState(recordId).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        if (response.status === false) {
          this.toastService.error(response.message?.trim() || 'Failed to delete state');
          return;
        }

        this.toastService.success(response.message?.trim() || 'State deleted successfully');
        this.loadStates();
      },
      error: (error: Error) => {
        this.toastService.error(error.message?.trim() || 'Failed to delete state');
      },
    });
  }
}

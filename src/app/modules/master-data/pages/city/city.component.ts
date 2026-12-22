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
import { AddEditCityComponent } from './add-edit-city/add-edit-city.component';
import { CityListItem, GetCityListPayload } from './city.model';
import { CityService } from './city.service';

@Component({
  selector: 'app-cities',
  standalone: false,
  templateUrl: './city.component.html',
  styleUrl: './city.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CityComponent implements OnInit {
  private readonly cityService = inject(CityService);
  private readonly toastService = inject(ToastService);
  private readonly modalService = inject(NgbModal);
  private readonly destroyRef = inject(DestroyRef);
  private readonly commonHelper = inject(CommonHelperService);

  readonly cities = signal<CityListItem[]>([]);
  readonly isCitiesLoading = signal(false);
  readonly searchQuery = signal('');
  readonly selectedSearchField = signal('name');
  readonly currentPage = signal(1);
  readonly pageSize = signal(80);
  readonly totalRecords = signal(0);
  readonly pageSizeOptions = ERP_PAGE_SIZE_OPTIONS;
  readonly allPageSize = PAGINATION_ALL_PAGE_SIZE;
  readonly searchFields: SearchFieldOption[] = [
    { label: 'Name', value: 'name' },
    { label: 'State', value: 'state' },
  ];

  ngOnInit(): void {
    this.loadCities();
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
    if (this.isCitiesLoading() || page === this.currentPage() || page < 1) return;

    this.currentPage.set(page);
    this.loadCities();
  }

  onPageSizeChange(size: number): void {
    if (this.isCitiesLoading() || size === this.pageSize()) return;

    this.pageSize.set(size);
    this.resetAndLoad();
  }

  openCreateCityModal(): void {
    this.openCityModal();
  }

  openUpdateCityModal(city: CityListItem, event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.openCityModal(city);
  }

  deleteCity(city: CityListItem, event: Event): void {
    event.preventDefault();
    event.stopPropagation();

    const recordId = this.commonHelper.getRecordId(city.id);
    if (recordId === null) {
      this.toastService.error('City ID not found');
      return;
    }

    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.title = 'Delete City?';
    modalRef.componentInstance.message = 'Are you sure you want to delete this city?';
    modalRef.componentInstance.confirmLabel = 'Delete';
    modalRef.componentInstance.variant = 'destructive';

    modalRef.result.then((confirmed) => confirmed && this.confirmDeleteCity(recordId)).catch(() => { });
  }

  private openCityModal(city: CityListItem | null = null): void {
    const modalRef = this.modalService.open(AddEditCityComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.city = city;
    modalRef.result.then((saved) => saved && this.loadCities()).catch(() => { });
  }

  private resetAndLoad(): void {
    this.currentPage.set(1);
    this.loadCities();
  }

  private loadCities(): void {
    this.isCitiesLoading.set(true);
    this.cityService.getCityList(this.createListRequest()).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isCitiesLoading.set(false);

        if (response.status === false) {
          this.resetCityList();
          this.toastService.error(response.message?.trim() || 'Failed to load cities');
          return;
        }

        const cities = Array.isArray(response.data)
          ? response.data.filter((city): city is CityListItem => Boolean(city))
          : [];
        this.cities.set(cities);
        this.totalRecords.set(this.commonHelper.getTotalRecords(response.total_records, cities.length));
      },
      error: (error: Error) => {
        this.isCitiesLoading.set(false);
        this.resetCityList();
        this.toastService.error(error.message?.trim() || 'Failed to load cities');
      },
    });
  }

  private createListRequest(): GetCityListPayload {
    const request: GetCityListPayload = { page: this.currentPage() };
    const searchWord = this.searchQuery().trim();

    request.limit = this.pageSize() === this.allPageSize ? this.totalRecords() : this.pageSize();
    if (searchWord) {
      request.column = this.selectedSearchField();
      request.search_word = searchWord;
    }

    return request;
  }

  private resetCityList(): void {
    this.cities.set([]);
    this.totalRecords.set(0);
  }

  private confirmDeleteCity(recordId: number): void {
    this.cityService.deleteCity(recordId).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        if (response.status === false) {
          this.toastService.error(response.message?.trim() || 'Failed to delete city');
          return;
        }

        this.toastService.success(response.message?.trim() || 'City deleted successfully');
        this.loadCities();
      },
      error: (error: Error) => {
        this.toastService.error(error.message?.trim() || 'Failed to delete city');
      },
    });
  }
}

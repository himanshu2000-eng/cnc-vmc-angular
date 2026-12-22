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
import { AddEditCountryComponent } from './add-edit-country/add-edit-country.component';
import { CountryListItem, GetCountryListPayload } from './country.model';
import { CountryService } from './country.service';

@Component({
  selector: 'app-country',
  standalone: false,
  templateUrl: './country.component.html',
  styleUrl: './country.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CountryComponent implements OnInit {
  private readonly countryService = inject(CountryService);
  private readonly toastService = inject(ToastService);
  private readonly modalService = inject(NgbModal);
  private readonly destroyRef = inject(DestroyRef);
  private readonly commonHelper = inject(CommonHelperService);

  readonly countries = signal<CountryListItem[]>([]);
  readonly isCountriesLoading = signal(false);
  readonly searchQuery = signal('');
  readonly selectedSearchField = signal('name');
  readonly currentPage = signal(1);
  readonly pageSize = signal(80);
  readonly totalRecords = signal(0);
  readonly pageSizeOptions = ERP_PAGE_SIZE_OPTIONS;
  readonly allPageSize = PAGINATION_ALL_PAGE_SIZE;
  readonly searchFields: SearchFieldOption[] = [{ label: 'Name', value: 'name' }];

  ngOnInit(): void {
    this.loadCountries();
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
    if (this.isCountriesLoading() || page === this.currentPage() || page < 1) return;

    this.currentPage.set(page);
    this.loadCountries();
  }

  onPageSizeChange(size: number): void {
    if (this.isCountriesLoading() || size === this.pageSize()) return;

    this.pageSize.set(size);
    this.resetAndLoad();
  }

  openCreateCountryModal(): void {
    this.openCountryModal();
  }

  openUpdateCountryModal(country: CountryListItem, event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.openCountryModal(country);
  }

  deleteCountry(country: CountryListItem, event: Event): void {
    event.preventDefault();
    event.stopPropagation();

    const recordId = this.commonHelper.getRecordId(country.id);
    if (recordId === null) {
      this.toastService.error('Country ID not found');
      return;
    }

    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.title = 'Delete Country?';
    modalRef.componentInstance.message = 'Are you sure you want to delete this country?';
    modalRef.componentInstance.confirmLabel = 'Delete';
    modalRef.componentInstance.variant = 'destructive';
    modalRef.result.then((confirmed) => confirmed && this.confirmDeleteCountry(recordId)).catch(() => { });
  }

  private openCountryModal(country: CountryListItem | null = null): void {
    const modalRef = this.modalService.open(AddEditCountryComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.country = country;
    modalRef.result.then((saved) => saved && this.loadCountries()).catch(() => { });
  }

  private resetAndLoad(): void {
    this.currentPage.set(1);
    this.loadCountries();
  }

  private loadCountries(): void {
    this.isCountriesLoading.set(true);
    this.countryService.getCountryList(this.createListRequest()).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isCountriesLoading.set(false);

        if (response.status === false) {
          this.resetCountryList();
          this.toastService.error(response.message?.trim() || 'Failed to load countries');
          return;
        }

        const countries = Array.isArray(response.data)
          ? response.data.filter((country): country is CountryListItem => Boolean(country))
          : [];
        this.countries.set(countries);
        this.totalRecords.set(this.commonHelper.getTotalRecords(response.total_records, countries.length));
      },
      error: (error: Error) => {
        this.isCountriesLoading.set(false);
        this.resetCountryList();
        this.toastService.error(error.message?.trim() || 'Failed to load countries');
      },
    });
  }

  private createListRequest(): GetCountryListPayload {
    const request: GetCountryListPayload = { page: this.currentPage() };
    const searchWord = this.searchQuery().trim();

    request.limit = this.pageSize() === this.allPageSize ? this.totalRecords() : this.pageSize();
    if (searchWord) {
      request.column = this.selectedSearchField();
      request.search_word = searchWord;
    }

    return request;
  }

  private resetCountryList(): void {
    this.countries.set([]);
    this.totalRecords.set(0);
  }

  private confirmDeleteCountry(recordId: number): void {
    this.countryService.deleteCountry(recordId).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        if (response.status === false) {
          this.toastService.error(response.message?.trim() || 'Failed to delete country');
          return;
        }

        this.toastService.success(response.message?.trim() || 'Country deleted successfully');
        this.loadCountries();
      },
      error: (error: Error) => {
        this.toastService.error(error.message?.trim() || 'Failed to delete country');
      },
    });
  }
}

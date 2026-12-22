import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { Router } from '@angular/router';
import { take } from 'rxjs/operators';
import { Industry, IndustryListRequest } from '../../core/models/industry.model';
import { IndustryService } from '../../core/services/industry.service';
import { ToastService } from '../../core/services/toast.service';
import { SearchFieldOption } from '../../core/models/common.model';
import { ConfirmModalComponent } from '../../shared/components/confirm-modal/confirm-modal.component';
import {
  ERP_PAGE_SIZE_OPTIONS,
  PAGINATION_ALL_PAGE_SIZE,
} from '../../shared/components/pagination/app-pagination.component';
import { formatLocalTimeFromUtc } from '../../shared/utils/date.util';
import { CommonHelperService } from '../../shared/services/common-helper.service';
import { AddEditIndustryComponent } from './add-edit-industry/add-edit-industry.component';

@Component({
  selector: 'app-industry',
  standalone: false,
  templateUrl: './industry.component.html',
  styleUrl: './industry.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IndustryComponent implements OnInit {
  private readonly industryService = inject(IndustryService);
  private readonly toastService = inject(ToastService);
  private readonly modalService = inject(NgbModal);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  private readonly commonHelper = inject(CommonHelperService);

  readonly industries = signal<Industry[]>([]);
  readonly isIndustriesLoading = signal(false);
  readonly searchQuery = signal('');
  readonly selectedSearchField = signal('name');
  readonly currentPage = signal(1);
  readonly pageSize = signal(80);
  readonly totalRecords = signal(0);
  readonly searchFields: SearchFieldOption[] = [
    { label: 'Name', value: 'name' },
    { label: 'Company', value: 'company' },
    { label: 'State', value: 'state' },
    { label: 'City', value: 'city' },
  ];
  readonly pageSizeOptions = ERP_PAGE_SIZE_OPTIONS;
  readonly allPageSize = PAGINATION_ALL_PAGE_SIZE;

  ngOnInit(): void {
    this.loadIndustryList();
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
    if (this.isIndustriesLoading() || page === this.currentPage() || page < 1) return;

    this.currentPage.set(page);
    this.loadIndustryList();
  }

  onPageSizeChange(size: number): void {
    if (this.isIndustriesLoading() || size === this.pageSize()) return;

    this.pageSize.set(size);
    this.resetAndLoad();
  }

  openFormModal(industry?: Industry, event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();
    const modalRef = this.modalService.open(AddEditIndustryComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.industry = industry ?? null;
    modalRef.result.then((saved) => {
      if (!saved) return;
      this.loadIndustryList();
      this.industryService.loadIndustries();
    }).catch(() => { });
  }

  deleteIndustry(industry: Industry, event: Event): void {
    event.preventDefault();
    event.stopPropagation();

    const recordId = this.commonHelper.getRecordId(industry.id);
    if (!recordId) {
      this.toastService.error('Fuel station ID not found');
      return;
    }

    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.title = 'Delete Industry?';
    modalRef.componentInstance.message = 'Are you sure you want to delete ';
    modalRef.componentInstance.entityName = industry.name;
    modalRef.componentInstance.confirmLabel = 'Delete';
    modalRef.componentInstance.variant = 'destructive';
    modalRef.result.then((confirmed) => {
      if (confirmed) this.confirmDeleteIndustry(recordId);
    }).catch(() => { });
  }

  viewIndustry(industry: Industry): void {
    const recordId = this.commonHelper.getRecordId(industry.id);
    if (!recordId) {
      this.toastService.error('Fuel station ID not found');
      return;
    }
    const stationIds = this.industries()
      .map((item) => this.commonHelper.getRecordId(item.id))
      .filter((id): id is number => id !== null);
    void this.router.navigate(['/industries', 'details', recordId], {
      state: { stationIds },
    });
  }

  formatDayStartTime(timeValue: string | number | null | undefined): string {
    return formatLocalTimeFromUtc(timeValue) || '—';
  }

  private resetAndLoad(): void {
    this.currentPage.set(1);
    this.loadIndustryList();
  }

  private createListRequest(): IndustryListRequest {
    const request: IndustryListRequest = { page: this.currentPage() };
    const searchWord = this.searchQuery().trim();

    request.limit = this.pageSize() === this.allPageSize ? this.totalRecords() : this.pageSize();
    if (searchWord) {
      request.column = this.selectedSearchField();
      request.search_word = searchWord;
    }
    return request;
  }

  private loadIndustryList(): void {
    this.isIndustriesLoading.set(true);
    this.industryService.getIndustryList(this.createListRequest()).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isIndustriesLoading.set(false);

        if (response.status === false) {
          this.resetIndustryList();
          this.toastService.error(response.message?.trim() || 'Failed to load fuel stations');
          return;
        }

        const industries = Array.isArray(response.data) ? response.data : [];
        this.industries.set(industries);
        this.totalRecords.set(this.commonHelper.getTotalRecords(response.total_records, industries.length));
      },
      error: (error: Error) => {
        this.isIndustriesLoading.set(false);
        this.resetIndustryList();
        this.toastService.error(error.message?.trim() || 'Failed to load fuel stations');
      },
    });
  }

  private resetIndustryList(): void {
    this.industries.set([]);
    this.totalRecords.set(0);
  }

  private confirmDeleteIndustry(recordId: number): void {
    this.industryService.deleteIndustry(recordId).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        if (response.status === false) {
          this.toastService.error(response.message?.trim() || 'Failed to delete fuel station');
          return;
        }

        this.toastService.success(
          response.message?.trim() || 'Fuel station deleted successfully',
        );
        this.loadIndustryList();
        this.industryService.loadIndustries();
      },
      error: (error: Error) => {
        this.toastService.error(error.message?.trim() || 'Failed to delete fuel station');
      },
    });
  }
}

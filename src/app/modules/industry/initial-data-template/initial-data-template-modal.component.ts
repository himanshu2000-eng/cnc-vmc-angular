import { ChangeDetectionStrategy, Component, DestroyRef, Input, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs';
import { ToastService } from '../../../core/services/toast.service';
import { InitialDataTemplateSideTab, InitialDataTemplateTab } from './initial-data-template.model';
import { InitialDataTemplateService } from './initial-data-template.service';
import { InitialDataTemplateStore } from './initial-data-template.store';

@Component({
  selector: 'app-initial-data-template-modal',
  templateUrl: './initial-data-template-modal.component.html',
  styleUrls: ['./initial-data-template-modal.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InitialDataTemplateModalComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  readonly templateStore = inject(InitialDataTemplateStore);
  private readonly templateService = inject(InitialDataTemplateService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() industryId = 0;

  readonly sideTabs: InitialDataTemplateSideTab[] = [
    { id: 'tax', label: 'Taxes', icon: 'assets/configuration/client-vat.png' },
    { id: 'fuel', label: 'Fuel', icon: 'assets/industry/fuel.png' },
    { id: 'products', label: 'Products', icon: 'assets/products/product.png' },
    { id: 'shift-types', label: 'Shift type', icon: 'assets/configuration/shift.png' },
    { id: 'roles', label: 'Roles', icon: 'assets/roles/roles.png' },
    { id: 'payment-types', label: 'Payment methods', icon: 'assets/configuration/payment-type (2).png' },
    { id: 'chart-of-accounts', label: 'Chart of Accounts', icon: 'assets/account/charts_of_accounts.png' },
    { id: 'payment-terms', label: 'Payment Term', icon: 'assets/configuration/payment-type (2).png' },
  ];

  readonly activeTab = signal<InitialDataTemplateTab>('tax');
  readonly isSaving = signal(false);

  ngOnInit(): void {
    if (!Number.isFinite(this.industryId) || this.industryId <= 0) return;
    this.templateStore.load(this.industryId);
  }

  setTab(tabId: InitialDataTemplateTab): void {
    this.activeTab.set(tabId);
  }

  close(): void {
    this.templateStore.clearStoredTemplate();
    this.activeModal.dismiss();
  }

  saveTemplate(): void {
    if (this.isSaving() || this.templateStore.isLoading()) return;

    const industryId = Number(this.industryId);
    if (!Number.isFinite(industryId) || industryId <= 0) {
      this.toastService.error('Fuel station is unavailable');
      return;
    }

    this.isSaving.set(true);
    this.templateService
      .saveInitialDataTemplate(industryId, this.templateStore.template())
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isSaving.set(false);
          if (response?.status === false) {
            this.toastService.error(response?.message || 'Failed to save data template');
            return;
          }
          this.toastService.success(response?.message || 'Saved successfully');
          this.templateStore.clearStoredTemplate();
          this.activeModal.close();
        },
        error: (error) => {
          this.isSaving.set(false);
          this.toastService.error(error?.error?.message || 'Failed to save data template');
        },
      });
  }
}

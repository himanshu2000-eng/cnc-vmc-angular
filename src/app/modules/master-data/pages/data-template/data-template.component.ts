import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DataTemplateSideTab, DataTemplateTab } from './data-template.model';

@Component({
  selector: 'app-data-template',
  templateUrl: './data-template.component.html',
  styleUrls: ['./data-template.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DataTemplateComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly sideTabs: DataTemplateSideTab[] = [
    { id: 'tax', label: 'Taxes', icon: 'assets/configuration/client-vat.png' },
    { id: 'fuel', label: 'Fuel', icon: 'assets/industry/fuel.png' },
    { id: 'products', label: 'Products', icon: 'assets/products/product.png' },
    { id: 'shift-types', label: 'Shift type', icon: 'assets/configuration/shift.png' },
    { id: 'roles', label: 'Roles', icon: 'assets/roles/roles.png' },
    { id: 'payment-methods', label: 'Payment Methods', icon: 'assets/configuration/payment-type (2).png' },
    { id: 'chart-of-accounts', label: 'Chart of Accounts', icon: 'assets/account/charts_of_accounts.png' },
    { id: 'payment-terms', label: 'Payment Term', icon: 'assets/configuration/payment-type (2).png' },
  ];

  readonly activeTab = signal<DataTemplateTab>('tax');

  readonly historyConfig = computed(() => {
    const map: Record<DataTemplateTab, { title: string; entityTypes: string[] }> = {
      tax: { title: 'Data Template — Taxes History', entityTypes: ['account_tax'] },
      fuel: { title: 'Data Template — Fuel Types History', entityTypes: ['fuel_type', 'product_product'] },
      products: { title: 'Data Template — Products History', entityTypes: ['product_product'] },
      'shift-types': { title: 'Data Template — Shift Types History', entityTypes: ['fuel_shift_type'] },
      roles: { title: 'Data Template — Roles History', entityTypes: ['user_role'] },
      'payment-methods': { title: 'Data Template — Payment Methods History', entityTypes: ['payment_type'] },
      'chart-of-accounts': { title: 'Data Template — Chart of Accounts History', entityTypes: ['account_account'] },
      'payment-terms': { title: 'Data Template — Payment Terms History', entityTypes: ['account_payment_term'] },
    };
    return map[this.activeTab()] ?? { title: 'Data Templates History', entityTypes: ['account_tax'] };
  });

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const tabParam = params.get('tab') as DataTemplateTab;
      if (tabParam && this.isValidTab(tabParam)) {
        this.activeTab.set(tabParam);
      }
    });

    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((queryParams) => {
      const tabQuery = queryParams.get('tab') as DataTemplateTab;
      if (tabQuery && this.isValidTab(tabQuery)) {
        this.activeTab.set(tabQuery);
      }
    });
  }

  setTab(tabId: DataTemplateTab): void {
    if (this.activeTab() === tabId) return;
    this.activeTab.set(tabId);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tab: tabId },
      queryParamsHandling: 'merge',
    });
  }

  private isValidTab(tab: string): tab is DataTemplateTab {
    return this.sideTabs.some((t) => t.id === tab);
  }
}

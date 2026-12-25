import { Injectable } from '@angular/core';
import { NavGroup } from '../../../core/models/layout.model';
import { APP_ICON_MAP, type AppIconName } from '../../../shared/components/icon/app-icon.map';

const LEGACY_ICON_MAP: Record<string, AppIconName> = {
  'subscription.png': 'credit-card',
  'roles.png': 'shield-check',
  'users.png': 'users',
  'vendors.png': 'truck',
  'customers.png': 'handshake',
  'customer_invoice.png': 'receipt',
  'fuel.png': 'factory',
  'web icons 1.png': 'package',
  'Fuel Company.png': 'building-2',
  'Company Tank.png': 'cylinder',
  'Company Machine.png': 'gauge',
  'Machine Types.png': 'sliders-horizontal',
  'Country.png': 'globe',
  'States.png': 'map',
  'city.png': 'map-pin',
  'product.png': 'shopping-bag',
  'products.png': 'shopping-bag',
  'vat.png': 'percent',
  'data-template.png': 'file-down',
  'setting.png': 'settings',
  'Mail Server Settings.png': 'mail',
  'daily_operation.png': 'activity',
  'layout icon.png': 'layout-dashboard',
  'configurations.png': 'sliders-horizontal',
  'shift.png': 'clock',
  'payment-type (2).png': 'banknote',
  'client-vat.png': 'percent',
  'Browsers.png': 'monitor',
  'sales.png': 'bar-chart-3',
  'Vehicles.png': 'truck',
  'mainBrowsers.png': 'monitor',
  'charts_of_accounts.png': 'list',
  'accounting.png': 'calculator',
  'accounts.png': 'building-2',
};

@Injectable({
  providedIn: 'root',
})
export class SidebarService {
  readonly navGroups: NavGroup[] = [
    {
      title: 'Admin',
      items: [
        { name: 'Subscriptions', path: '/subscriptions', icon: 'subscription.png', permission: 'admin_manage_subscription' },
        { name: 'Roles', path: '/roles', icon: 'roles.png', permission: 'admin_manage_roles' },
        { name: 'Users', path: '/users', icon: 'users.png', permission: 'admin_manage_users' },
        {
          name: 'Customers', path: '/customers', icon: 'customers.png', permission: 'admin_manage_subscription',
          children: [
            { name: 'Customers', path: '/customers/customers', icon: 'customers.png' },
            { name: 'Invoices', path: '/customers/invoices', icon: 'customer_invoice.png' },
            { name: 'Payments', path: '/customers/payments', icon: 'payment-type (2).png' },
          ]
        },
        {
          name: 'Vendors', path: '/vendors', icon: 'vendors.png', permission: 'admin_manage_subscription',
          children: [
            { name: 'Vendors', path: '/vendors/vendors', icon: 'vendors.png' },
            { name: 'Bills', path: '/vendors/bills', icon: 'customer_invoice.png' },
            { name: 'Payments', path: '/vendors/payments', icon: 'payment-type (2).png' },
          ]
        },
        { name: 'Industries', path: '/industries', icon: 'fuel.png', permission: 'admin_manage_subscription' },
        {
          name: 'Accounting',
          path: '/accounting',
          icon: 'accounting.png',
          permission: 'admin_manage_settings',
          children: [
            {
              name: 'Chart of Accounts',
              path: '/accounting/chart-of-accounts',
              icon: 'charts_of_accounts.png',
            },
            {
              name: 'Journal Entries',
              path: '/accounting/journal-entries',
              icon: 'accounting.png',
            },
          ],
        },
        {
          name: 'Reporting',
          path: '/admin-reporting',
          icon: 'bar-chart-3',
          permission: 'admin_manage_settings',
          children: [
            {
              name: 'Partner Ledger',
              path: '/admin-reporting/partner-ledger',
              icon: 'file-check',
            },
            {
              name: 'Balance Sheet',
              path: '/admin-reporting/balance-sheet',
              icon: 'bar-chart-2',
            },
            {
              name: 'General Ledger',
              path: '/admin-reporting/general-ledger',
              icon: 'book-open-check',
            },
            {
              name: 'Trial Balance',
              path: '/admin-reporting/trial-balance',
              icon: 'sliders-horizontal',
            },
            {
              name: 'Day Book Report',
              path: '/admin-reporting/day-book',
              icon: 'calendar',
            },
            {
              name: 'Profit & Loss',
              path: '/admin-reporting/profit-and-loss',
              icon: 'activity',
            },
          ],
        },
        {
          name: 'Master Data',
          path: '/master-data',
          icon: 'web icons 1.png',
          permission: 'admin_manage_master_data',
          children: [
            { name: 'Country', path: '/master-data/country', icon: 'Country.png' },
            { name: 'States', path: '/master-data/states', icon: 'States.png' },
            { name: 'City', path: '/master-data/cities', icon: 'city.png' },
            {
              name: 'Products',
              path: '/master-data/products',
              icon: 'product.png',
            },
            { name: 'Taxes', path: '/master-data/taxes', icon: 'vat.png' },
            {
              name: 'Payment Methods',
              path: '/master-data/payment-methods',
              icon: 'payment-type (2).png',
            },
            {
              name: 'Payment Terms',
              path: '/master-data/payment-terms',
              icon: 'payment-type (2).png',
            },
            {
              name: 'Data Template',
              path: '/master-data/data-template',
              icon: 'data-template.png',
            },
            {
              name: 'Email Templates',
              path: '/master-data/email-templates',
              icon: 'customer_invoice.png',
            },
          ],
        },
        {
          name: 'Configurations',
          path: '/settings',
          icon: 'setting.png',
          permission: 'admin_manage_settings',
          children: [
            {
              name: 'General Settings',
              path: '/settings/general-settings',
              icon: 'setting.png',
            },
            {
              name: 'Mail Server Settings',
              path: '/settings/mail-server-settings',
              icon: 'Mail Server Settings.png',
            },
            {
              name: 'Accounts',
              path: '/settings/accounts',
              icon: 'accounts.png',
            },
            {
              name: 'Document & Reporting',
              path: '/settings/document-reporting',
              icon: 'customer_invoice.png',
            },
          ],
        },
      ],
    },
    {
      title: 'Client',
      items: [
        {
          name: 'Live Dashboard',
          path: '/cnc/dashboard',
          icon: 'activity',
        },
        {
          name: 'Machines (CNC / VMC)',
          path: '/cnc/machines',
          icon: 'factory',
        },
        {
          name: 'Jobs',
          path: '/cnc/jobs',
          icon: 'list',
        },
        {
          name: 'Routing & BOM',
          path: '/cnc/manufacturing',
          icon: 'settings',
        },
        {
          name: 'Work Logs',
          path: '/cnc/sessions',
          icon: 'clock',
        },
        {
          name: 'Roles',
          path: '/client-roles',
          icon: 'shield-check',
          permissions: ['client_view_roles', 'client_manage_roles'],
        },
        {
          name: 'Permissions',
          path: '/client-roles/permissions',
          icon: 'lock',
          permissions: ['client_manage_roles'],
        },
        {
          name: 'Users',
          path: '/client-users',
          icon: 'users',
          permissions: ['client_view_users', 'client_manage_users'],
        },
        {
          name: 'Branches',
          path: '/client-branches',
          icon: 'building-2',
          permissions: ['client_view_branches', 'client_manage_branches'],
        },
      ],
    },
  ];

  getIconName(iconName: string): AppIconName {
    if (iconName in APP_ICON_MAP) {
      return iconName as AppIconName;
    }
    return LEGACY_ICON_MAP[iconName] ?? 'file-text';
  }

  getIconPath(iconName: string): string {
    const folders: Record<string, string> = {
      'subscription.png': 'subscription',
      'roles.png': 'roles',
      'users.png': 'users',
      'vendors.png': 'Vendor',
      'customers.png': 'customers',
      'fuel.png': 'industry',
      'web icons 1.png': 'master-data',
      'Fuel Company.png': 'master-data',
      'Company Tank.png': 'master-data',
      'Company Machine.png': 'master-data',
      'Machine Types.png': 'master-data',
      'Country.png': 'master-data',
      'States.png': 'master-data',
      'city.png': 'master-data',
      'product.png': 'products',
      'vat.png': 'master-data',
      'data-template.png': 'master-data',
      'setting.png': 'settings',
      'Mail Server Settings.png': 'settings',
      'daily_operation.png': 'operation',
      'layout icon.png': 'station-layout',
      'products.png': 'products',
      'configurations.png': 'configuration',
      'shift.png': 'configuration',
      'payment-type (2).png': 'configuration',
      'client-vat.png': 'configuration',
      'Browsers.png': 'browsers',
      'sales.png': 'browsers',
      'Vehicles.png': 'browsers',
      'mainBrowsers.png': 'browsers',
      'charts_of_accounts.png': 'account',
      'accounting.png': 'account',
      'accounts.png': 'account',
    };
    const folder = folders[iconName];
    return folder ? `assets/${folder}/${iconName}` : `assets/${iconName}`;
  }
}

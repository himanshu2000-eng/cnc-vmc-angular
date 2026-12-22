import { Injectable } from '@angular/core';
import { NavGroup } from '../../../core/models/layout.model';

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
          icon: 'customer_invoice.png',
          permission: 'admin_manage_settings',
          children: [
            {
              name: 'Partner Ledger',
              path: '/admin-reporting/partner-ledger',
              icon: 'customer_invoice.png',
            },
            {
              name: 'Balance Sheet',
              path: '/admin-reporting/balance-sheet',
              icon: 'accounting.png',
            },
            {
              name: 'General Ledger',
              path: '/admin-reporting/general-ledger',
              icon: 'accounting.png',
            },
{
              name: 'Trial Balance',
              path: '/admin-reporting/trial-balance',
              icon: 'accounting.png',
            },
            {
              name: 'Day Book Report',
              path: '/admin-reporting/day-book',
              icon: 'accounting.png',
            },
            {
              name: 'Profit & Loss',
              path: '/admin-reporting/profit-and-loss',
              icon: 'accounting.png',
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
          name: 'Roles',
          path: '/client-roles',
          icon: 'roles.png',
          permissions: ['client_view_roles', 'client_manage_roles'],
        },
        {
          name: 'Users',
          path: '/client-users',
          icon: 'users.png',
          permissions: ['client_view_users', 'client_manage_users'],
        },
        {
          name: 'Customers',
          path: '/client-customers',
          icon: 'customers.png',
          permissions: [
            'client_view_customers',
            'client_manage_customers',
            'client_create_invoice',
            'client_view_all_invoices',
            'client_manage_invoices',
            'client_view_payments',
            'client_create_payment',
            'client_manage_payments',
          ],
          children: [
            {
              name: 'Customers',
              path: '/client-customers/customers',
              icon: 'customers.png',
              permissions: ['client_view_customers', 'client_manage_customers'],
            },
            {
              name: 'Invoices',
              path: '/client-customers/invoices',
              icon: 'customer_invoice.png',
              permissions: [
                'client_create_invoice',
                'client_view_all_invoices',
                'client_manage_invoices',
              ],
            },
            {
              name: 'Payments',
              path: '/client-customers/payments',
              icon: 'payment-type (2).png',
              permissions: ['client_view_payments', 'client_create_payment', 'client_manage_payments'],
            },
          ],
        },
        {
          name: 'Vendors',
          path: '/client-vendor',
          icon: 'vendors.png',
          permissions: [
            'client_view_vendors',
            'client_manage_vendors',
            'client_create_bill',
            'client_view_all_bills',
            'client_manage_bills',
            'client_view_payments',
            'client_create_payment',
            'client_manage_payments',
          ],
          children: [
            {
              name: 'Vendors',
              path: '/client-vendor/vendors',
              icon: 'vendors.png',
              permissions: ['client_view_vendors', 'client_manage_vendors'],
            },
            {
              name: 'Bills',
              path: '/client-vendor/bills',
              icon: 'customer_invoice.png',
              permissions: [
                'client_create_bill',
                'client_view_all_bills',
                'client_manage_bills',
              ],
            },
            {
              name: 'Payments',
              path: '/client-vendor/payments',
              icon: 'payment-type (2).png',
              permissions: ['client_view_payments', 'client_create_payment', 'client_manage_payments'],
            },
          ],
        },
        {
          name: 'Branches',
          path: '/client-branches',
          icon: 'configurations.png',
          permissions: ['client_view_branches', 'client_manage_branches'],
        },
        {
          name: 'Products',
          path: '/products',
          icon: 'products.png',
          permissions: [
            'client_view_products',
            'client_manage_products',
          ],
          children: [
            {
              name: 'Product Categories',
              path: '/products/categories',
              icon: 'product.png',
              permissions: ['client_view_products', 'client_manage_products'],
            },
            {
              name: 'Products',
              path: '/products/list',
              icon: 'product.png',
              permissions: ['client_view_products', 'client_manage_products'],
            },
          ],
        },
        {
          name: 'Reporting',
          path: '/reporting',
          icon: 'customer_invoice.png',
          children: [
            {
              name: 'GST',
              path: '/reporting/gst',
              icon: 'client-vat.png',
              permissions: ['client_manage_gst_report'],
            },
            {
              name: 'Partner Ledger',
              path: '/reporting/partner-ledger',
              icon: 'customer_invoice.png',
              permissions: ['client_manage_partner_ledger'],
            },
            {
              name: 'Balance Sheet',
              path: '/reporting/balance-sheet',
              icon: 'accounting.png',
            },
            {
              name: 'General Ledger',
              path: '/reporting/general-ledger',
              icon: 'accounting.png',
            },
            {
              name: 'Trial Balance',
              path: '/reporting/trial-balance',
              icon: 'accounting.png',
            },
            {
              name: 'Day Book Report',
              path: '/reporting/day-book',
              icon: 'accounting.png',
            },
            {
              name: 'Profit & Loss',
              path: '/reporting/profit-and-loss',
              icon: 'accounting.png',
            },
            {
              name: 'Cash Flow',
              path: '/reporting/cash-flow-statement',
              icon: 'accounting.png',
            },
          ],
        },
        {
          name: 'Accounting',
          path: '/client-accounting',
          icon: 'accounting.png',
          children: [
            {
              name: 'Chart of Accounts',
              path: '/client-accounting/chart-of-accounts',
              icon: 'charts_of_accounts.png',
            },
            {
              name: 'Journal Entries',
              path: '/client-accounting/journal-entries',
              icon: 'accounting.png',
            },
            {
              name: 'Internal Transfers',
              path: '/client-accounting/internal-transfers',
              icon: 'accounts.png',
            },
          ],
        },
        {
          name: 'Configuration',
          path: '/configuration',
          icon: 'configurations.png',
          children: [
            {
              name: 'Payment Methods',
              path: '/configuration/payment-methods',
              icon: 'payment-type (2).png',
              permissions: ['client_view_payment_types', 'client_manage_payment_types'],
            },
            {
              name: 'Taxes',
              path: '/configuration/client-taxes',
              icon: 'client-vat.png',
            },
            {
              name: 'Reports',
              path: '/configuration/report',
              icon: 'customer_invoice.png',
            },
            {
              name: 'Accounts',
              path: '/configuration/accounts',
              icon: 'accounts.png',
            },
            {
              name: 'Payment Terms',
              path: '/configuration/payment-terms',
              icon: 'payment-type (2).png',
            },
          ],
        },
      ],
    },
  ];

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

import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface AuditChangeItem {
  field: string;
  label: string;
  old: unknown;
  new: unknown;
  old_display: string;
  new_display: string;
}

export interface AuditLogEntry {
  id: number;
  entity_type: string;
  entity_label: string;
  table_name: string;
  record_id: number;
  record_label?: string | null;
  parent_entity_type?: string | null;
  parent_record_id?: number | null;
  action: 'CREATE' | 'UPDATE' | 'DELETE' | string;
  panel_type: 'admin' | 'client' | string;
  industry_id?: number | null;
  fuel_station_name?: string | null;
  actor_user_id?: number | null;
  actor_name: string;
  actor_display?: string;
  actor_email?: string | null;
  changed_fields: Record<string, { old: unknown; new: unknown }>;
  changes: AuditChangeItem[];
  summary?: string;
  record_meta?: {
    label?: string | null;
    subtype?: string | null;
    daily_operation_id?: number | null;
    shift_id?: number | null;
    product_id?: number | null;
    browser_id?: number | null;
    browser_title?: string | null;
    vehicle_id?: number | null;
    vehicle_name?: string | null;
    vehicle_number?: string | null;
    vehicle_capacity?: number | null;
    mobile_user_id?: number | null;
    customer_id?: number | null;
    fuel_company_id?: number | null;
    fuel_tank_id?: number | null;
  };
  ip_address?: string | null;
  created_at: string;
}

export interface AuditEntryNavigationTarget {
  url: string;
  queryParams?: Record<string, string | number>;
  state?: Record<string, unknown>;
}

export interface AuditLogListResponse {
  code: number;
  status: boolean;
  message?: string;
  total_records: number;
  total_pages: number;
  current_page: number;
  page_size: number;
  panel_type?: string;
  industry_id?: number | null;
  data: AuditLogEntry[];
}

export interface AuditLogQueryParams {
  entityTypes?: string[];
  recordId?: number | null;
  parentEntityType?: string | null;
  parentRecordId?: number | null;
  shiftId?: number | null;
  includeChildren?: boolean;
  subtype?: string | null;
  action?: string;
  panelType?: 'admin' | 'client' | 'all';
  viewerPanel?: 'admin' | 'client';
  fuelStationId?: number | null;
  search?: string;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
}

export interface AuditRouteResolution {
  title: string;
  entityTypes: string[];
  recordId?: number | null;
  parentEntityType?: string | null;
  parentRecordId?: number | null;
  shiftId?: number | null;
  includeChildren?: boolean;
  subtype?: string | null;
  panelHint: 'admin' | 'client';
}

interface RouteMappingRule {
  pattern: RegExp;
  panelHint: 'admin' | 'client';
  title: string;
  entityTypes: string[];
  recordGroupIndex?: number;
  parentEntityType?: string;
  parentRecordGroupIndex?: number;
  shiftGroupIndex?: number;
  includeChildren?: boolean;
  subtype?: string;
}

const AUDIT_ROUTE_RULES: RouteMappingRule[] = [
  // Subscriptions
  {
    pattern: /^\/subscriptions\/details\/(\d+)/,
    panelHint: 'admin',
    title: 'Subscription History',
    entityTypes: ['subscriptions'],
    recordGroupIndex: 1,
  },
  {
    pattern: /^\/subscriptions/,
    panelHint: 'admin',
    title: 'Subscriptions History',
    entityTypes: ['subscriptions'],
  },
  // Roles & Users (Admin)
  {
    pattern: /^\/roles/,
    panelHint: 'admin',
    title: 'Roles History',
    entityTypes: ['user_role'],
  },
  {
    pattern: /^\/users\/details\/(\d+)/,
    panelHint: 'admin',
    title: 'User History',
    entityTypes: ['mobile_users'],
    recordGroupIndex: 1,
  },
  {
    pattern: /^\/users/,
    panelHint: 'admin',
    title: 'Users History',
    entityTypes: ['mobile_users'],
  },
  // Industries (Admin)
  {
    pattern: /^\/industries\/details\/(\d+)/,
    panelHint: 'admin',
    title: 'Industry History',
    entityTypes: ['fuel_station'],
    recordGroupIndex: 1,
  },
  {
    pattern: /^\/industries/,
    panelHint: 'admin',
    title: 'Industries History',
    entityTypes: ['fuel_station'],
  },
  // Admin Customers / Invoices / Payments
  {
    pattern: /^\/customers\/invoices\/details\/(\d+)/,
    panelHint: 'admin',
    title: 'Customer Invoice History',
    entityTypes: ['account_move'],
    recordGroupIndex: 1,
  },
  {
    pattern: /^\/customers\/invoices/,
    panelHint: 'admin',
    title: 'Customer Invoices History',
    entityTypes: ['account_move'],
  },
  {
    pattern: /^\/customers\/payments\/details\/(\d+)/,
    panelHint: 'admin',
    title: 'Customer Payment History',
    entityTypes: ['account_payment', 'account_move_payment_rel'],
    recordGroupIndex: 1,
  },
  {
    pattern: /^\/customers\/payments/,
    panelHint: 'admin',
    title: 'Customer Payments History',
    entityTypes: ['account_payment'],
  },
  {
    pattern: /^\/customers\/(?:customers\/)?details\/(\d+)/,
    panelHint: 'admin',
    title: 'Customer History',
    entityTypes: ['mobile_users', 'customer_vehicle'],
    recordGroupIndex: 1,
  },
  {
    pattern: /^\/customers/,
    panelHint: 'admin',
    title: 'Customers History',
    entityTypes: ['mobile_users'],
  },
  // Admin Vendors / Bills / Payments
  {
    pattern: /^\/vendors\/bills\/details\/(\d+)/,
    panelHint: 'admin',
    title: 'Vendor Bill History',
    entityTypes: ['account_move'],
    recordGroupIndex: 1,
  },
  {
    pattern: /^\/vendors\/bills/,
    panelHint: 'admin',
    title: 'Vendor Bills History',
    entityTypes: ['account_move'],
  },
  {
    pattern: /^\/vendors\/payments\/details\/(\d+)/,
    panelHint: 'admin',
    title: 'Vendor Payment History',
    entityTypes: ['account_payment', 'account_move_payment_rel'],
    recordGroupIndex: 1,
  },
  {
    pattern: /^\/vendors\/payments/,
    panelHint: 'admin',
    title: 'Vendor Payments History',
    entityTypes: ['account_payment'],
  },
  {
    pattern: /^\/vendors\/(?:vendors\/)?details\/(\d+)/,
    panelHint: 'admin',
    title: 'Vendor History',
    entityTypes: ['mobile_users'],
    recordGroupIndex: 1,
  },
  {
    pattern: /^\/vendors/,
    panelHint: 'admin',
    title: 'Vendors History',
    entityTypes: ['mobile_users'],
  },
  // Admin Accounting & Reporting
  {
    pattern: /^\/accounting\/chart-of-accounts/,
    panelHint: 'admin',
    title: 'Chart of Accounts History',
    entityTypes: ['account_account', 'account_type'],
  },
  {
    pattern: /^\/accounting\/journal-entries\/details\/(\d+)/,
    panelHint: 'admin',
    title: 'Journal Entry History',
    entityTypes: ['account_move'],
    recordGroupIndex: 1,
  },
  {
    pattern: /^\/accounting\/journal-entries/,
    panelHint: 'admin',
    title: 'Journal Entries History',
    entityTypes: ['account_move'],
  },
  {
    pattern: /^\/admin-reporting\/partner-ledger/,
    panelHint: 'admin',
    title: 'Partner Ledger History',
    entityTypes: ['account_move', 'account_payment', 'account_full_reconcile'],
  },
  {
    pattern: /^\/admin-reporting\/balance-sheet/,
    panelHint: 'admin',
    title: 'Balance Sheet Accounting History',
    entityTypes: ['account_move', 'account_payment', 'account_account'],
  },
  {
    pattern: /^\/admin-reporting\/profit-and-loss/,
    panelHint: 'admin',
    title: 'Profit and Loss Accounting History',
    entityTypes: ['account_move', 'account_payment', 'account_account'],
  },
  // Master Data (Admin)
  {
    pattern: /^\/master-data\/fuel-company\/(\d+)/,
    panelHint: 'admin',
    title: 'Fuel Company History',
    entityTypes: ['fuel_company', 'fuel_company_machine', 'fuel_tank'],
    recordGroupIndex: 1,
  },
  {
    pattern: /^\/master-data\/fuel-company/,
    panelHint: 'admin',
    title: 'Fuel Companies History',
    entityTypes: ['fuel_company'],
  },
  {
    pattern: /^\/master-data\/company-tank\/(\d+)/,
    panelHint: 'admin',
    title: 'Company Tank History',
    entityTypes: ['fuel_tank', 'dip_measurement'],
    recordGroupIndex: 1,
  },
  {
    pattern: /^\/master-data\/company-tank/,
    panelHint: 'admin',
    title: 'Company Tanks History',
    entityTypes: ['fuel_tank', 'dip_measurement'],
  },
  {
    pattern: /^\/master-data\/company-machine/,
    panelHint: 'admin',
    title: 'Company Machines History',
    entityTypes: ['fuel_company_machine'],
  },
  {
    pattern: /^\/master-data\/machine-types/,
    panelHint: 'admin',
    title: 'Machine Types History',
    entityTypes: ['fuel_machine_type'],
  },
  {
    pattern: /^\/master-data\/country/,
    panelHint: 'admin',
    title: 'Countries History',
    entityTypes: ['fuelstation_country_master'],
  },
  {
    pattern: /^\/master-data\/states/,
    panelHint: 'admin',
    title: 'States History',
    entityTypes: ['fuelstation_state_master'],
  },
  {
    pattern: /^\/master-data\/cities/,
    panelHint: 'admin',
    title: 'Cities History',
    entityTypes: ['fuelstation_city_master'],
  },
  {
    pattern: /^\/master-data\/products/,
    panelHint: 'admin',
    title: 'System Products History',
    entityTypes: ['product_product'],
  },
  {
    pattern: /^\/master-data\/taxes/,
    panelHint: 'admin',
    title: 'Taxes History',
    entityTypes: ['account_tax'],
  },
  {
    pattern: /^\/master-data\/payment-methods/,
    panelHint: 'admin',
    title: 'Payment Methods History',
    entityTypes: ['payment_type'],
  },
  {
    pattern: /^\/master-data\/payment-terms/,
    panelHint: 'admin',
    title: 'Payment Terms History',
    entityTypes: ['account_payment_term'],
  },
  {
    pattern: /^\/master-data\/data-template/,
    panelHint: 'admin',
    title: 'Data Templates History',
    entityTypes: [
      'account_tax',
      'fuel_type',
      'product_product',
      'fuel_shift_type',
      'user_role',
      'payment_type',
      'account_account',
      'account_payment_term',
    ],
  },
  {
    pattern: /^\/master-data\/email-templates/,
    panelHint: 'admin',
    title: 'Email Templates History',
    entityTypes: ['email_template'],
  },
  // Admin Settings
  {
    pattern: /^\/settings\/mail-server-settings/,
    panelHint: 'admin',
    title: 'Mail Server Settings History',
    entityTypes: ['admin_outgoing_mail_server'],
  },
  {
    pattern: /^\/settings\/accounts/,
    panelHint: 'admin',
    title: 'Account Settings History',
    entityTypes: ['settings', 'account_account'],
  },
  {
    pattern: /^\/settings\/document-reporting/,
    panelHint: 'admin',
    title: 'Document Reporting History',
    entityTypes: ['legal_document', 'tax_report_type'],
  },
  {
    pattern: /^\/settings/,
    panelHint: 'admin',
    title: 'Settings History',
    entityTypes: ['settings'],
  },
  // Client Panel: Daily Operations & Shifts (specific per sub-screen & tab)
  {
    pattern: /^\/operation\/(\d+)\/shifts\/(\d+)\/overview/,
    panelHint: 'client',
    title: 'Shift Overview History',
    entityTypes: ['fuel_shift', 'fuel_shift_overview', 'filler_shift_rel'],
    recordGroupIndex: 2,
    includeChildren: false,
  },
  {
    pattern: /^\/operation\/(\d+)\/shifts\/(\d+)\/nozzles/,
    panelHint: 'client',
    title: 'Shift Nozzles History',
    entityTypes: ['fuel_shift_nozzle', 'fuel_shift_nozzle_reading', 'fuel_shift_nozzle_settlement'],
    parentEntityType: 'fuel_shift',
    parentRecordGroupIndex: 2,
  },
  {
    pattern: /^\/operation\/(\d+)\/shifts\/(\d+)\/transactions/,
    panelHint: 'client',
    title: 'Shift Transactions History',
    entityTypes: ['fuel_shift_transaction'],
    parentEntityType: 'fuel_shift',
    parentRecordGroupIndex: 2,
  },
  {
    pattern: /^\/operation\/(\d+)\/shifts\/(\d+)\/testfuel/,
    panelHint: 'client',
    title: 'Test Fuel History',
    entityTypes: ['fuelstation_nonrevenue'],
    parentEntityType: 'fuel_shift',
    parentRecordGroupIndex: 2,
    subtype: 'test_fuel',
  },
  {
    pattern: /^\/operation\/(\d+)\/shifts\/(\d+)\/selfuse/,
    panelHint: 'client',
    title: 'Self Use History',
    entityTypes: ['fuelstation_nonrevenue'],
    parentEntityType: 'fuel_shift',
    parentRecordGroupIndex: 2,
    subtype: 'self_use',
  },
  {
    pattern: /^\/operation\/(\d+)\/shifts\/(\d+)\/browser/,
    panelHint: 'client',
    title: 'Shift Browser History',
    entityTypes: [
      'fuel_browser',
      'fuel_browser_day',
      'fuel_browser_sale',
      'fuel_browser_sales',
      'fuel_browser_payment_history',
      'fuel_browser_transfer',
    ],
    shiftGroupIndex: 2,
  },
  {
    pattern: /^\/operation\/(\d+)\/shifts\/(\d+)\/products/,
    panelHint: 'client',
    title: 'Shift Product Sales History',
    entityTypes: ['fuel_shift_product_sale', 'fuel_shift_product_sale_payment_history'],
    parentEntityType: 'fuel_shift',
    parentRecordGroupIndex: 2,
  },
  {
    pattern: /^\/operation\/(\d+)\/shifts\/(\d+)\/invoices/,
    panelHint: 'client',
    title: 'Shift Invoices History',
    entityTypes: ['account_move', 'account_move_line', 'account_move_split'],
    shiftGroupIndex: 2,
  },
  {
    pattern: /^\/operation\/(\d+)\/shifts\/(\d+)\/cashhandover/,
    panelHint: 'client',
    title: 'Cash Handover History',
    entityTypes: ['fuel_shift_handover'],
    parentEntityType: 'fuel_shift',
    parentRecordGroupIndex: 2,
  },
  {
    pattern: /^\/operation\/\d+\/shifts\/(\d+)/,
    panelHint: 'client',
    title: 'Shift History',
    entityTypes: ['fuel_shift', 'fuel_shift_overview', 'filler_shift_rel'],
    recordGroupIndex: 1,
    includeChildren: false,
  },
  {
    pattern: /^\/operation\/(\d+)\/prices/,
    panelHint: 'client',
    title: 'Daily Fuel Prices History',
    entityTypes: ['fuelstation_daily_price'],
    parentEntityType: 'daily_operation',
    parentRecordGroupIndex: 1,
  },
  {
    pattern: /^\/operation\/(\d+)\/nozzles/,
    panelHint: 'client',
    title: 'Nozzle Readings History',
    entityTypes: ['fuelstation_nozzle_reading'],
    parentEntityType: 'daily_operation',
    parentRecordGroupIndex: 1,
  },
  {
    pattern: /^\/operation\/(\d+)\/dips/,
    panelHint: 'client',
    title: 'Tank Dip Readings History',
    entityTypes: ['fuelstation_dip_measurement'],
    parentEntityType: 'daily_operation',
    parentRecordGroupIndex: 1,
  },
  {
    pattern: /^\/operation\/(\d+)\/density/,
    panelHint: 'client',
    title: 'Density Readings History',
    entityTypes: ['fuel_station_tank_density'],
    parentEntityType: 'daily_operation',
    parentRecordGroupIndex: 1,
  },
  {
    pattern: /^\/operation\/(\d+)\/trucks/,
    panelHint: 'client',
    title: 'Incoming Trucks History',
    entityTypes: ['incoming_truck'],
    parentEntityType: 'daily_operation',
    parentRecordGroupIndex: 1,
  },
  {
    pattern: /^\/operation\/(\d+)\/tank-operations/,
    panelHint: 'client',
    title: 'Tank Operations History',
    entityTypes: ['fuelstation_dip_measurement', 'fuel_station_tank_density', 'incoming_truck'],
    parentEntityType: 'daily_operation',
    parentRecordGroupIndex: 1,
  },
  {
    pattern: /^\/operation\/(\d+)\/shifts/,
    panelHint: 'client',
    title: 'Shifts History',
    entityTypes: ['fuel_shift', 'filler_shift_rel'],
    parentEntityType: 'daily_operation',
    parentRecordGroupIndex: 1,
  },
  {
    pattern: /^\/operation\/(\d+)/,
    panelHint: 'client',
    title: 'Daily Operation History',
    entityTypes: ['daily_operation'],
    recordGroupIndex: 1,
    includeChildren: false,
  },
  {
    pattern: /^\/operation/,
    panelHint: 'client',
    title: 'Daily Operations History',
    entityTypes: ['daily_operation'],
  },
  // Client Panel: Station Layout
  {
    pattern: /^\/station-layout/,
    panelHint: 'client',
    title: 'Station Layout History',
    entityTypes: [
      'fuelstation_layout',
      'fuelstation_layout_boxes',
      'fuel_station_tank',
      'fuel_station_machine_point',
      'machine_nozzle',
    ],
  },
  // Client Panel: Products & Stock
  {
    pattern: /^\/products\/fuel/,
    panelHint: 'client',
    title: 'Fuel Types History',
    entityTypes: ['fuel_type', 'product_product'],
  },
  {
    pattern: /^\/products/,
    panelHint: 'client',
    title: 'Products History',
    entityTypes: ['product_product', 'fuelstation_product'],
  },
  // Client Panel: Configuration
  {
    pattern: /^\/configuration\/shift-type/,
    panelHint: 'client',
    title: 'Shift Types History',
    entityTypes: ['fuel_shift_type', 'fuel_station_shift_type'],
  },
  {
    pattern: /^\/configuration\/payment-methods\/details\/(\d+)/,
    panelHint: 'client',
    title: 'Payment Method History',
    entityTypes: ['payment_type'],
    recordGroupIndex: 1,
  },
  {
    pattern: /^\/configuration\/payment-methods/,
    panelHint: 'client',
    title: 'Payment Methods History',
    entityTypes: ['payment_type'],
  },
  {
    pattern: /^\/configuration\/client-taxes/,
    panelHint: 'client',
    title: 'Taxes History',
    entityTypes: ['account_tax', 'product_tax_rel'],
  },
  {
    pattern: /^\/configuration\/report/,
    panelHint: 'client',
    title: 'Report Configuration History',
    entityTypes: ['settings', 'tax_report_type'],
  },
  {
    pattern: /^\/configuration\/accounts/,
    panelHint: 'client',
    title: 'Account Configuration History',
    entityTypes: ['settings', 'account_account'],
  },
  {
    pattern: /^\/configuration\/payment-terms/,
    panelHint: 'client',
    title: 'Payment Terms History',
    entityTypes: ['account_payment_term'],
  },
  // Client Panel: Browsers & Vehicles
  {
    pattern: /^\/browsers\/details\/(\d+)\/transfers/,
    panelHint: 'client',
    title: 'Browser Transfers History',
    entityTypes: ['fuel_browser_transfer'],
    parentEntityType: 'fuel_browser',
    parentRecordGroupIndex: 1,
  },
  {
    pattern: /^\/browsers\/details\/(\d+)\/debit/,
    panelHint: 'client',
    title: 'Browser Debit Sales History',
    entityTypes: ['fuel_browser_sale', 'fuel_browser_sales', 'fuel_browser_payment_history'],
    parentEntityType: 'fuel_browser',
    parentRecordGroupIndex: 1,
    subtype: 'debit',
  },
  {
    pattern: /^\/browsers\/details\/(\d+)\/public/,
    panelHint: 'client',
    title: 'Browser Public Sales History',
    entityTypes: ['fuel_browser_sale', 'fuel_browser_sales', 'fuel_browser_payment_history'],
    parentEntityType: 'fuel_browser',
    parentRecordGroupIndex: 1,
    subtype: 'public',
  },
  {
    pattern: /^\/browsers\/details\/(\d+)\/selfuse/,
    panelHint: 'client',
    title: 'Browser Self Use History',
    entityTypes: ['fuel_browser_sale', 'fuel_browser_sales', 'fuel_browser_payment_history'],
    parentEntityType: 'fuel_browser',
    parentRecordGroupIndex: 1,
    subtype: 'self_use',
  },
  {
    pattern: /^\/browsers\/details\/(\d+)\/cashhandover/,
    panelHint: 'client',
    title: 'Browser Cash Handover History',
    entityTypes: ['fuel_shift_handover'],
    parentEntityType: 'fuel_browser',
    parentRecordGroupIndex: 1,
  },
  {
    pattern: /^\/browsers\/details\/(\d+)(?:\/overview)?/,
    panelHint: 'client',
    title: 'Browser Trip History',
    entityTypes: ['fuel_browser', 'fuel_browser_day'],
    recordGroupIndex: 1,
    includeChildren: false,
  },
  {
    pattern: /^\/browsers\/vehicles/,
    panelHint: 'client',
    title: 'Browser Vehicles History',
    entityTypes: ['fuel_browser_vehicle', 'customer_vehicle'],
  },
  {
    pattern: /^\/browsers/,
    panelHint: 'client',
    title: 'Browser Operations History',
    entityTypes: [
      'fuel_browser',
      'fuel_browser_day',
      'fuel_browser_sale',
      'fuel_browser_sales',
      'fuel_browser_payment_history',
      'fuel_browser_transfer',
    ],
  },
  // Client Panel: Reporting
  {
    pattern: /^\/reporting\/vat-statement\/(\d+)\/closing-entry\/(\d+)/,
    panelHint: 'client',
    title: 'VAT Closing Entry History',
    entityTypes: ['account_move'],
    recordGroupIndex: 2,
  },
  {
    pattern: /^\/reporting\/vat-statement\/(\d+)\/refunds/,
    panelHint: 'client',
    title: 'VAT Refunds History',
    entityTypes: ['account_move', 'account_payment'],
  },
  {
    pattern: /^\/reporting\/vat-statement\/(\d+)/,
    panelHint: 'client',
    title: 'VAT Statement History',
    entityTypes: ['vat_statement', 'vat_ledger', 'tax_statement'],
    recordGroupIndex: 1,
  },
  {
    pattern: /^\/reporting\/vat-statements/,
    panelHint: 'client',
    title: 'VAT Statements History',
    entityTypes: ['vat_statement', 'vat_ledger', 'tax_statement'],
  },
  {
    pattern: /^\/reporting\/vat/,
    panelHint: 'client',
    title: 'VAT Reporting History',
    entityTypes: ['vat_statement', 'vat_ledger'],
  },
  {
    pattern: /^\/reporting\/gst-statement\/(\d+)\/closing-entry\/(\d+)/,
    panelHint: 'client',
    title: 'GST Closing Entry History',
    entityTypes: ['account_move'],
    recordGroupIndex: 2,
  },
  {
    pattern: /^\/reporting\/gst-statement\/(\d+)\/refunds/,
    panelHint: 'client',
    title: 'GST Refunds History',
    entityTypes: ['account_move', 'account_payment'],
  },
  {
    pattern: /^\/reporting\/gst-statement\/(\d+)/,
    panelHint: 'client',
    title: 'GST Statement History',
    entityTypes: ['tax_statement'],
    recordGroupIndex: 1,
  },
  {
    pattern: /^\/reporting\/gst-statements/,
    panelHint: 'client',
    title: 'GST Statements History',
    entityTypes: ['tax_statement'],
  },
  {
    pattern: /^\/reporting\/gst/,
    panelHint: 'client',
    title: 'GST Reporting History',
    entityTypes: ['tax_statement'],
  },
  {
    pattern: /^\/reporting\/partner-ledger/,
    panelHint: 'client',
    title: 'Partner Ledger History',
    entityTypes: ['account_move', 'account_payment', 'account_full_reconcile'],
  },
  {
    pattern: /^\/reporting\/balance-sheet/,
    panelHint: 'client',
    title: 'Balance Sheet Accounting History',
    entityTypes: ['account_move', 'account_payment', 'account_account'],
  },
  {
    pattern: /^\/reporting\/profit-and-loss/,
    panelHint: 'client',
    title: 'Profit and Loss Accounting History',
    entityTypes: ['account_move', 'account_payment', 'account_account'],
  },
  {
    pattern: /^\/reporting\/cash-flow-statement/,
    panelHint: 'client',
    title: 'Cash Flow Statement Accounting History',
    entityTypes: ['account_move', 'account_payment', 'account_account'],
  },
  {
    pattern: /^\/reporting\/dssr/,
    panelHint: 'client',
    title: 'DSSR History',
    entityTypes: ['daily_operation', 'fuel_shift', 'fuel_shift_nozzle_reading', 'fuelstation_dip_measurement'],
  },
  {
    pattern: /^\/reporting\/sales/,
    panelHint: 'client',
    title: 'Sales Report History',
    entityTypes: ['account_move', 'fuel_shift_product_sale', 'fuel_browser_sale', 'fuel_browser_sales'],
  },
  // Client Panel: Accounting
  {
    pattern: /^\/client-accounting\/chart-of-accounts/,
    panelHint: 'client',
    title: 'Chart of Accounts History',
    entityTypes: ['account_account'],
  },
  {
    pattern: /^\/client-accounting\/journal-entries\/details\/(\d+)/,
    panelHint: 'client',
    title: 'Journal Entry History',
    entityTypes: ['account_move'],
    recordGroupIndex: 1,
  },
  {
    pattern: /^\/client-accounting\/journal-entries/,
    panelHint: 'client',
    title: 'Journal Entries History',
    entityTypes: ['account_move'],
  },
  {
    pattern: /^\/client-accounting\/internal-transfers\/details\/(\d+)/,
    panelHint: 'client',
    title: 'Internal Transfer History',
    entityTypes: ['account_payment'],
    recordGroupIndex: 1,
  },
  {
    pattern: /^\/client-accounting\/internal-transfers/,
    panelHint: 'client',
    title: 'Internal Transfers History',
    entityTypes: ['account_payment'],
  },
  // Client Panel: Roles & Users
  {
    pattern: /^\/client-roles\/(?:details|edit)\/(\d+)/,
    panelHint: 'client',
    title: 'Role History',
    entityTypes: ['user_role'],
    recordGroupIndex: 1,
  },
  {
    pattern: /^\/client-roles/,
    panelHint: 'client',
    title: 'Client Roles History',
    entityTypes: ['user_role'],
  },
  {
    pattern: /^\/client-users\/details\/(\d+)/,
    panelHint: 'client',
    title: 'User History',
    entityTypes: ['mobile_users', 'mobile_users_fuel_station_rel'],
    recordGroupIndex: 1,
  },
  {
    pattern: /^\/client-users/,
    panelHint: 'client',
    title: 'Users History',
    entityTypes: ['mobile_users', 'mobile_users_fuel_station_rel'],
  },
  // Client Panel: Vendors & Bills
  {
    pattern: /^\/client-vendor\/bills\/details\/(\d+)/,
    panelHint: 'client',
    title: 'Vendor Bill History',
    entityTypes: ['account_move'],
    recordGroupIndex: 1,
  },
  {
    pattern: /^\/client-vendor\/bills/,
    panelHint: 'client',
    title: 'Vendor Bills History',
    entityTypes: ['account_move'],
  },
  {
    pattern: /^\/client-vendor\/payments\/details\/(\d+)/,
    panelHint: 'client',
    title: 'Vendor Payment History',
    entityTypes: ['account_payment', 'account_move_payment_rel'],
    recordGroupIndex: 1,
  },
  {
    pattern: /^\/client-vendor\/payments/,
    panelHint: 'client',
    title: 'Vendor Payments History',
    entityTypes: ['account_payment'],
  },
  {
    pattern: /^\/client-vendor\/vendors\/details\/(\d+)/,
    panelHint: 'client',
    title: 'Vendor History',
    entityTypes: ['mobile_users'],
    recordGroupIndex: 1,
  },
  {
    pattern: /^\/client-vendor/,
    panelHint: 'client',
    title: 'Vendors History',
    entityTypes: ['mobile_users'],
  },
  // Client Panel: Customers & Invoices
  {
    pattern: /^\/client-customers\/invoices\/split\/(\d+)/,
    panelHint: 'client',
    title: 'Split Invoice History',
    entityTypes: ['account_move_split', 'account_move'],
    recordGroupIndex: 1,
  },
  {
    pattern: /^\/client-customers\/invoices\/details\/(\d+)/,
    panelHint: 'client',
    title: 'Customer Invoice History',
    entityTypes: ['account_move'],
    recordGroupIndex: 1,
  },
  {
    pattern: /^\/client-customers\/invoices/,
    panelHint: 'client',
    title: 'Customer Invoices History',
    entityTypes: ['account_move'],
  },
  {
    pattern: /^\/client-customers\/payments\/details\/(\d+)/,
    panelHint: 'client',
    title: 'Customer Payment History',
    entityTypes: ['account_payment', 'account_move_payment_rel'],
    recordGroupIndex: 1,
  },
  {
    pattern: /^\/client-customers\/payments/,
    panelHint: 'client',
    title: 'Customer Payments History',
    entityTypes: ['account_payment'],
  },
  {
    pattern: /^\/client-customers\/customers\/details\/(\d+)/,
    panelHint: 'client',
    title: 'Customer History',
    entityTypes: ['mobile_users', 'customer_vehicle'],
    recordGroupIndex: 1,
  },
  {
    pattern: /^\/client-customers/,
    panelHint: 'client',
    title: 'Customers History',
    entityTypes: ['mobile_users'],
  },
  // Profile
  {
    pattern: /^\/profile/,
    panelHint: 'client',
    title: 'Profile History',
    entityTypes: ['mobile_users'],
  },
];

@Injectable({ providedIn: 'root' })
export class AuditLogService {
  private readonly http = inject(HttpClient);

  getAuditLogs(params: AuditLogQueryParams): Observable<AuditLogListResponse> {
    let httpParams = new HttpParams();
    if (params.entityTypes && params.entityTypes.length > 0) {
      httpParams = httpParams.set('entity_types', params.entityTypes.join(','));
    }
    if (params.recordId !== null && params.recordId !== undefined && params.recordId > 0) {
      httpParams = httpParams.set('record_id', String(params.recordId));
    }
    if (params.parentEntityType?.trim()) {
      httpParams = httpParams.set('parent_entity_type', params.parentEntityType.trim());
    }
    if (params.parentRecordId !== null && params.parentRecordId !== undefined && params.parentRecordId > 0) {
      httpParams = httpParams.set('parent_record_id', String(params.parentRecordId));
    }
    if (params.shiftId !== null && params.shiftId !== undefined && params.shiftId > 0) {
      httpParams = httpParams.set('shift_id', String(params.shiftId));
    }
    if (params.includeChildren === false) {
      httpParams = httpParams.set('include_children', 'false');
    }
    if (params.subtype?.trim()) {
      httpParams = httpParams.set('subtype', params.subtype.trim());
    }
    if (params.action && params.action !== 'ALL') {
      httpParams = httpParams.set('action', params.action);
    }
    if (params.panelType) {
      httpParams = httpParams.set('panel_type', params.panelType);
    }
    if (params.viewerPanel) {
      httpParams = httpParams.set('viewer_panel', params.viewerPanel);
    }
    if (params.fuelStationId !== null && params.fuelStationId !== undefined && params.fuelStationId > 0) {
      httpParams = httpParams.set('industry_id', String(params.fuelStationId));
    }
    if (params.search?.trim()) {
      httpParams = httpParams.set('search', params.search.trim());
    }
    if (params.startDate) {
      httpParams = httpParams.set('start_date', params.startDate);
    }
    if (params.endDate) {
      httpParams = httpParams.set('end_date', params.endDate);
    }
    httpParams = httpParams.set('page', String(params.page ?? 1));
    httpParams = httpParams.set('limit', String(params.limit ?? 20));

    return this.http.get<AuditLogListResponse>(`${environment.endpointUrl}audit-logs/list`, {
      params: httpParams,
    });
  }

  resolveOperationSubscreen(
    operationId: number | string | null | undefined,
    tab?: string | null,
    shiftId?: number | string | null | undefined,
    shiftTab?: string | null,
  ): AuditRouteResolution {
    const opNum = Number(operationId);
    const shiftNum = Number(shiftId);
    if (Number.isFinite(opNum) && opNum > 0 && Number.isFinite(shiftNum) && shiftNum > 0) {
      const cleanShiftTab = String(shiftTab || 'overview').trim().toLowerCase();
      return this.resolveFromUrl(`/operation/${opNum}/shifts/${shiftNum}/${cleanShiftTab}`);
    }
    if (Number.isFinite(opNum) && opNum > 0) {
      const cleanTab = String(tab || '').trim().toLowerCase();
      return this.resolveFromUrl(cleanTab ? `/operation/${opNum}/${cleanTab}` : `/operation/${opNum}`);
    }
    return this.resolveFromUrl('/operation');
  }

  resolveBrowserSubscreen(
    browserId: number | string | null | undefined,
    tab?: string | null,
  ): AuditRouteResolution {
    const idNum = Number(browserId);
    if (Number.isFinite(idNum) && idNum > 0) {
      const cleanTab = String(tab || 'overview').trim().toLowerCase();
      return this.resolveFromUrl(`/browsers/details/${idNum}/${cleanTab}`);
    }
    return this.resolveFromUrl('/browsers');
  }

  resolveFromUrl(url: string): AuditRouteResolution {
    const cleanUrl = (url || '/').split('?')[0].split('#')[0];
    for (const rule of AUDIT_ROUTE_RULES) {
      const match = cleanUrl.match(rule.pattern);
      if (match) {
        const recordId =
          rule.recordGroupIndex && match[rule.recordGroupIndex]
            ? Number(match[rule.recordGroupIndex])
            : null;
        const parentRecordId =
          rule.parentRecordGroupIndex && match[rule.parentRecordGroupIndex]
            ? Number(match[rule.parentRecordGroupIndex])
            : null;
        const shiftId =
          rule.shiftGroupIndex && match[rule.shiftGroupIndex]
            ? Number(match[rule.shiftGroupIndex])
            : null;
        return {
          title: rule.title,
          entityTypes: rule.entityTypes,
          recordId: recordId && Number.isFinite(recordId) ? recordId : null,
          parentEntityType: rule.parentEntityType ?? null,
          parentRecordId: parentRecordId && Number.isFinite(parentRecordId) ? parentRecordId : null,
          shiftId: shiftId && Number.isFinite(shiftId) ? shiftId : null,
          includeChildren: rule.includeChildren ?? true,
          subtype: rule.subtype ?? null,
          panelHint: rule.panelHint,
        };
      }
    }
    return {
      title: 'Audit History',
      entityTypes: [],
      recordId: null,
      parentEntityType: null,
      parentRecordId: null,
      shiftId: null,
      includeChildren: true,
      subtype: null,
      panelHint: 'client',
    };
  }

  resolveEntryRoute(entry: AuditLogEntry, viewerPanel: 'admin' | 'client'): string | null {
    return this.resolveEntryNavigation(entry, viewerPanel)?.url ?? null;
  }

  resolveEntryNavigation(
    entry: AuditLogEntry,
    viewerPanel: 'admin' | 'client',
  ): AuditEntryNavigationTarget | null {
    const rawEntity = (entry.entity_type || '').trim().toLowerCase();
    const parentEntity = (entry.parent_entity_type || '').trim().toLowerCase();
    const hasValidParent = Boolean(parentEntity && Number(entry.parent_record_id) > 0);
    const entity = hasValidParent ? parentEntity : rawEntity;
    const targetId = Number(hasValidParent ? entry.parent_record_id : (entry.record_id ?? 0));
    const meta = entry.record_meta || {};
    const isClient = viewerPanel === 'client';

    if (entity === 'subscriptions') {
      return { url: targetId > 0 ? `/subscriptions/details/${targetId}` : '/subscriptions' };
    }
    if (entity === 'fuel_station') {
      if (rawEntity === 'fuel_station_shift_type' && isClient) {
        return { url: '/configuration/shift-type' };
      }
      if (isClient) return { url: '/operation' };
      return { url: targetId > 0 ? `/industries/details/${targetId}` : '/industries' };
    }
    if (entity === 'user_role') {
      if (isClient) {
        return { url: targetId > 0 ? `/client-roles/details/${targetId}` : '/client-roles' };
      }
      return { url: '/roles' };
    }
    if (entity === 'mobile_users' || entity === 'mobile_users_fuel_station_rel' || entity === 'customer_vehicle') {
      const resolvedUserId = Number(
        (hasValidParent && parentEntity === 'mobile_users' ? entry.parent_record_id : undefined) ??
          meta.customer_id ??
          meta.mobile_user_id ??
          (rawEntity === 'mobile_users' ? targetId : 0),
      );
      const subtype = (meta.subtype || (rawEntity === 'customer_vehicle' ? 'customer' : '')).toLowerCase();
      if (isClient) {
        if (subtype === 'customer') {
          return {
            url: resolvedUserId > 0 ? `/client-customers/customers/details/${resolvedUserId}` : '/client-customers',
          };
        }
        if (subtype === 'vendor') {
          return { url: resolvedUserId > 0 ? `/client-vendor/vendors/details/${resolvedUserId}` : '/client-vendor' };
        }
        return { url: '/client-users' };
      }
      if (subtype === 'customer') {
        return { url: resolvedUserId > 0 ? `/customers/customers/details/${resolvedUserId}` : '/customers' };
      }
      if (subtype === 'vendor') {
        return { url: resolvedUserId > 0 ? `/vendors/vendors/details/${resolvedUserId}` : '/vendors' };
      }
      return { url: resolvedUserId > 0 ? `/users/details/${resolvedUserId}` : '/users' };
    }
    if (entity === 'account_move') {
      const subtype = (meta.subtype || '').toLowerCase();
      if (rawEntity === 'account_move_split' && entry.record_id > 0) {
        return { url: `/client-customers/invoices/split/${entry.record_id}` };
      }
      if (isClient) {
        if (subtype === 'bill') {
          return { url: targetId > 0 ? `/client-vendor/bills/details/${targetId}` : '/client-vendor/bills' };
        }
        if (subtype === 'entry') {
          return {
            url:
              targetId > 0
                ? `/client-accounting/journal-entries/details/${targetId}`
                : '/client-accounting/journal-entries',
          };
        }
        return { url: targetId > 0 ? `/client-customers/invoices/details/${targetId}` : '/client-customers/invoices' };
      }
      if (subtype === 'bill') {
        return { url: targetId > 0 ? `/vendors/bills/details/${targetId}` : '/vendors/bills' };
      }
      if (subtype === 'entry') {
        return {
          url: targetId > 0 ? `/accounting/journal-entries/details/${targetId}` : '/accounting/journal-entries',
        };
      }
      return { url: targetId > 0 ? `/customers/invoices/details/${targetId}` : '/customers/invoices' };
    }
    if (entity === 'account_payment') {
      const subtype = (meta.subtype || '').toLowerCase();
      if (subtype === 'transfer') {
        return {
          url:
            targetId > 0
              ? `/client-accounting/internal-transfers/details/${targetId}`
              : '/client-accounting/internal-transfers',
        };
      }
      if (isClient) {
        if (subtype === 'vendor') {
          return { url: targetId > 0 ? `/client-vendor/payments/details/${targetId}` : '/client-vendor/payments' };
        }
        return { url: targetId > 0 ? `/client-customers/payments/details/${targetId}` : '/client-customers/payments' };
      }
      if (subtype === 'vendor') {
        return { url: targetId > 0 ? `/vendors/payments/details/${targetId}` : '/vendors/payments' };
      }
      return { url: targetId > 0 ? `/customers/payments/details/${targetId}` : '/customers/payments' };
    }
    if (rawEntity === 'fuel_shift' || entity === 'fuel_shift' || rawEntity === 'fuelstation_nonrevenue') {
      const shiftId = Number(
        (rawEntity === 'fuel_shift' ? entry.record_id : undefined) ??
          (hasValidParent && parentEntity === 'fuel_shift' ? entry.parent_record_id : undefined) ??
          meta.shift_id ??
          0,
      );
      const opId = Number(
        (hasValidParent && parentEntity === 'daily_operation' ? entry.parent_record_id : undefined) ??
          meta.daily_operation_id ??
          0,
      );
      const shiftTabByEntity: Record<string, string> = {
        fuel_shift_nozzle: 'nozzles',
        fuel_shift_nozzle_reading: 'nozzles',
        fuel_shift_nozzle_settlement: 'nozzles',
        fuel_shift_transaction: 'transactions',
        fuel_shift_product_sale: 'products',
        fuel_shift_product_sale_payment_history: 'products',
        fuel_shift_handover: 'cashhandover',
        fuelstation_nonrevenue: 'testfuel',
      };
      const shiftTab = shiftTabByEntity[rawEntity];
      if (opId > 0 && shiftId > 0) {
        return { url: shiftTab ? `/operation/${opId}/shifts/${shiftId}/${shiftTab}` : `/operation/${opId}/shifts/${shiftId}` };
      }
      if (opId > 0) {
        return { url: `/operation/${opId}/shifts` };
      }
      return { url: '/operation' };
    }
    if (
      entity === 'daily_operation' ||
      rawEntity === 'fuelstation_daily_price' ||
      rawEntity === 'fuelstation_dip_measurement' ||
      rawEntity === 'fuel_station_tank_density' ||
      rawEntity === 'fuelstation_nozzle_reading' ||
      rawEntity === 'incoming_truck'
    ) {
      const opId = Number(
        (hasValidParent && parentEntity === 'daily_operation' ? entry.parent_record_id : undefined) ??
          meta.daily_operation_id ??
          (rawEntity === 'daily_operation' ? targetId : 0),
      );
      const opTabByEntity: Record<string, string> = {
        fuelstation_daily_price: 'prices',
        fuelstation_nozzle_reading: 'nozzles',
        fuelstation_dip_measurement: 'dips',
        fuel_station_tank_density: 'density',
        incoming_truck: 'trucks',
      };
      const opTab = opTabByEntity[rawEntity];
      if (opId > 0) {
        return { url: opTab ? `/operation/${opId}/${opTab}` : `/operation/${opId}` };
      }
      return { url: '/operation' };
    }
    if (entity === 'fuel_company' || rawEntity === 'fuel_company_machine') {
      const companyId = Number(
        (hasValidParent && parentEntity === 'fuel_company' ? entry.parent_record_id : undefined) ??
          meta.fuel_company_id ??
          (rawEntity === 'fuel_company' ? targetId : 0),
      );
      return { url: companyId > 0 ? `/master-data/fuel-company/${companyId}` : '/master-data/fuel-company' };
    }
    if (entity === 'fuel_tank' || rawEntity === 'dip_measurement') {
      const tankId = Number(
        (hasValidParent && parentEntity === 'fuel_tank' ? entry.parent_record_id : undefined) ??
          meta.fuel_tank_id ??
          (rawEntity === 'fuel_tank' ? targetId : 0),
      );
      return { url: tankId > 0 ? `/master-data/company-tank/${tankId}` : '/master-data/company-tank' };
    }
    if (entity === 'payment_type') {
      if (isClient) {
        return { url: targetId > 0 ? `/configuration/payment-methods/details/${targetId}` : '/configuration/payment-methods' };
      }
      return { url: '/master-data/payment-methods' };
    }
    if (entity === 'vat_statement') {
      return { url: targetId > 0 ? `/reporting/vat-statement/${targetId}` : '/reporting/vat-statements' };
    }
    if (entity === 'tax_statement') {
      return { url: targetId > 0 ? `/reporting/gst-statement/${targetId}` : '/reporting/gst-statements' };
    }
    if (entity === 'fuel_station_product_stock') {
      const prodId = Number(meta.product_id || 0);
      return { url: prodId > 0 ? `/products/stock-moves/${prodId}` : '/products/list' };
    }
    if (entity === 'product_product' || entity === 'fuelstation_product') {
      return { url: isClient ? '/products/list' : '/master-data/products' };
    }
    if (
      entity === 'fuelstation_layout' ||
      entity === 'fuelstation_layout_boxes' ||
      entity === 'fuel_station_tank' ||
      entity === 'fuel_station_machine_point' ||
      entity === 'machine_nozzle'
    ) {
      return { url: '/station-layout' };
    }
    if (entity === 'fuel_browser') {
      const browserId = Number(meta.browser_id ?? targetId ?? 0);
      const browserTitle = String(meta.browser_title || meta.label || entry.record_label || '').trim();
      if (browserId > 0) {
        const resolvedTitle = browserTitle || `Browser ${browserId}`;
        return {
          url: '/browsers/browser',
          queryParams: { browserId, browserTitle: resolvedTitle },
          state: { browserId, browserTitle: resolvedTitle },
        };
      }
      return { url: '/browsers/browser' };
    }
    if (entity === 'fuel_browser_vehicle') {
      const vehicleId = Number(meta.vehicle_id ?? targetId ?? 0);
      const vehicleName = String(meta.vehicle_name || meta.label || entry.record_label || '').trim();
      const vehicleNumber = String(meta.vehicle_number || '').trim();
      const vehicleCapacity = Number(meta.vehicle_capacity || 0);
      if (vehicleId > 0) {
        const queryParams: Record<string, string | number> = { vehicleId };
        if (vehicleName) queryParams['vehicleName'] = vehicleName;
        if (vehicleNumber) queryParams['vehicleNumber'] = vehicleNumber;
        if (vehicleCapacity > 0) queryParams['vehicleCapacity'] = vehicleCapacity;
        return {
          url: '/browsers/vehicles',
          queryParams,
          state: { vehicleId, vehicleName, vehicleNumber, vehicleCapacity },
        };
      }
      return { url: '/browsers/vehicles' };
    }
    if (entity === 'settings') {
      return { url: isClient ? '/configuration/accounts' : '/settings/general-settings' };
    }
    return null;
  }
}

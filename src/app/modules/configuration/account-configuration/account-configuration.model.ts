export interface ClientAccountSettingsData {
  industry_id?: number;
  default_sales_account_id: number | null;
  default_sales_account_name?: string | null;
  default_sales_account_code?: string | null;
  default_purchase_account_id: number | null;
  default_purchase_account_name?: string | null;
  default_purchase_account_code?: string | null;
  default_account_receivable_id: number | null;
  default_account_receivable_name?: string | null;
  default_account_receivable_code?: string | null;
  default_account_payable_id: number | null;
  default_account_payable_name?: string | null;
  default_account_payable_code?: string | null;
  default_account_tax_received_id: number | null;
  default_account_tax_received_name?: string | null;
  default_account_tax_received_code?: string | null;
  default_account_tax_paid_id: number | null;
  default_account_tax_paid_name?: string | null;
  default_account_tax_paid_code?: string | null;
  default_payment_account_id: number | null;
  default_payment_account_name?: string | null;
  default_payment_account_code?: string | null;
  default_inventory_account_id: number | null;
  default_inventory_account_name?: string | null;
  default_inventory_account_code?: string | null;
  default_cogs_account_id: number | null;
  default_cogs_account_name?: string | null;
  default_cogs_account_code?: string | null;
}

export interface GetClientAccountSettingsResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: ClientAccountSettingsData & { record?: ClientAccountSettingsData };
}

export interface EditClientAccountSettingsPayload {
  default_sales_account_id?: number | null;
  default_purchase_account_id?: number | null;
  default_account_receivable_id?: number | null;
  default_account_payable_id?: number | null;
  default_account_tax_received_id?: number | null;
  default_account_tax_paid_id?: number | null;
  default_payment_account_id?: number | null;
  default_inventory_account_id?: number | null;
  default_cogs_account_id?: number | null;
}

export interface EditClientAccountSettingsResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: unknown;
}

export interface ClientAccountDropdownItem {
  id: number;
  code: string;
  name: string;
  account_type_id: number;
  account_type_name: string;
  industry_id?: number;
}

export interface GetClientAccountDropdownResponse {
  code: number;
  status: boolean;
  message?: string;
  data: ClientAccountDropdownItem[];
}

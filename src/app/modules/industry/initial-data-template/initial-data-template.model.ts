import { ClientUserRoleModuleGroup } from '../../../modules/client-roles/client-roles.model';

export type InitialDataTemplateTab =
  | 'tax'
  | 'fuel'
  | 'products'
  | 'shift-types'
  | 'roles'
  | 'payment-types'
  | 'chart-of-accounts'
  | 'payment-terms';

export interface InitialDataTemplateSideTab {
  id: InitialDataTemplateTab;
  label: string;
  icon: string;
}

export interface InitialTax {
  id: number;
  name: string;
  type_id: number;
  type_name: string;
  percentage: number;
  is_active: boolean;
  is_vat: boolean;
  min_unit_tax?: number | null;
}

export interface InitialFuelType {
  id: number;
  name: string;
  unit_id: number | null;
  is_cng?: boolean;
  color_code: string | null;
  sales_tax_ids: number[];
  purchase_tax_ids: number[];
}

export interface InitialProduct {
  id: number;
  name: string;
  price: number;
  color_code: string | null;
  sales_tax_ids: number[];
  purchase_tax_ids: number[];
  available_quantity: number;
}

export interface InitialShiftType {
  id: number;
  name: string;
  start_time: string;
  end_time: string;
}

export interface InitialPaymentType {
  id: number;
  name: string;
  type_id: number;
  type_name?: string | null;
  type_code?: string | null;
  is_cash?: boolean;
}

export interface InitialAccount {
  id: number;
  code: string;
  name: string;
  account_type_id: number;
  account_type_name?: string;
  industry_id?: number | null;
  is_default_account_in_use?: boolean;
}

export interface InitialPaymentTerm {
  id: number;
  name: string;
  days: number;
}

export type InitialRole = {
  id: number;
  name: string;
  is_template?: boolean;
} & Record<string, string | number | boolean | null | undefined>;

export interface InitialDataTemplateData {
  roles: InitialRole[];
  taxes: InitialTax[];
  products: InitialProduct[];
  fuel_types: InitialFuelType[];
  shift_types: InitialShiftType[];
  payment_types: InitialPaymentType[];
  chart_of_accounts: InitialAccount[];
  payment_terms: InitialPaymentTerm[];
}

export interface InitialDataTemplateResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: Partial<InitialDataTemplateData> | null;
}

export function emptyInitialDataTemplate(): InitialDataTemplateData {
  return {
    roles: [],
    taxes: [],
    products: [],
    fuel_types: [],
    shift_types: [],
    payment_types: [],
    chart_of_accounts: [],
    payment_terms: [],
  };
}

export function normalizeInitialDataTemplate(
  data: Partial<InitialDataTemplateData> | null | undefined,
): InitialDataTemplateData {
  return {
    roles: Array.isArray(data?.roles) ? data.roles : [],
    taxes: (Array.isArray(data?.taxes) ? data.taxes : []).map((tax) => ({
      ...tax,
      is_active: tax.is_active !== false,
      is_vat: tax.is_vat === true,
      min_unit_tax: tax.min_unit_tax !== null && tax.min_unit_tax !== undefined ? Number(tax.min_unit_tax) : 0,
    })),
    products: (Array.isArray(data?.products) ? data.products : []).map((product) => ({
      ...product,
      color_code: product.color_code ?? null,
      sales_tax_ids: toIdList(product.sales_tax_ids),
      purchase_tax_ids: toIdList(product.purchase_tax_ids),
      available_quantity: Number(product.available_quantity) || 0,
    })),
    fuel_types: (Array.isArray(data?.fuel_types) ? data.fuel_types : []).map((fuel) => ({
      ...fuel,
      unit_id: fuel.unit_id ?? null,
      is_cng: fuel.is_cng === true,
      color_code: fuel.color_code ?? null,
      sales_tax_ids: toIdList(fuel.sales_tax_ids),
      purchase_tax_ids: toIdList(fuel.purchase_tax_ids),
    })),
    shift_types: Array.isArray(data?.shift_types) ? data.shift_types : [],
    payment_types: (Array.isArray(data?.payment_types) ? data.payment_types : []).map((pt) => {
      const typeId = Number(pt.type_id) || (pt.is_cash ? 1 : 2);
      const defaultName = typeId === 1 ? 'Cash' : typeId === 3 ? 'Wallet' : 'Bank';
      const defaultCode = defaultName.toLowerCase();
      return {
        ...pt,
        type_id: typeId,
        type_name: pt.type_name ?? defaultName,
        type_code: pt.type_code ?? defaultCode,
      };
    }),
    chart_of_accounts: Array.isArray(data?.chart_of_accounts) ? data.chart_of_accounts : [],
    payment_terms: (Array.isArray(data?.payment_terms) ? data.payment_terms : []).map((term) => ({
      id: Number(term.id) || 0,
      name: String(term.name ?? '').trim(),
      days: Number(term.days) || 0,
    })),
  };
}

export function nextRecordId(records: { id: number }[]): number {
  return records.reduce((maxId, record) => Math.max(maxId, Number(record.id) || 0), 0) + 1;
}

export function toIdList(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (typeof item === 'object' && item !== null) {
        const record = item as { id?: number; tax_id?: number };
        return Number(record.id ?? record.tax_id);
      }
      return Number(item);
    })
    .filter((id) => Number.isFinite(id) && id > 0);
}

export function toTimeInputValue(timeValue: string | null | undefined): string {
  const match = String(timeValue ?? '').trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return '';
  return `${String(Number(match[1])).padStart(2, '0')}:${match[2]}`;
}

export function toStoredClockTime(timeValue: string): string {
  const match = String(timeValue ?? '').trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return '';
  return `${String(Number(match[1])).padStart(2, '0')}:${match[2]}:00`;
}

export function formatClockTime(timeValue: string | null | undefined): string {
  const match = String(timeValue ?? '').trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return '—';
  const hours24 = Number(match[1]);
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 || 12;
  return `${String(hours12).padStart(2, '0')}:${match[2]} ${period}`;
}

export function applyRolePermissionFlags(
  groups: ClientUserRoleModuleGroup[],
  role: InitialRole | null,
): ClientUserRoleModuleGroup[] {
  if (!role) {
    return groups.map((group) => ({
      ...group,
      permissions: group.permissions.map((permission) => ({ ...permission, is_enabled: false })),
    }));
  }

  return groups.map((group) => ({
    ...group,
    permissions: group.permissions.map((permission) => ({
      ...permission,
      is_enabled: role[permission.key] === true,
    })),
  }));
}

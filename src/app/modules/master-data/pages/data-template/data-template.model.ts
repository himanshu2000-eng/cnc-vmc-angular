export type DataTemplateTab =
  | 'tax'
  | 'fuel'
  | 'products'
  | 'shift-types'
  | 'roles'
  | 'payment-methods'
  | 'chart-of-accounts'
  | 'payment-terms';

export interface DataTemplateSideTab {
  id: DataTemplateTab;
  label: string;
  icon: string;
}

export type ClientTaxDropdownTemplateType = 'sales' | 'bills';

export interface GetClientTaxDropdownListTemplatePayload {
  type: ClientTaxDropdownTemplateType;
}

export type { TaxDropdownItem } from '../tax/tax.model';

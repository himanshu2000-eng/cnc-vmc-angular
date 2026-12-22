import { AdminPaymentTypeListItem } from '../../../payment-methods/payment-methods.model';

export interface PaymentTypeTemplateFormResponse {
  status?: boolean;
  message?: string;
  data?: AdminPaymentTypeListItem;
}

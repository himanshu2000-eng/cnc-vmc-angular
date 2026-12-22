export interface CreditLimitCustomerInfo {
  amount_due?: number | null;
  apply_credit?: boolean | null;
  credit_limit?: number | null;
}

const CONFIRM_INVOICE_BASE_MESSAGE =
  `<strong>Important: please review before confirming</strong><br><br>` +
  `Once an invoice is confirmed, a unique invoice number will be generated and permanently assigned to the invoice. ` +
  `As per Indian Government regulations, invoice numbers must follow a continuous sequence and cannot be skipped.<br><br>` +
  `The invoice <strong>cannot be deleted or cancelled</strong>, but you may <strong>edit or update its details</strong> if required.<br><br>` +
  `Please verify all details carefully before confirming.`;

function toAmount(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatInrSimple(amount: number): string {
  return `₹${amount.toFixed(2)}`;
}

/** Returns red warning HTML when invoice due + customer due exceeds credit limit (apply_credit only). */
export function getCustomerCreditLimitWarningHtml(
  invoiceResidual: number | null | undefined,
  customer: CreditLimitCustomerInfo | null | undefined,
): string | null {
  if (!customer?.apply_credit) {
    return null;
  }

  const outstandingBalance = toAmount(invoiceResidual) + toAmount(customer.amount_due);
  const creditLimit = toAmount(customer.credit_limit);

  if (outstandingBalance <= creditLimit) {
    return null;
  }

  return (
    `<span class="confirm-credit-warning">` +
    `Customer outstanding balance (${formatInrSimple(outstandingBalance)}) exceeds their credit limit (${formatInrSimple(creditLimit)}). Are you sure you want to continue?` +
    `</span>`
  );
}

export function buildClientInvoiceConfirmMessage(
  invoiceResidual: number | null | undefined,
  customer: CreditLimitCustomerInfo | null | undefined,
): string {
  const warningHtml = getCustomerCreditLimitWarningHtml(invoiceResidual, customer);
  if (!warningHtml) {
    return CONFIRM_INVOICE_BASE_MESSAGE;
  }

  return `${CONFIRM_INVOICE_BASE_MESSAGE}<br><br>${warningHtml}`;
}

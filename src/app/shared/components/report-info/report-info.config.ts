export type ReportInfoId =
  | 'vat'
  | 'gst'
  | 'partner-ledger'
  | 'balance-sheet'
  | 'general-ledger'
  | 'trial-balance'
  | 'day-book'
  | 'profit-and-loss'
  | 'cash-flow'
  | 'dssr'
  | 'sales-register';

export interface ReportInfoEntry {
  id: ReportInfoId;
  title: string;
  purpose: string;
  whatItShows: readonly string[];
  howToInterpret: readonly string[];
  whenToUse: string;
  example: string;
  equation?: string;
  note?: string;
}

export const REPORT_INFO: Record<ReportInfoId, ReportInfoEntry> = {
  vat: {
    id: 'vat',
    title: 'VAT Reporting',
    purpose:
      'Monitor and review Value Added Tax liabilities and recoverable VAT arising from business transactions.',
    whatItShows: [
      'VAT collected on taxable sales.',
      'VAT paid on eligible purchases.',
      'Output VAT and Input VAT.',
      'Applicable adjustments and the net VAT position.',
    ],
    howToInterpret: [
      'When output VAT exceeds eligible input VAT, the difference generally represents VAT payable.',
      'Excess eligible input VAT may represent a recoverable or carry-forward balance, subject to applicable tax rules.',
    ],
    whenToUse:
      'During periodic VAT reconciliation, tax return preparation and verification of tax liabilities.',
    example: 'Review VAT collected on applicable fuel sales and eligible VAT paid on purchases.',
  },
  gst: {
    id: 'gst',
    title: 'GST Reporting',
    purpose:
      'Monitor Goods and Services Tax collected on sales and eligible input tax credit arising from purchases.',
    whatItShows: [
      'GST on taxable sales and purchases.',
      'CGST, SGST and IGST breakdown where applicable.',
      'Eligible input tax credit.',
      'GST liability and adjustments.',
    ],
    howToInterpret: [
      'Compare output GST liability with eligible input tax credit, considering applicable tax-specific utilization rules, to determine the net tax position.',
    ],
    whenToUse:
      'GST reconciliation, return preparation, tax payment planning and compliance verification.',
    example:
      'Track applicable GST on lubricants, accessories, services and other GST-taxable products separately from fuel products outside GST.',
  },
  'partner-ledger': {
    id: 'partner-ledger',
    title: 'Partner Ledger',
    purpose:
      'Track financial transactions and outstanding balances for individual customers and vendors.',
    whatItShows: [
      'Opening balance.',
      'Customer invoices and vendor bills.',
      'Customer and vendor payments.',
      'Debit and Credit movements.',
      'Running and closing balances.',
    ],
    howToInterpret: [
      'A customer receivable balance generally represents money to be collected. A vendor payable balance generally represents money owed to the supplier.',
      'Advance payments and overpayments may create opposite balances.',
    ],
    whenToUse:
      'Outstanding payment verification, customer collection follow-ups, vendor payment planning and partner statement reconciliation.',
    example:
      'Track pending payments from credit customers, fleet operators and outstanding amounts payable to fuel suppliers.',
  },
  'balance-sheet': {
    id: 'balance-sheet',
    title: 'Balance Sheet',
    purpose:
      'Present the financial position of the fuel station as of a specific accounting date.',
    whatItShows: [
      'Current and non-current assets.',
      'Cash and bank balances.',
      'Inventory and receivables.',
      'Fixed assets and accumulated depreciation.',
      'Current and non-current liabilities.',
      'Equity and accumulated earnings.',
    ],
    howToInterpret: [
      'The Balance Sheet follows the accounting equation:',
      "Assets represent business resources, liabilities represent financial obligations, and equity represents the owner's residual interest.",
    ],
    equation: 'Assets = Liabilities + Equity',
    whenToUse:
      'Financial position analysis, year-end closing, loan applications, financial audits and business valuation assessments.',
    example:
      "Review the value of fuel inventory, underground tanks, dispensing machines, bank balances, supplier liabilities and owner's capital.",
  },
  'general-ledger': {
    id: 'general-ledger',
    title: 'General Ledger',
    purpose:
      'Provide a detailed account-wise history of accounting transactions recorded in the system.',
    whatItShows: [
      'Chart of Accounts balances.',
      'Opening balances.',
      'Individual journal entries.',
      'Debit and Credit movements.',
      'Running balances.',
      'Closing balances.',
    ],
    howToInterpret: [
      'Each account displays its accounting movements. The effect of a Debit or Credit depends on the account type.',
      'Running balances help identify how transactions affect each account over time.',
    ],
    whenToUse:
      'Account reconciliation, transaction investigation, financial audit and accounting discrepancy identification.',
    example:
      'Investigate individual transactions affecting fuel sales, inventory, cash, bank, electricity expenses or supplier accounts.',
  },
  'trial-balance': {
    id: 'trial-balance',
    title: 'Trial Balance',
    purpose:
      'Verify the mathematical accuracy of accounting records and review account-wise balances before preparing financial statements.',
    whatItShows: [
      'Account codes and account names.',
      'Opening Debit and Credit balances.',
      'Period Debit and Credit movements.',
      'Closing Debit and Credit balances.',
    ],
    howToInterpret: [
      'For the complete accounting scope, total Debit and total Credit should balance. A difference indicates a potential accounting integrity issue.',
      'A balanced Trial Balance does not guarantee that every transaction has been classified correctly.',
    ],
    whenToUse:
      'Month-end closing, year-end closing, accounting verification and preparation of financial statements.',
    example:
      'Verify sales, purchase, inventory, tax, bank and expense account balances before generating the Balance Sheet and Profit & Loss statement.',
  },
  'day-book': {
    id: 'day-book',
    title: 'Day Book Report',
    purpose:
      'Provide a chronological overview of daily customer and vendor business transactions.',
    whatItShows: [
      'Customer Invoice, Customer Payment, Vendor Bill and Vendor Payment transactions for the selected date.',
      'Category-wise transaction lists, daily totals and overall totals.',
    ],
    howToInterpret: [
      'Expand a category to review individual transactions for the selected date. Select a transaction to open its source document.',
      'Debit and Credit totals represent accounting postings and should not be interpreted directly as cash received or paid.',
    ],
    whenToUse:
      'Daily business closing, transaction verification, invoice and payment monitoring, and identification of missing business transactions.',
    example:
      "Review today's customer invoices, customer collections, supplier bills and vendor payments from a single report.",
    note: 'This report excludes depreciation, manual journal entries, internal transfers, tax adjustments and other unrelated accounting transactions.',
  },
  'profit-and-loss': {
    id: 'profit-and-loss',
    title: 'Profit & Loss Statement',
    purpose:
      'Measure the financial performance and profitability of the fuel station over a selected accounting period.',
    whatItShows: [
      'Operating revenue and cost of goods sold as supported by the report.',
      'Gross profit and operating expenses.',
      'EBITDA where supported by the report structure.',
      'Depreciation, amortization, other income and expenses, finance costs and income tax where present.',
      'Net profit or loss.',
    ],
    howToInterpret: [
      'Gross profit represents revenue after deducting cost of goods sold. EBITDA measures earnings before interest, taxes, depreciation and amortization.',
      'Net profit represents the final financial result after recognized income and expenses.',
      'Profit does not necessarily represent available cash.',
    ],
    whenToUse:
      'Profitability analysis, expense monitoring, business performance comparison and financial planning.',
    example:
      'Evaluate fuel sales margins, lubricant profitability, employee salaries, electricity expenses, maintenance costs and overall net profit.',
  },
  'cash-flow': {
    id: 'cash-flow',
    title: 'Cash Flow Statement',
    purpose:
      'Monitor actual cash and cash-equivalent movements and understand the liquidity position of the fuel station.',
    whatItShows: [
      'Opening cash and cash-equivalent balance.',
      'Cash flows from operating activities, including non-cash and working-capital adjustments under the indirect method.',
      'Cash flows from investing activities.',
      'Cash flows from financing activities.',
      'Net increase or decrease in cash.',
      'Closing cash and cash-equivalent balance.',
    ],
    howToInterpret: [
      'Positive cash flow indicates a net increase in cash, while negative cash flow indicates a net decrease. Analyze each activity separately to understand the source and usage of funds.',
      'This statement uses the indirect-method reconciliation shown in the report. Non-cash transactions and transfers between accounts included in cash and cash equivalents should not inflate cash flow.',
    ],
    whenToUse:
      'Liquidity monitoring, working capital management, supplier payment planning and cash requirement forecasting.',
    example:
      'Track customer collections, payments to fuel suppliers, operating expenses, equipment purchases and loan-related cash movements.',
  },
  dssr: {
    id: 'dssr',
    title: 'Daily Sales and Stock Register (DSSR)',
    purpose:
      'Monitor daily fuel station sales and stock-related operational performance.',
    whatItShows: [
      'Daily fuel sales, including gross dispensed, testing and net sales.',
      'Period variation: the sum of daily net sales minus tank outflow.',
      'Fuel quantity movements, tank outflow and sales-versus-stock reconciliation.',
      'Day-open and closing stock with dip and density readings.',
      'Fuel receipts (truck) recorded during the period.',
      'Nozzle-wise opening and closing readings, dispensed quantity, testing and net sales.',
      'Operational drilldowns for tank dips, tank density, nozzle testing and nozzle sales supported by the report.',
    ],
    howToInterpret: [
      'Compare recorded fuel sales with tank movements to review period variation and reconcile expected stock with actual stock.',
      'Review nozzle readings, testing, dip and density readings to identify differences between expected and actual operational quantities.',
    ],
    whenToUse:
      'Daily station closing, fuel stock reconciliation, operational monitoring and sales verification.',
    example:
      'Review petrol and diesel sales quantities, truck receipts, nozzle readings and remaining stock to verify daily station operations.',
  },
  'sales-register': {
    id: 'sales-register',
    title: 'Sales Register',
    purpose:
      'Provide a consolidated record of sales transactions generated during a selected period.',
    whatItShows: [
      'Sales invoice date and number.',
      'Customer details.',
      'Products sold, along with quantities and values.',
      'Channel totals for regular sales, debit sales and browser sales.',
      'Daily or monthly product sales totals for fuel and normal products.',
      'Invoice totals and a payment summary showing collection, received and due amounts.',
    ],
    howToInterpret: [
      'Review individual sales transactions and aggregate sales values.',
      'Invoice totals represent billed sales and do not necessarily represent collected payments. Use the payment summary to distinguish collected amounts from amounts still due.',
    ],
    whenToUse:
      'Sales reconciliation, revenue monitoring, invoice verification and product sales analysis.',
    example:
      'Review petrol, diesel, lubricant and other product sales during a selected day, month or accounting period.',
  },
};

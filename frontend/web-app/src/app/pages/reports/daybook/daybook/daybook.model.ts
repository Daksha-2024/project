// models/daybook.model.ts
export interface DaybookRecord {
  transaction_id: number;
  transaction_date: string;
  ledger_name: string;
  voucher_type_name: string;
  transaction_narration: string;
  debit_amount: number;
  credit_amount: number;
  attachment?: string;
}

export interface VoucherType {
  voucher_type_id: number;
  voucher_type_name: string;
}

export interface FinancialYear {
  financial_year_id: number;
  year_label: string;
  start_date: string;
  end_date: string;
}

export interface PagedResult<T> {
  rows: T[];
  total: number;
}

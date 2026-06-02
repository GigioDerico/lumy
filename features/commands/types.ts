export interface OpenCommandCustomer {
  id: string;
  name: string;
  phone: string | null;
}

export interface OpenCommand {
  id: string;
  customer: OpenCommandCustomer | null;
  open_time: string; // ISO 8601 UTC
  total_amount: number; // em reais
  items_count: number;
  status: string;
}

export interface CommandDetailsCustomer {
  name: string;
  phone: string | null;
  email: string | null;
}

export interface CommandDetailsService {
  id: string;
  name: string;
}

export interface CommandDetailsEmployee {
  id: string;
  name: string;
}

export interface CommandDetailsItem {
  id: string;
  service: CommandDetailsService;
  employee: CommandDetailsEmployee | null;
  price: number; // em reais
  quantity: number;
}

export interface CommandDetailsResponse {
  id: string;
  public_id: number;
  customer_id: string | null;
  customer: CommandDetailsCustomer | null;
  open_time: string; // ISO 8601 UTC
  total_amount: number; // em reais
  items: CommandDetailsItem[];
  is_paid: boolean;
}

export interface OpenCommandsResponse {
  count: number;
  open_commands: OpenCommand[];
}

export interface OpenCommandPayload {
  customer_id: string;
}

export interface OpenCommandResponse {
  id: string;
  customer_id: string;
  open_time: string; // ISO 8601 UTC
  total_amount: number; // em reais
}

export interface AddServicePayload {
  customer_id: string;
  service_id?: string; // uuid do serviço
  service_public_id?: number; // public_id do serviço
  employee_public_id?: number; // public_id do colaborador
  price: number; // em reais
}

export interface ComandaUpdated {
  id: string;
  total_amount: number; // em reais
  items_count: number;
}

export interface AddServiceResponse {
  id: string;
  comanda_id: string;
  service_id: string;
  employee_id: string | null;
  price: number; // em reais
  created_at: string; // ISO 8601 UTC
  comanda_updated: ComandaUpdated;
}

export type PaymentMethod = "Dinheiro" | "PIX" | "Cartão";

export interface PaymentEntry {
  method: PaymentMethod;
  amount: number; // em reais
}

export interface CloseCommandPayload {
  payments: PaymentEntry[];
}

export interface CloseCommandReceipt {
  number: string;
  total: number; // em reais
  items: number;
  timestamp: string; // ISO 8601 UTC
  payments: PaymentEntry[];
}

export interface CloseCommandResponse {
  id: string;
  customer_id: string | null;
  total_amount: number; // em reais
  payments: PaymentEntry[];
  is_paid: true;
  closed_at: string; // ISO 8601 UTC
  receipt: CloseCommandReceipt;
}

export interface RegisterPaymentPayload {
  comanda_id: number;
  payment_method: PaymentMethod;
  amount: number; // em reais
  reference?: string;
}

export interface RegisterPaymentResponse {
  id: number;
  comanda_id: number;
  payment_method: PaymentMethod;
  amount: number; // em reais
  paid_at: string; // ISO 8601 UTC
  recorded_by: string;
}

export interface StaffServiceItem {
  id: string;
  comanda_id: string;
  service_name: string;
  customer_name: string;
  price: number; // em reais
  created_at: string; // ISO 8601 UTC
}

export interface StaffServicesTodayResponse {
  employee_id: number; // public_id
  employee_name: string;
  date: string; // YYYY-MM-DD (fuso SP)
  services: StaffServiceItem[];
  total_services: number;
  total_value: number; // em reais
}

export interface CashOpenSummary {
  amount: number; // em reais
  opened_by: string;
  opened_at: string; // ISO 8601 UTC
  closed_at?: string | null; // ISO 8601 UTC
  closed_by?: string | null;
}

export interface CashierPaymentSummary {
  dinheiro: number; // em reais
  pix: number; // em reais
  cartao: number; // em reais
  total: number; // em reais
  transactions_count: number;
}

export interface CashierExpensesSummary {
  vales_paid: number; // em reais
  other_expenses: number; // em reais
  withdrawals: number; // em reais
  total_expenses: number; // em reais
}

export interface CashierSummaryTodayResponse {
  date: string; // YYYY-MM-DD
  session_id: string | null;
  cash_open: CashOpenSummary | null;
  summary: CashierPaymentSummary;
  expenses: CashierExpensesSummary;
  expected_total: number; // em reais
  actual_total: number; // em reais
  difference: number; // em reais
  closed: boolean;
}

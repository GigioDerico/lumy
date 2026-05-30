export type ClosureStatus = "pending" | "paid";
export type EmployeePaymentMethod = "Dinheiro" | "PIX" | "Cartão";

export interface UnpaidCommission {
  commission_id: string;
  ticket_public_id: number;
  service_name: string;
  customer_name: string | null;
  commission_cents: number;
  date: string;
}

export interface EmployeeClosure {
  public_id: number;
  period_from: string;
  period_to: string;
  total_commission_cents: number;
  total_vales_cents: number;
  net_amount_cents: number;
  status: ClosureStatus;
  receipt_path: string | null;
  created_at: string;
  expense_id: string | null;
  payment_method: EmployeePaymentMethod | null;
  cash_withdrawal_id: string | null;
}

export interface EmployeePaymentKpis {
  valesEmAberto: number;
  comissaoPeriodo: number;
  totalEmAberto: number;
}

export interface ClosePaymentPayload {
  employeePublicId: number;
  from: string;
  to: string;
  commissionIds: string[];
  valeIds: string[];
  createExpense?: boolean;
  registerCashOutflow?: boolean;
  paymentMethod?: EmployeePaymentMethod | null;
}

export interface PayClosurePayload {
  closurePublicId: number;
  createExpense?: boolean;
  registerCashOutflow?: boolean;
  paymentMethod?: EmployeePaymentMethod | null;
}

export interface OpenVale {
  id: string;
  publicId: number;
  amount: number; // cents
  reason: string | null;
  requestedAt: string;
}

export interface OpenValesResponse {
  vales: OpenVale[];
}

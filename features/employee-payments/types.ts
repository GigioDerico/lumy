export type ClosureStatus = "pending" | "paid";

export interface UnpaidCommission {
  commissionId: string;
  ticketPublicId: number;
  serviceName: string;
  customerName: string | null;
  commissionCents: number;
  date: string;
}

export interface EmployeeClosure {
  publicId: number;
  periodFrom: string;
  periodTo: string;
  totalCommissionCents: number;
  totalValesCents: number;
  netAmountCents: number;
  status: ClosureStatus;
  createdAt: string;
  expenseId: string | null;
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
}

export interface PayClosurePayload {
  closurePublicId: number;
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

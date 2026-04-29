export type CommissionPeriodType = "day" | "week" | "month";
export type CommissionsSummaryPeriodType = "day" | "week" | "month" | "all";

export interface CommissionPeriod {
  from: string; // YYYY-MM-DD
  to: string; // YYYY-MM-DD
}

export interface CommissionBreakdownItem {
  service_id: number;
  service_name: string;
  count: number;
  total_value: number; // em reais
  commission_rate: number; // percentual
  commission_earned: number; // em reais
}

export interface EmployeeCommissionSummaryResponse {
  employee_id: number;
  employee_name: string;
  period: CommissionPeriod;
  total_commission: number; // em reais
  services_count: number;
  breakdown_by_service: CommissionBreakdownItem[];
  advances_approved: number; // em reais
  advances_pending: number; // em reais
  net_amount_due: number; // em reais
  paid: boolean;
  calculated_at: string; // ISO 8601 UTC
}

export interface EmployeeCommissionsQuery {
  employeeId: number;
  from?: string; // YYYY-MM-DD
  to?: string; // YYYY-MM-DD
  period?: CommissionPeriodType;
}

export interface CommissionSummaryItem {
  employee_id: number;
  employee_name: string;
  total_commission: number; // em reais
  services_count: number;
  advances: number; // em reais
  net_due: number; // em reais
  paid: boolean;
}

export interface CommissionsSummaryResponse {
  period: CommissionsSummaryPeriodType;
  from: string; // YYYY-MM-DD
  to: string; // YYYY-MM-DD
  commissions: CommissionSummaryItem[];
  total_commissions: number; // em reais
  total_paid: number; // em reais
  total_pending: number; // em reais
}

export interface CommissionsSummaryQuery {
  from?: string; // YYYY-MM-DD
  to?: string; // YYYY-MM-DD
  period?: CommissionsSummaryPeriodType;
}

export interface CashFlowByPaymentMethod {
  entrada: number; // em reais
  saida: number; // em reais
  saldo: number; // em reais
}

export interface CashFlowTodayResponse {
  date: string; // YYYY-MM-DD
  entradas: {
    dinheiro: number; // em reais
    pix: number; // em reais
    cartao: number; // em reais
    total: number; // em reais
  };
  saidas: {
    vales_pagos: number; // em reais
    despesas: number; // em reais
    total: number; // em reais
  };
  lucro_liquido: number; // em reais
  por_forma_pagamento: {
    dinheiro: CashFlowByPaymentMethod;
    pix: CashFlowByPaymentMethod;
    cartao: CashFlowByPaymentMethod;
  };
  timestamp: string; // ISO 8601 UTC
}

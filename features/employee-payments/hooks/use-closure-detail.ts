"use client";

import { useQuery } from "@tanstack/react-query";

export interface ClosureCommissionItem {
  commission_id: string;
  ticket_public_id: number;
  service_name: string;
  customer_name: string | null;
  commission_cents: number;
  date: string;
}

export interface ClosureValeItem {
  vale_id: string;
  public_id: number;
  reason: string | null;
  amount_cents: number;
}

export interface ClosureDetail {
  status: "ok";
  closure: {
    public_id: number;
    employee_name: string;
    employee_public_id: number;
    period_from: string;
    period_to: string;
    total_commission_cents: number;
    total_vales_cents: number;
    net_amount_cents: number;
    status: "pending" | "paid";
    receipt_path: string | null;
    payment_method: string | null;
    cash_withdrawal_id: string | null;
    created_at: string;
  };
  commissions: ClosureCommissionItem[];
  vales: ClosureValeItem[];
}

async function fetchClosureDetail(publicId: number): Promise<ClosureDetail> {
  const res = await fetch(`/api/employee-payments/closures/${publicId}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || "Erro ao carregar extrato");
  }
  return res.json() as Promise<ClosureDetail>;
}

export function useClosureDetail(publicId: number | null, enabled: boolean) {
  return useQuery<ClosureDetail, Error>({
    queryKey: ["employee-closure-detail", publicId],
    queryFn: () => fetchClosureDetail(publicId ?? 0),
    enabled: enabled && publicId !== null,
  });
}

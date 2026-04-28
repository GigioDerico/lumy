// features/vales/types.ts

export type ValeStatus = "ativo" | "quitado";
export type SettlementType = "manual" | "commission";

export interface Vale {
  id: string;
  publicId: number;
  vleNumber: string; // VLE-XXX
  amount: number; // centavos
  status: string; // raw DB value
  reason: string | null;
  dueDate: string | null; // YYYY-MM-DD
  settlementType: SettlementType | null;
  settledAt: string | null;
  requestedAt: string;
  employeeName: string | null;
  employeePublicId: number | null;
}

export function valeDisplayStatus(status: string): ValeStatus {
  return status === "quitado" ? "quitado" : "ativo";
}

export interface ValesKpis {
  ativosTotal: number; // centavos
  totalConcedido: number; // centavos
  colaboradoresCount: number;
  taxaQuitacao: number; // 0-100
}

export interface ResumoColaborador {
  employeeName: string;
  employeePublicId: number;
  emAberto: number; // centavos
  quitado: number; // centavos
}

export interface CreateValePayload {
  employeePublicId: number;
  reason: string;
  amount: number; // centavos
  dueDate: string; // YYYY-MM-DD
  notes?: string;
}

export interface CreateValeResult {
  id: string;
  publicId: number;
  vleNumber: string;
}

export interface QuitarValePayload {
  valeId: string;
  settlementType: SettlementType;
}

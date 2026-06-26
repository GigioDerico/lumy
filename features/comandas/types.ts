export type ComandaStatus = "em_aberto" | "em_atendimento" | "finalizada" | "cancelada";

export type ComandaKanbanStatus = "em_aberto" | "em_atendimento" | "finalizada";

export interface ComandaCard {
  id: string;
  publicId: number;
  cmdNumber: string; // `CMD-${publicId.toString().padStart(4, '0')}`
  customerId: string | null;
  customerName: string | null;
  appointmentId: string | null;
  scheduledTime: string | null; // ISO UTC
  openTime: string; // ISO UTC
  status: ComandaKanbanStatus;
  services: string[];
  professionalName: string | null;
  totalAmount: number; // em centavos
}

export interface ComandasKpis {
  abertas: number;
  emAtendimento: number;
  fechadas: number;
  faturamento: number; // em centavos (apenas comandas finalizadas)
  faturamentoTotal: number; // em centavos (todas as comandas: abertas + em atendimento + finalizadas)
  faturamentoAnterior: number; // em centavos (período equivalente anterior)
}

export interface ComandasBoard {
  kpis: ComandasKpis;
  board: {
    abertas: ComandaCard[];
    emAtendimento: ComandaCard[];
    fechadas: ComandaCard[];
  };
}

export type PeriodLabel = "hoje" | "semana" | "semana_anterior" | "mes" | "mes_anterior" | "custom";

export interface ComandasPeriod {
  start: Date;
  end: Date;
  label: PeriodLabel;
}

export interface CreateComandaPayload {
  customerId: string;
  servicePublicIds?: number[];
  employeePublicId?: number;
  scheduledTime?: string;
  appointmentId?: string;
}

export interface UpdateComandaStatusPayload {
  comandaId: string;
  status: ComandaKanbanStatus;
}

export interface UpdateComandaPayload {
  comandaId: string;
  customerId?: string;
  servicePublicIds?: number[];
  employeePublicId?: number;
}

export interface CreateComandaResult {
  id: string;
  publicId: number;
  cmdNumber: string;
}

export type OperationalStatus =
  | "aguardando"
  | "atrasado"
  | "chegada_registrada"
  | "em_atendimento"
  | "finalizado"
  | "cancelado";

export type AppointmentStatus = "Confirmado" | "Pendente" | "Finalizado" | "Cancelado";

export interface RecepcaoCustomer {
  id: string;
  name: string;
  phone: string | null;
}

export interface RecepcaoService {
  id: string;
  name: string;
}

export interface RecepcaoProfessional {
  id: string;
  name: string;
}

export interface RecepcaoAppointment {
  id: string;
  public_id: number;
  customer: RecepcaoCustomer;
  service: RecepcaoService;
  professional: RecepcaoProfessional;
  start_time: string;
  end_time: string;
  status: AppointmentStatus;
  arrived_at: string | null;
  operational_status: OperationalStatus;
}

export interface RecepcaoSummary {
  total: number;
  aguardando: number;
  chegada_registrada: number;
  em_atendimento: number;
  finalizados: number;
  cancelados: number;
}

export interface RecepcaoResponse {
  appointments: RecepcaoAppointment[];
  summary: RecepcaoSummary;
}

export interface RegistrarChegadaPayload {
  appointment_id: string;
}

export interface DesfazerChegadaPayload {
  appointment_id: string;
}

export type RegistrarChegadaResponse = RecepcaoAppointment;
export type DesfazerChegadaResponse = RecepcaoAppointment;

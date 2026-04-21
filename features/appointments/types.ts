export type AppointmentStatus = "Confirmado" | "Pendente" | "Finalizado" | "Cancelado";

export interface AppointmentCustomer {
  id: string;
  name: string;
  phone: string | null;
}

export interface AppointmentService {
  id: string;
  name: string;
  duration_minutes: number;
  price: number; // em reais
}

export interface AppointmentEmployee {
  id: string;
  name: string;
}

export interface Appointment {
  id: string;
  status: AppointmentStatus;
  start_time: string; // ISO 8601 UTC
  end_time: string; // ISO 8601 UTC
  customer: AppointmentCustomer;
  service: AppointmentService;
  employee: AppointmentEmployee;
}

export interface TodayAppointmentsResponse {
  count: number;
  appointments: Appointment[];
}

export interface TodayAppointmentsFilters {
  employee_id?: string;
  status?: AppointmentStatus;
}

export type AppointmentStatus = "Confirmado" | "Pendente" | "Finalizado" | "Cancelado";

export interface AppointmentCustomer {
  id: string;
  name: string;
  phone: string | null;
}

export interface AppointmentService {
  id: number;
  name: string;
  duration_minutes: number;
  price: number; // em reais
}

export interface AppointmentEmployee {
  id: number;
  name: string;
}

export interface Appointment {
  id: string;
  public_id: number;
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

export interface AppointmentListEmployee {
  id: number;
  name: string;
}

export interface AppointmentListItem {
  id: string;
  public_id: number;
  customer: AppointmentCustomer;
  service: AppointmentService;
  employee: AppointmentListEmployee;
  start_time: string;
  end_time: string;
  status: AppointmentStatus;
  notes: string | null;
  created_at: string;
}

export interface AppointmentsListResponse {
  page: number;
  limit: number;
  total: number;
  appointments: AppointmentListItem[];
}

export interface AppointmentsListFilters {
  page?: number;
  date?: string;
  range_start?: string;
  range_end?: string;
  employee_id?: string;
  customer_id?: string;
  status?: AppointmentStatus;
  statuses?: AppointmentStatus[];
}

export type CalendarViewMode = "list" | "calendar";

export type CalendarGranularity = "month" | "week" | "day";

export interface CalendarRange {
  range_start: string;
  range_end: string;
}

export type CalendarAppointmentItem = AppointmentListItem;

export interface CalendarAppointmentsResponse extends CalendarRange {
  total: number;
  appointments: CalendarAppointmentItem[];
}

export interface CalendarAppointmentsFilters extends CalendarRange {
  status?: AppointmentStatus;
  statuses?: AppointmentStatus[];
  employee_id?: string;
  customer_id?: string;
}

export interface UpdateAppointmentPayload {
  start_time?: string;
  employee_id?: number;
  service_id?: number;
  status?: AppointmentStatus;
  notes?: string | null;
}

export interface UpdatedAppointment {
  id: string;
  start_time: string;
  end_time: string;
  employee_id: string;
  status: AppointmentStatus;
  notes: string | null;
  updated_at: string;
}

export interface ConfirmAppointmentResponse {
  id: number;
  status: AppointmentStatus;
  updated_at: string;
}

export interface CancelAppointmentResponse {
  id: number;
  status: AppointmentStatus;
  updated_at: string;
}

export interface DeleteAppointmentResponse {
  message: "Agendamento deletado com sucesso";
}

export interface CreateAppointmentPayload {
  customer_id: string;
  service_id: number;
  employee_id: number;
  start_time: string;
  status?: AppointmentStatus;
  notes?: string | null;
}

export interface CreatedAppointment {
  id: number;
  customer_id: string;
  service_id: number;
  employee_id: number;
  status: AppointmentStatus;
  start_time: string;
  end_time: string;
  notes: string | null;
  created_at: string;
}

export interface AvailabilitySlot {
  start_time: string;
  end_time: string;
  duration_minutes: number;
}

export interface AvailabilityResponse {
  employee_id: number;
  employee_name: string;
  date: string;
  available_slots: AvailabilitySlot[];
  total_available: number;
}

export interface AvailabilityFilters {
  employee_id: number;
  date: string;
  service_id?: string;
  duration_minutes?: number;
}

export interface EmployeeOption {
  id: number;
  name: string;
}

export interface EmployeeOptionsResponse {
  employees: EmployeeOption[];
}

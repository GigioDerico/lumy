export interface CustomerPreferences {
  favorite_services?: number[];
  notes?: string | null;
}

export interface Customer {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  birth_day: number | null;
  birth_month: number | null;
  birth_year: number | null;
  birthday: string | null;
  preferences: CustomerPreferences | null;
  created_at: string;
  total_appointments: number;
  total_spent: number;
  last_appointment: string | null;
}

export interface CustomersResponse {
  page: number;
  limit: number;
  total: number;
  pages: number;
  customers: Customer[];
}

export interface CustomersFilters {
  page?: number;
  limit?: number;
  search?: string;
}

export interface CreatedCustomer {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  birth_day: number | null;
  birth_month: number | null;
  birth_year: number | null;
  birthday: string | null;
  preferences: CustomerPreferences | null;
  created_at: string;
}

export interface CreateCustomerPayload {
  name: string;
  email?: string;
  phone?: string;
  birthday?: string | null;
  preferences?: CustomerPreferences | null;
}

export interface UpdatedCustomer {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  birth_day: number | null;
  birth_month: number | null;
  birth_year: number | null;
  birthday: string | null;
  preferences: CustomerPreferences | null;
  updated_at: string;
}

export interface UpdateCustomerPayload {
  name: string;
  email: string | null;
  phone: string | null;
  birthday: string | null;
  preferences: CustomerPreferences | null;
}

export interface ServiceHistoryEntry {
  id: string;
  service_name: string | null;
  employee_name: string | null;
  date: string;
  price: number;
  status: "Finalizado";
}

export interface CustomerDetailResponse {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  birth_day: number | null;
  birth_month: number | null;
  birth_year: number | null;
  birthday: string | null;
  preferences: CustomerPreferences | null;
  created_at: string;
  total_appointments: number;
  total_spent: number;
  last_appointment: string | null;
  service_history: ServiceHistoryEntry[];
}

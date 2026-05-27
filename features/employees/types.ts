export interface Employee {
  id: number;
  uuid?: string;
  name: string;
  email: string | null;
  phone: string | null;
  role?: "admin" | "professional" | "receptionist";
  is_active?: boolean;
  invite_pending?: boolean;
  total_services: number;
  total_commissions: number;
  commission_rate: number;
  created_at: string;
}

export interface EmployeesResponse {
  page: number;
  limit: number;
  total: number;
  pages: number;
  employees: Employee[];
}

export interface EmployeesFilters {
  page?: number;
  limit?: number;
  search?: string;
}

export interface CreateEmployeePayload {
  name: string;
  email?: string;
  phone?: string;
  user_id?: number;
  commission_rate: number;
}

export interface CreatedEmployee {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  commission_rate: number;
  created_at: string;
}

export interface UpdateEmployeePayload {
  name?: string;
  email?: string;
  phone?: string;
  commission_rate?: number;
  user_id?: number;
}

export interface UpdatedEmployee {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  commission_rate: number;
  updated_at: string;
}

export interface EmployeeDetail {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  user_id: number | null;
  total_services: number;
  total_commissions: number;
  commission_rate: number;
  created_at: string;
}

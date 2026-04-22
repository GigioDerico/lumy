export interface Employee {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  total_services: number;
  total_commissions: number;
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

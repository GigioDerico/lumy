export interface Category {
  id: number;
  name: string;
  service_count: number;
  created_at: string;
}

export interface CategoriesResponse {
  categories: Category[];
}

export interface ServiceCategorySummary {
  id: number;
  name: string;
}

export interface ServiceItem {
  id: number;
  name: string;
  description: string | null;
  price: number;
  duration_minutes: number;
  commission_rate: number;
  category: ServiceCategorySummary | null;
  active: boolean;
  created_at: string;
}

export interface ServicesResponse {
  page: number;
  limit: number;
  total: number;
  pages: number;
  services: ServiceItem[];
}

export interface ServicesFilters {
  category_id?: number;
  page?: number;
  limit?: number;
  search?: string;
}

export interface CreateServicePayload {
  name: string;
  description?: string | null;
  price: number;
  duration_minutes: number;
  commission_rate: number;
  category_id?: number;
  active?: boolean;
}

export interface CreatedService {
  id: number;
  name: string;
  description: string | null;
  price: number;
  duration_minutes: number;
  commission_rate: number;
  category_id: number | null;
  active: boolean;
  created_at: string;
}

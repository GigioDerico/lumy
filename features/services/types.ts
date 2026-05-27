export interface Category {
  id: number;
  name: string;
  service_count: number;
  created_at: string;
}

export interface CategoriesResponse {
  categories: Category[];
}

export interface CreateCategoryPayload {
  name: string;
}

export interface CreatedCategory {
  id: number;
  name: string;
  created_at: string;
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
  promotional_price: number | null;
  duration_minutes: number;
  commission_plus: number;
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
  promotional_price?: number | null;
  duration_minutes: number;
  commission_plus: number;
  category_id?: number;
  active?: boolean;
}

export interface CreatedService {
  id: number;
  name: string;
  description: string | null;
  price: number;
  promotional_price: number | null;
  duration_minutes: number;
  commission_plus: number;
  category_id: number | null;
  active: boolean;
  created_at: string;
}

export interface UpdateServicePayload {
  name?: string;
  description?: string | null;
  price?: number;
  promotional_price?: number | null;
  duration_minutes?: number;
  commission_plus?: number;
  category_id?: number | null;
  active?: boolean;
}

export interface UpdatedService {
  id: number;
  name: string;
  description: string | null;
  price: number;
  promotional_price: number | null;
  duration_minutes: number;
  commission_plus: number;
  category_id: number | null;
  active: boolean;
  updated_at: string;
}

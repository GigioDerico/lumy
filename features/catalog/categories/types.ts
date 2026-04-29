// features/catalog/categories/types.ts
export interface Category {
  id: number;
  name: string;
  description: string | null;
  color: string;
  icon: string;
  active: boolean;
  service_count: number;
}

export interface CategoriesResponse {
  categories: Category[];
}

export interface CreateCategoryPayload {
  name: string;
  description?: string;
  color?: string;
  icon?: string;
  active?: boolean;
}

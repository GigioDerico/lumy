export interface Category {
  id: number;
  name: string;
  service_count: number;
  created_at: string;
}

export interface CategoriesResponse {
  categories: Category[];
}

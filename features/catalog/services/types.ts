// features/catalog/services/types.ts
export interface ServiceItem {
  id: number;
  name: string;
  description: string | null;
  price: number;
  duration_minutes: number;
  commission_rate: number;
  category: { id: number; name: string } | null;
  active: boolean;
  created_at: string;
}

export interface ServicesResponse {
  services: ServiceItem[];
  total_count: number;
}

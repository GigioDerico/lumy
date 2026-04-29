// features/catalog/packages/types.ts
export interface PackageServiceItem {
  id: number;
  name: string;
}

export interface PackageItem {
  id: number;
  uuid: string;
  name: string;
  description: string | null;
  duration_minutes: number;
  discount_percent: number;
  price: number;
  original_price: number;
  active: boolean;
  services: PackageServiceItem[];
  created_at: string;
}

export interface PackagesResponse {
  packages: PackageItem[];
  total_count: number;
}

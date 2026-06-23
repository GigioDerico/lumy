export interface PublicService {
  public_id: number;
  name: string;
  price: number;
  promotional_price: number | null;
  duration_minutes: number;
  description: string | null;
  category: string | null;
}

export interface PublicProfessional {
  public_id: number;
  name: string;
  avatar_url: string | null;
}

export interface PublicSalonResponse {
  salon: { id: string; name: string };
  services: PublicService[];
  professionals: PublicProfessional[];
}

export interface CustomerLookupResponse {
  found: boolean;
  name?: string;
}

export interface PublicSlot {
  start_time: string;
  end_time: string;
  employee_public_id: number;
}

export interface CreateBookingPayload {
  salonId: string;
  customer: { name: string; phone: string };
  service_id: number;
  employee_id: number | null; // null => sem preferência
  start_time: string;
  turnstileToken: string;
}

export interface CreateBookingResponse {
  public_id: number;
  status: "Pendente";
  start_time: string;
  salon_name: string;
}

export const NO_PREFERENCE = -1;

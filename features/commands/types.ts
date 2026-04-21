export interface OpenCommandCustomer {
  id: string;
  name: string;
  phone: string | null;
}

export interface OpenCommand {
  id: string;
  customer: OpenCommandCustomer | null;
  open_time: string; // ISO 8601 UTC
  total_amount: number; // em reais
  items_count: number;
}

export interface OpenCommandsResponse {
  count: number;
  open_commands: OpenCommand[];
}

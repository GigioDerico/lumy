export const CATEGORIAS_DESPESA = [
  "Despesa Fixa",
  "Estoque",
  "Folha de Pagamento",
  "Marketing",
  "Manutenção",
  "Serviços",
] as const;

export type CategoriaDespesa = (typeof CATEGORIAS_DESPESA)[number];

export type DespesaStatus = "pago" | "pendente" | "vencida";

export interface Despesa {
  id: string;
  publicId: number;
  dspNumber: string; // DSP-XXX
  description: string;
  category: CategoriaDespesa;
  amount: number; // centavos
  dueDate: string; // YYYY-MM-DD
  paidAt: string | null; // ISO UTC
  notes: string | null;
  createdAt: string;
}

export interface DespesaCategoria {
  category: CategoriaDespesa;
  amount: number; // centavos
  percent: number;
}

export interface DespesasKpis {
  total: number; // centavos
  pagas: number; // centavos
  pendentes: number; // centavos
  vencidas: number; // count
  categories: DespesaCategoria[];
}

export interface CreateDespesaPayload {
  description: string;
  category: CategoriaDespesa;
  amount: number; // centavos
  dueDate: string; // YYYY-MM-DD
  notes?: string;
}

export interface CreateDespesaResult {
  id: string;
  publicId: number;
  dspNumber: string;
}

export type DespesaFilter = "all" | "pago" | "pendente" | "vencida";

export type PagamentoStatus = "aprovado" | "recusado" | "estornado";
export type FormaPagamento = "Dinheiro" | "PIX" | "Cartão de Crédito" | "Cartão de Débito";

export const FORMAS_PAGAMENTO: FormaPagamento[] = [
  "Dinheiro", "PIX", "Cartão de Crédito", "Cartão de Débito",
];

export interface Pagamento {
  id: string;
  publicId: number;
  pagNumber: string;
  amount: number;
  paymentMethod: FormaPagamento;
  status: PagamentoStatus;
  description: string | null;
  paidAt: string;
  vndNumber: string | null;
  customerName: string | null;
}

export interface DistribuicaoItem {
  method: string;
  total: number;
  count: number;
}

export interface PagamentosKpis {
  totalRecebidoHoje: number;
  aprovadosCount: number;
  estornadosCount: number;
  taxaAprovacao: number;
  distribuicao: DistribuicaoItem[];
}

export interface RegistrarPagamentoPayload {
  amount: number;
  paymentMethod: FormaPagamento;
  description?: string;
  comandaPublicId?: number;
}

export interface RegistrarPagamentoResult {
  id: string;
  publicId: number;
  pagNumber: string;
}

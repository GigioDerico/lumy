// features/fluxo-caixa/types.ts

export type TipoMovimentacao = "entrada" | "saida";

export type GroupBy = "day" | "week" | "month";

export type FluxoCaixaPeriodo = "semana" | "mes" | "trimestre" | "ano" | "personalizado";

export interface ResumoItem {
  key:      string;
  label:    string;
  entradas: number;
  saidas:   number;
  saldo:    number;
}

export interface FluxoCaixaKpis {
  entradas: number;
  saidas:   number;
  saldo:    number;
  margem:   number;
  resumo:   ResumoItem[];
}

export interface Movimentacao {
  id:        string;
  tipo:      TipoMovimentacao;
  date:      string;
  descricao: string;
  categoria: string;
  amount:    number;
}

export interface MovimentacoesResult {
  data:     Movimentacao[];
  total:    number;
  entradas: number;
  saidas:   number;
  saldo:    number;
}

export interface MovimentacoesParams {
  start:      string;
  end:        string;
  tipo?:      TipoMovimentacao;
  categoria?: string;
  page?:      number;
  pageSize?:  number;
}

export const GROUPBY_MAP: Record<FluxoCaixaPeriodo, GroupBy> = {
  semana:       "day",
  mes:          "week",
  trimestre:    "month",
  ano:          "month",
  personalizado: "month",
};

export const CATEGORIAS_SAIDA = [
  "Despesa Fixa",
  "Estoque",
  "Folha de Pagamento",
  "Marketing",
  "Manutenção",
  "Serviços",
] as const;

export const TODAS_CATEGORIAS = ["Receita", ...CATEGORIAS_SAIDA] as const;

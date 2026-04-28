// features/fluxo-caixa/index.ts
export { FluxoCaixaPage }    from "./components/fluxo-caixa-page";
export { MovimentacoesPage } from "./components/movimentacoes-page";
export { useFluxoCaixaKpis } from "./hooks/use-fluxo-caixa-kpis";
export { useMovimentacoes }  from "./hooks/use-movimentacoes";
export type {
  FluxoCaixaKpis,
  FluxoCaixaPeriodo,
  GroupBy,
  Movimentacao,
  MovimentacoesParams,
  MovimentacoesResult,
  ResumoItem,
  TipoMovimentacao,
} from "./types";

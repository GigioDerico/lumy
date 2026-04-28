export interface Venda {
  id: string;
  publicId: number;
  vndNumber: string;
  totalAmount: number;
  closeTime: string;
  customerName: string | null;
}

export interface VendasKpis {
  vendasHoje: number;
  ticketMedio: number;
  totalVendas: number;
  valorTotal: number;
  clientesAtendidos: number;
}

export interface VendasPeriodo {
  start: Date;
  end: Date;
}

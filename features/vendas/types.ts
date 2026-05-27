export interface Venda {
  id: string;
  publicId: number;
  vndNumber: string;
  totalAmount: number;
  closeTime: string;
  customerName: string | null;
  paymentMethod: string | null;
  employeeNames: string[];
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

export interface VendasFilters {
  start: Date;
  end: Date;
  paymentMethod?: string;
  customerSearch?: string;
  employeeId?: string;
  page?: number;
}

"use client";
import { useState } from "react";
import { Download } from "lucide-react";
import { startOfMonth, endOfMonth, format } from "date-fns";
import { Button } from "@/components/ui/button";
import type { Venda } from "../types";

function vendasToCsv(vendas: Venda[]): string {
  const header = "ID,Data,Cliente,Valor (R$)";
  const rows = vendas.map((v) =>
    [v.vndNumber, format(new Date(v.closeTime), "dd/MM/yyyy HH:mm"), v.customerName ?? "", (v.totalAmount / 100).toFixed(2).replace(".", ",")].join(",")
  );
  return [header, ...rows].join("\n");
}

function downloadCsv(csv: string, filename: string) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click(); URL.revokeObjectURL(url);
}

export function ExportarButton({ referenceDate }: { referenceDate?: Date }) {
  const [isExporting, setIsExporting] = useState(false);

  async function handleExport() {
    setIsExporting(true);
    try {
      const ref = referenceDate ?? new Date();
      const start = startOfMonth(ref);
      const end = endOfMonth(ref);
      const params = new URLSearchParams({ start: start.toISOString(), end: end.toISOString(), pageSize: "1000" });
      const res = await fetch(`/api/vendas?${params.toString()}`);
      if (!res.ok) throw new Error("Erro ao exportar");
      const { vendas } = (await res.json()) as { vendas: Venda[] };
      downloadCsv(vendasToCsv(vendas), `vendas-${format(ref, "yyyy-MM")}.csv`);
    } catch {
      // silently fail
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <Button variant="outline" size="sm" className="min-h-[44px] gap-2" disabled={isExporting} onClick={handleExport}>
      <Download className="size-4" />
      {isExporting ? "Exportando..." : "Exportar CSV"}
    </Button>
  );
}

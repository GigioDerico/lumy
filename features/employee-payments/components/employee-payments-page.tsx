"use client";

import { useState, useMemo } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useEmployees } from "@/features/employees/hooks/use-employees";

import { ClosuresList } from "./closures-list";
import { ClosureStatementDialog } from "./closure-statement-dialog";
import { ComissoesTable } from "./comissoes-table";
import { FecharPagamentoModal } from "./fechar-pagamento-modal";
import { FazerPagamentoModal } from "./fazer-pagamento-modal";
import { KpiCards } from "./kpi-cards";
import { useClosePayment } from "../hooks/use-close-payment";
import { useEmployeeClosures } from "../hooks/use-employee-closures";
import { useEmployeeOpenVales } from "../hooks/use-employee-open-vales";
import { usePayClosure } from "../hooks/use-pay-closure";
import { useUnpaidCommissions } from "../hooks/use-unpaid-commissions";
import { formatCurrency } from "../lib/format-currency";
import type { ClosePaymentPayload, EmployeeClosure, PayClosurePayload } from "../types";

function formatDateInput(date: Date): string {
  return date.toISOString().split("T")[0];
}

function getMonthBounds(): { from: string; to: string } {
  const now = new Date();
  const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return { from: formatDateInput(firstDay), to: formatDateInput(lastDay) };
}

interface EmployeePaymentsPageProps {
  lockedEmployeePublicId?: number;
  lockedEmployeeName?: string;
}

export function EmployeePaymentsPage({ lockedEmployeePublicId, lockedEmployeeName }: EmployeePaymentsPageProps) {
  const isLocked = lockedEmployeePublicId !== undefined;
  const { data: employeesData } = useEmployees({}, { enabled: !isLocked });
  const employees = isLocked
    ? lockedEmployeePublicId !== undefined
      ? [{
          id: lockedEmployeePublicId,
          name: lockedEmployeeName ?? "Profissional",
          email: null,
          phone: null,
          role: "professional" as const,
          is_active: true,
          invite_pending: false,
          total_services: 0,
          total_commissions: 0,
          commission_rate: 0,
          created_at: "",
        }]
      : []
    : employeesData?.employees ?? [];

  const [selectedEmployeePublicId, setSelectedEmployeePublicId] = useState<number>(lockedEmployeePublicId ?? 0);
  const [periodFrom, setPeriodFrom] = useState(getMonthBounds().from);
  const [periodTo, setPeriodTo] = useState(getMonthBounds().to);
  const [selectedCommissionIds, setSelectedCommissionIds] = useState<Set<string>>(new Set());
  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [selectedClosure, setSelectedClosure] = useState<EmployeeClosure | null>(null);
  const [statementClosure, setStatementClosure] = useState<EmployeeClosure | null>(null);

  const commissionsQuery = useUnpaidCommissions(selectedEmployeePublicId, periodFrom, periodTo);
  const closuresQuery = useEmployeeClosures(selectedEmployeePublicId);
  const valesQuery = useEmployeeOpenVales(selectedEmployeePublicId);
  const closePayment = useClosePayment();
  const payClosure = usePayClosure();

  const commissions = useMemo(() => commissionsQuery.data?.commissions ?? [], [commissionsQuery.data]);
  const closures = closuresQuery.data?.closures ?? [];

  const selectedCommissions = commissions.filter((c) => selectedCommissionIds.has(c.commission_id));
  const totalSelectedCents = selectedCommissions.reduce((sum, c) => sum + c.commission_cents, 0);

  const valesEmAberto = useMemo(() => {
    return (valesQuery.data?.vales ?? []).reduce((sum, v) => sum + v.amount, 0);
  }, [valesQuery.data]);

  const comissaoPeriodo = useMemo(() => {
    return commissions.reduce((sum, c) => sum + c.commission_cents, 0);
  }, [commissions]);

  const totalEmAberto = comissaoPeriodo - valesEmAberto;

  const selectedEmployee = employees.find((e) => e.id === selectedEmployeePublicId);

  function toggleCommissionId(id: string) {
    setSelectedCommissionIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAllCommissions(checked?: boolean) {
    if (checked) {
      setSelectedCommissionIds(new Set(commissions.map((c) => c.commission_id)));
    } else {
      setSelectedCommissionIds(new Set());
    }
  }

  function handleClosePayment(payload: ClosePaymentPayload) {
    closePayment.mutate(payload, {
      onSuccess: (data) => {
        setCloseModalOpen(false);
        setSelectedCommissionIds(new Set());
        const shouldPay = payload.createExpense || payload.registerCashOutflow;
        if (shouldPay && data.closure_public_id) {
          payClosure.mutate(
            {
              closurePublicId: data.closure_public_id,
              createExpense: payload.createExpense ?? false,
              registerCashOutflow: payload.registerCashOutflow ?? false,
              paymentMethod: payload.paymentMethod ?? null,
            },
            {
              onSuccess: (payData) => {
                const action = payload.registerCashOutflow ? "criado e pago" : "criado com despesa";
                const expense = payData.expense_public_id ? ` Despesa #${payData.expense_public_id}.` : "";
                toast.success(`Fechamento #${data.closure_public_id} ${action}. Valor líquido: ${formatCurrency(data.net_amount_cents ?? 0)}.${expense}`);
              },
              onError: (err) => {
                toast.warning(`Fechamento #${data.closure_public_id} criado, mas falha ao lançar: ${err.message}`);
              },
            }
          );
        } else {
          toast.success(`Fechamento #${data.closure_public_id} criado. Valor líquido: ${formatCurrency(data.net_amount_cents ?? 0)}`);
        }
      },
      onError: (err) => {
        toast.error(err.message);
      },
    });
  }

  function handlePayClosure(payload: PayClosurePayload) {
    payClosure.mutate(payload, {
      onSuccess: (data) => {
        const expense = data.expense_public_id ? ` Despesa #${data.expense_public_id}.` : "";
        toast.success(`Pagamento atualizado.${expense}`);
        setPayModalOpen(false);
        setSelectedClosure(null);
      },
      onError: (err) => {
        toast.error(err.message);
      },
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Pagamento</h1>
        <p className="mt-1 text-sm text-muted-foreground">Fechamento e pagamento de comissoes de colaboradores.</p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        {!isLocked && (
          <div className="flex-1">
            <label className="mb-1 block text-sm font-medium">Colaborador</label>
            <select
              value={selectedEmployeePublicId}
              onChange={(e) => {
                setSelectedEmployeePublicId(Number(e.target.value));
                setSelectedCommissionIds(new Set());
              }}
              className="min-h-[44px] w-full rounded-xl border border-border bg-card px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
            >
              <option value={0}>Selecione um colaborador</option>
              {employees.map((emp) => (
                <option key={emp.uuid ?? `emp-${emp.id}`} value={emp.id}>{emp.name}</option>
              ))}
            </select>
          </div>
        )}
        <div className="flex gap-2">
          <div>
            <label className="mb-1 block text-sm font-medium">De</label>
            <input
              type="date"
              value={periodFrom}
              onChange={(e) => setPeriodFrom(e.target.value)}
              className="min-h-[44px] rounded-xl border border-border bg-card px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Ate</label>
            <input
              type="date"
              value={periodTo}
              onChange={(e) => setPeriodTo(e.target.value)}
              className="min-h-[44px] rounded-xl border border-border bg-card px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
            />
          </div>
        </div>
      </div>

      <KpiCards
        valesEmAberto={valesEmAberto}
        comissaoPeriodo={comissaoPeriodo}
        totalEmAberto={totalEmAberto}
        isLoading={commissionsQuery.isLoading || valesQuery.isLoading}
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="text-sm text-muted-foreground">
          {selectedCommissionIds.size > 0 && (
            <span className="font-semibold text-foreground">
              {selectedCommissionIds.size} selecionado(s) — Total: {formatCurrency(totalSelectedCents)}
            </span>
          )}
        </div>
        {!isLocked && (
          <div className="flex gap-2">
            <Button
              type="button"
              className="min-h-[44px] rounded-full"
              disabled={selectedCommissionIds.size === 0 || closePayment.isPending}
              onClick={() => setCloseModalOpen(true)}
            >
              Fechar Pagamento
            </Button>
          </div>
        )}
      </div>

      <ComissoesTable
        commissions={commissions}
        isLoading={commissionsQuery.isLoading}
        selectedIds={isLocked ? new Set<string>() : selectedCommissionIds}
        onToggleId={isLocked ? () => undefined : toggleCommissionId}
        onToggleAll={isLocked ? () => undefined : toggleAllCommissions}
        readOnly={isLocked}
      />

      <ClosuresList
        closures={closures}
        isLoading={closuresQuery.isLoading}
        onViewStatement={(closure) => setStatementClosure(closure)}
        onPay={isLocked ? undefined : (closure) => {
          setSelectedClosure(closure);
          setPayModalOpen(true);
        }}
      />

      <FecharPagamentoModal
        open={closeModalOpen}
        onOpenChange={setCloseModalOpen}
        employeeName={selectedEmployee?.name ?? ""}
        employeePublicId={selectedEmployeePublicId}
        periodFrom={periodFrom}
        periodTo={periodTo}
        totalCommissionCents={totalSelectedCents}
        selectedCommissionIds={Array.from(selectedCommissionIds)}
        openVales={(valesQuery.data?.vales ?? []).map((v) => ({
          id: v.id,
          publicId: v.publicId,
          amount: v.amount,
          reason: v.reason,
        }))}
        isLoading={valesQuery.isLoading}
        onClose={handleClosePayment}
      />

      {selectedClosure && (
        <FazerPagamentoModal
          open={payModalOpen}
          onOpenChange={setPayModalOpen}
          closurePublicId={selectedClosure.public_id}
          employeeName={selectedEmployee?.name ?? ""}
          netAmountCents={selectedClosure.net_amount_cents}
          periodFrom={selectedClosure.period_from}
          periodTo={selectedClosure.period_to}
          isLoading={payClosure.isPending}
          onPay={handlePayClosure}
        />
      )}

      <ClosureStatementDialog
        open={statementClosure !== null}
        onOpenChange={(open) => {
          if (!open) setStatementClosure(null);
        }}
        closurePublicId={statementClosure?.public_id ?? null}
      />
    </div>
  );
}

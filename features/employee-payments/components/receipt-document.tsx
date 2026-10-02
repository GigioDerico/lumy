"use client";

import { Document, Page, Text, View, StyleSheet, Font } from "@react-pdf/renderer";
import { THEME_CATALOG, type VisualTheme } from "@/features/establishment-theme/theme";

Font.register({
  family: "Inter",
  fonts: [
    { src: "https://fonts.gstatic.com/s/inter/v18/UcCO3FwrK3iLTeHuS_nVMrMxCp50SjIw2boKoduKmMEVuLyfMZhrib2Bg-4.ttf", fontWeight: 400 },
    { src: "https://fonts.gstatic.com/s/inter/v18/UcCO3FwrK3iLTeHuS_nVMrMxCp50SjIw2boKoduKmMEVuGKYMZhrib2Bg-4.ttf", fontWeight: 600 },
    { src: "https://fonts.gstatic.com/s/inter/v18/UcCO3FwrK3iLTeHuS_nVMrMxCp50SjIw2boKoduKmMEVuFuYMZhrib2Bg-4.ttf", fontWeight: 700 },
  ],
});

function createStyles(visualTheme: VisualTheme) {
  const colors = THEME_CATALOG[visualTheme].colors;
  return StyleSheet.create({
  page: {
    padding: 48,
    fontFamily: "Inter",
    fontSize: 10,
    color: colors.foreground,
    lineHeight: 1.5,
  },
  header: {
    marginBottom: 24,
    borderBottom: `2px solid ${colors.primary}`,
    paddingBottom: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: 700,
    color: colors.primary,
    marginBottom: 12,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  headerLabel: {
    fontSize: 9,
    color: colors.mutedForeground,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  headerValue: {
    fontSize: 11,
    fontWeight: 600,
    color: colors.foreground,
  },
  statusBadge: {
    fontSize: 9,
    fontWeight: 700,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    textTransform: "uppercase",
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: 700,
    color: colors.primary,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 10,
    paddingBottom: 4,
    borderBottom: `1px solid ${colors.border}`,
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: colors.highlight,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 4,
    marginBottom: 2,
  },
  tableRow: {
    flexDirection: "row",
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderBottom: `1px solid ${colors.border}`,
  },
  colService: { flex: 3 },
  colValue: { flex: 2, textAlign: "right" },
  colDate: { flex: 2, textAlign: "right" },
  colReason: { flex: 3 },
  colAmount: { flex: 2, textAlign: "right" },
  th: { fontSize: 8, fontWeight: 700, color: colors.mutedForeground, textTransform: "uppercase" },
  td: { fontSize: 10, color: colors.foreground },
  tdValue: { fontSize: 10, fontWeight: 600, color: colors.foreground },
  divider: {
    borderTop: `1px dashed ${colors.border}`,
    marginVertical: 4,
  },
  totalRow: {
    flexDirection: "row",
    paddingHorizontal: 8,
    paddingVertical: 6,
    justifyContent: "flex-end",
  },
  totalLabel: {
    fontSize: 10,
    fontWeight: 700,
    color: colors.primary,
    width: 120,
    textAlign: "right",
    paddingRight: 16,
  },
  totalValue: {
    fontSize: 10,
    fontWeight: 700,
    color: colors.foreground,
    width: 100,
    textAlign: "right",
  },
  netSection: {
    marginTop: 16,
    padding: 16,
    backgroundColor: colors.highlight,
    borderRadius: 8,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  netLabel: {
    fontSize: 12,
    fontWeight: 700,
    color: colors.primary,
  },
  netValue: {
    fontSize: 16,
    fontWeight: 700,
    color: colors.primary,
  },
  footer: {
    marginTop: 32,
    paddingTop: 12,
    borderTop: `1px solid ${colors.border}`,
    fontSize: 8,
    color: colors.mutedForeground,
    textAlign: "center",
  },
  });
}

function fmtCurrency(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

interface CommissionItem {
  service_name: string;
  customer_name: string | null;
  commission_cents: number;
  date: string;
}

interface ValeItem {
  reason: string | null;
  amount_cents: number;
}

interface ClosureData {
  closure: {
    public_id: number;
    employee_name: string;
    period_from: string;
    period_to: string;
    total_commission_cents: number;
    total_vales_cents: number;
    net_amount_cents: number;
    status: string;
    created_at: string;
  };
  commissions: CommissionItem[];
  vales: ValeItem[];
}

export function ReceiptDocument({ data, visualTheme = "salon" }: { data: ClosureData; visualTheme?: VisualTheme }) {
  const { closure, commissions, vales } = data;
  const styles = createStyles(visualTheme);
  const statusLabel = closure.status === "paid" ? "Pago" : "Pendente";
  const statusColor = closure.status === "paid" ? "#0d9488" : "#d97706";
  const statusBg = closure.status === "paid" ? "#d1fae5" : "#fef3c7";

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Text style={styles.title}>Comprovante de Pagamento</Text>

          <View style={styles.headerRow}>
            <View>
              <Text style={styles.headerLabel}>Colaborador</Text>
              <Text style={styles.headerValue}>{closure.employee_name}</Text>
            </View>
            <View>
              <Text style={styles.headerLabel}>Status</Text>
              <Text
                style={{
                  ...styles.statusBadge,
                  color: statusColor,
                  backgroundColor: statusBg,
                }}
              >
                {statusLabel}
              </Text>
            </View>
          </View>

          <View style={{ ...styles.headerRow, marginTop: 8 }}>
            <View>
              <Text style={styles.headerLabel}>Periodo</Text>
              <Text style={styles.headerValue}>
                {closure.period_from} a {closure.period_to}
              </Text>
            </View>
            <View>
              <Text style={styles.headerLabel}>Fechamento</Text>
              <Text style={styles.headerValue}>#{closure.public_id}</Text>
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Servicos Realizados</Text>
          <View style={styles.tableHeader}>
            <Text style={[styles.th, styles.colService]}>Servico</Text>
            <Text style={[styles.th, styles.colValue]}>Comissao</Text>
            <Text style={[styles.th, styles.colDate]}>Data</Text>
          </View>
          {commissions.map((c, i) => (
            <View key={i} style={styles.tableRow}>
              <Text style={[styles.td, styles.colService]}>
                {c.service_name}
              </Text>
              <Text style={[styles.tdValue, styles.colValue]}>
                {fmtCurrency(c.commission_cents)}
              </Text>
              <Text style={[styles.td, styles.colDate]}>{c.date}</Text>
            </View>
          ))}
          <View style={styles.divider} />
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Subtotal comissoes</Text>
            <Text style={styles.totalValue}>
              {fmtCurrency(closure.total_commission_cents)}
            </Text>
          </View>
        </View>

        {vales.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Vales Abatidos</Text>
            <View style={styles.tableHeader}>
              <Text style={[styles.th, styles.colReason]}>Motivo</Text>
              <Text style={[styles.th, styles.colAmount]}>Valor</Text>
            </View>
            {vales.map((v, i) => (
              <View key={i} style={styles.tableRow}>
                <Text style={[styles.td, styles.colReason]}>
                  {v.reason || "Sem descricao"}
                </Text>
                <Text style={[styles.tdValue, styles.colAmount]}>
                  {fmtCurrency(v.amount_cents)}
                </Text>
              </View>
            ))}
            <View style={styles.divider} />
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Total abatimentos</Text>
              <Text style={styles.totalValue}>
                -{fmtCurrency(closure.total_vales_cents)}
              </Text>
            </View>
          </View>
        )}

        <View style={styles.netSection}>
          <Text style={styles.netLabel}>Valor Liquido</Text>
          <Text style={styles.netValue}>
            {fmtCurrency(closure.net_amount_cents)}
          </Text>
        </View>

        <View style={styles.footer}>
          <Text>
            Emitido em{" "}
            {new Date(closure.created_at).toLocaleDateString("pt-BR", {
              day: "2-digit",
              month: "2-digit",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })}
            {" — Lumy"}
          </Text>
        </View>
      </Page>
    </Document>
  );
}

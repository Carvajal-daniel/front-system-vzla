"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  DollarSign,
  Download,
  History,
  Pencil,
  RefreshCw,
  Trash2,
  Wallet,
  ExternalLink,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { ApiError, apiRequest } from "@/lib/api-client";
import { formatDateTimeInTimezone, formatPriceFromCents } from "@/lib/format";
import { useLocale } from "@/lib/i18n/locale-context";
import { useSession } from "@/components/ui/auth-guard";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { KpiCard, KpiCardSkeleton } from "@/components/ui/kpi-card";
import { usePageMotionReady } from "@/components/ui/page-motion";
import { SensitiveValue } from "@/components/ui/sensitive-value";
import { FinanceExpenseEditDialog } from "@/app/(owner)/_components/finance-expense-edit-dialog";
import type { FinanceExpense, PaymentMethod } from "@/lib/types/finance";

function formatIsoInTimezone(date: Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const year = parts.find((p) => p.type === "year")?.value ?? "2026";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  PIX: "PIX",
  CASH: "Dinheiro",
  CREDIT_CARD: "Cartão de Crédito",
  DEBIT_CARD: "Cartão de Débito",
  TRANSFER: "Transferência",
  OTHER: "Outro",
};

interface CashMovementApiItem {
  id: string;
  appointmentId: string | null;
  clientName: string | null;
  serviceName: string;
  clientPhone?: string | null;
  collaboratorName?: string | null;
  commissionInCents?: number | null;
  discountInCents?: number | null;
  netInCents?: number | null;
  receiptCode?: string | null;
  items?: Array<{ name: string; quantity?: number; amountInCents?: number }>;
  effectiveOn: string;
  occurredAt?: string;
  amountInCents: number;
  method: PaymentMethod;
  reversal: boolean;
  category?: string;
  description?: string;
}

interface CashMovementApiResponse {
  items: CashMovementApiItem[];
  hasMore: boolean;
  totalDiscountsCents?: number;
}

interface CashMovement {
  id: string;
  appointmentId?: string | null;
  clientName?: string | null;
  clientPhone?: string | null;
  serviceName?: string;
  collaboratorName?: string | null;
  commissionInCents?: number | null;
  discountInCents?: number | null;
  netInCents?: number | null;
  receiptCode?: string | null;
  items?: Array<{ name: string; quantity?: number; amountInCents?: number }>;
  type: "INCOME" | "OUTFLOW" | "DEDUCTION";
  description: string;
  amountCents: number;
  occurredAt: string;
  paymentMethod?: PaymentMethod | null;
  category?: string;
  expense?: FinanceExpense;
}

export default function FinancialStatementPage() {
  const { session } = useSession();
  const { locale } = useLocale();
  const timezone = session.company.timezone;
  const currency = session.company.currency ?? "BRL";

  const todayIso = useMemo(() => formatIsoInTimezone(new Date(), timezone), [timezone]);
  const [fromDate, setFromDate] = useState(() => {
    const [y, m] = todayIso.split("-").map(Number);
    return formatIsoInTimezone(new Date(Date.UTC(y, m - 1, 1)), timezone);
  });
  const [toDate, setToDate] = useState(() => {
    const [y, m] = todayIso.split("-").map(Number);
    return formatIsoInTimezone(new Date(Date.UTC(y, m, 0)), timezone);
  });

  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [movements, setMovements] = useState<CashMovement[]>([]);
  const [totalDiscountsCents, setTotalDiscountsCents] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const requestSeqRef = useRef(0);
  const [selectedMovement, setSelectedMovement] = useState<CashMovement | null>(null);
  const [editingExpense, setEditingExpense] = useState<FinanceExpense | null>(null);
  const [pendingDeleteExpense, setPendingDeleteExpense] = useState<FinanceExpense | null>(null);
  const [deletingExpense, setDeletingExpense] = useState(false);

  const loadData = useCallback(async () => {
    const seq = ++requestSeqRef.current;
    setLoading(true);
    try {
      const [cashMovementsRes, expensesRes] = await Promise.all([
        apiRequest<CashMovementApiResponse | CashMovementApiItem[]>("/finance/cash-movements", {
          query: { from: fromDate, to: toDate, page: 1 },
        }),
        apiRequest<{ items: FinanceExpense[] } | FinanceExpense[]>("/finance/expenses", {
          query: { from: fromDate, to: toDate, status: "PAID" },
        }).catch(() => ({ items: [] })),
      ]);

      const unified: CashMovement[] = [];

      // Suporta tanto o contrato paginado atual ({ items, hasMore, totalDiscountsCents }) quanto array legado.
      const rawMovements = Array.isArray(cashMovementsRes)
        ? cashMovementsRes
        : cashMovementsRes?.items ?? [];
      const discounts = Array.isArray(cashMovementsRes)
        ? 0
        : Number(cashMovementsRes?.totalDiscountsCents ?? 0);

      for (const m of rawMovements) {
        const isOutflow = Boolean(m.reversal);
        const category = m.category ?? "RECEIPT";
        const fallbackDescription = isOutflow
          ? `Estorno / Reembolso · ${m.serviceName}`
          : m.clientName
            ? `${m.serviceName} (${m.clientName})`
            : m.serviceName || "Recebimento de Comanda";

        unified.push({
          id: `${category}-${m.id}-${isOutflow ? "OUT" : "IN"}`,
          appointmentId: m.appointmentId,
          clientName: m.clientName,
          clientPhone: m.clientPhone,
          serviceName: m.serviceName,
          collaboratorName: m.collaboratorName,
          commissionInCents: m.commissionInCents,
          discountInCents: m.discountInCents,
          netInCents: m.netInCents,
          receiptCode: m.receiptCode,
          items: m.items,
          type: isOutflow ? "OUTFLOW" : /discount|desconto|sangria|withdrawal/i.test(`${category} ${m.description ?? ""}`) ? "DEDUCTION" : "INCOME",
          description: m.description || fallbackDescription,
          amountCents: Math.abs(Number(m.amountInCents ?? 0)),
          occurredAt: m.occurredAt || `${m.effectiveOn}T12:00:00.000Z`,
          paymentMethod: m.method,
          category,
        });
      }

      // Converte despesas pagas como saídas
      const rawExpenses = Array.isArray(expensesRes) ? expensesRes : expensesRes.items ?? [];
      for (const exp of rawExpenses) {
        unified.push({
          id: `EXPENSE-${exp.id}`,
          type: "OUTFLOW",
          description: exp.description,
          amountCents: Math.abs(Number(exp.amountCents ?? 0)),
          occurredAt: exp.paidAt || `${exp.dueDate}T12:00:00.000Z`,
          paymentMethod: exp.paymentMethod,
          category: exp.category,
          expense: exp,
        });
      }

      // Ordena cronologicamente decrescente
      unified.sort((a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime());
      if (seq !== requestSeqRef.current) return;
      setTotalDiscountsCents(discounts);
      setMovements(unified);
    } catch {
      if (seq === requestSeqRef.current) {
        toast.error("Erro ao carregar extrato financeiro.");
      }
    } finally {
      if (seq === requestSeqRef.current) {
        setHasLoadedOnce(true);
        setLoading(false);
      }
    }
  }, [fromDate, toDate]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadData();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadData]);

  // Filtra por categoria
  const filteredMovements = useMemo(() => {
    return movements.filter((m) => {
      if (categoryFilter === "INCOME") return m.type === "INCOME";
      if (categoryFilter === "OUTFLOW") return m.type === "OUTFLOW";
      if (categoryFilter === "DEDUCTION") return /discount|desconto|sangria|withdrawal/i.test(`${m.category ?? ""} ${m.description}`);
      return true;
    });
  }, [movements, categoryFilter]);

  // 4 KPIs
  const totals = useMemo(() => {
    let incomeCents = 0;
    let outflowCents = 0;

    for (const m of movements) {
      if (m.type === "INCOME") incomeCents += m.amountCents;
      else if (m.type === "OUTFLOW") outflowCents += m.amountCents;
    }

    const netPeriodCents = incomeCents - outflowCents;
    const discountCents = totalDiscountsCents;

    return { incomeCents, outflowCents, discountCents, netPeriodCents };
  }, [movements, totalDiscountsCents]);

  // Excluir / estornar despesa lançada por engano e recalcular os KPIs do período imediatamente.
  const confirmDeleteExpense = async () => {
    if (!pendingDeleteExpense) return;
    setDeletingExpense(true);
    try {
      await apiRequest(`/finance/expenses/${pendingDeleteExpense.id}`, { method: "DELETE" });
      toast.success("Despesa excluída/estornada com sucesso!");
      setPendingDeleteExpense(null);
      setSelectedMovement(null);
      void loadData();
    } catch (error) {
      if (error instanceof ApiError && error.code === "FINANCE_EXPENSE_INVENTORY_LINKED") {
        toast.error(
          "Esta despesa pertence a uma movimentação manual de estoque e deve ser ajustada no módulo de Estoque.",
        );
      } else {
        toast.error("Não foi possível excluir a despesa.");
      }
    } finally {
      setDeletingExpense(false);
    }
  };

  // Exportação CSV
  const handleExportCsv = () => {
    if (filteredMovements.length === 0) {
      toast.warning("Não há movimentações para exportar.");
      return;
    }

    const headers = ["Data e Hora", "Tipo", "Descrição", "Meio de Pagamento", "Valor (R$)"];
    const rows = filteredMovements.map((m) => {
      const dt = formatDateTimeInTimezone(m.occurredAt, timezone, locale);
      const typeLabel = m.type === "INCOME" ? "Entrada" : "Saída";
      const valueFormatted = ((m.type === "OUTFLOW" ? -1 : 1) * (m.amountCents / 100)).toFixed(2);

      return [
        `"${dt}"`,
        `"${typeLabel}"`,
        `"${m.description.replace(/"/g, '""')}"`,
        `"${m.paymentMethod || "Caixa"}"`,
        valueFormatted,
      ].join(",");
    });

    const csvContent = "\uFEFF" + [headers.join(","), ...rows].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `extrato_financeiro_${fromDate}_a_${toDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success("Extrato CSV exportado com sucesso!");
  };

  const isInitialLoading = !hasLoadedOnce;
  const isRefreshing = loading && hasLoadedOnce;

  usePageMotionReady(!isInitialLoading);

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-ink flex items-center gap-2">
            <History className="size-6 text-accent" />
            Controle Financeiro / Extrato
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-ink-muted">
            Histórico cronológico detalhado de todas as entradas de comandas e saídas de caixa.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={loading || filteredMovements.length === 0}
            className="flex items-center gap-2 rounded-xl bg-accent px-3.5 py-2 text-xs font-semibold text-accent-ink hover:bg-accent-hover transition-colors disabled:opacity-50 cursor-pointer shadow-xs"
          >
            <Download size={14} />
            Salvar em CSV
          </button>

          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            className="grid size-9 place-items-center rounded-xl border border-border-subtle bg-surface text-ink-secondary hover:text-ink disabled:opacity-50 transition-colors"
            title="Atualizar extrato"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {isInitialLoading ? (
        <div className="space-y-6" aria-busy="true" aria-label="Carregando extrato financeiro">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((idx) => (
              <KpiCardSkeleton key={idx} />
            ))}
          </div>
          <div className="h-16 animate-pulse rounded-2xl border border-border-subtle bg-surface" />
          <div className="h-72 animate-pulse rounded-2xl border border-border-subtle bg-surface" />
        </div>
      ) : (
        <div className={`space-y-6 transition-opacity duration-[250ms] ${isRefreshing ? "opacity-60" : "opacity-100"}`} aria-busy={isRefreshing}>
          {/* Bloco 1 (0ms): 4 KPIs do Extrato */}
          <div data-motion-block="1" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              variant="success"
              valueTone="success"
              onClick={() => setCategoryFilter(categoryFilter === "INCOME" ? "ALL" : "INCOME")}
              active={categoryFilter === "INCOME"}
              label="Receitas do Período"
              icon={<ArrowDownLeft className="size-4" aria-hidden="true" />}
              value={
                <SensitiveValue>
                  <span data-motion="count" className="tabular-nums">
                    {formatPriceFromCents(totals.incomeCents, locale, currency)}
                  </span>
                </SensitiveValue>
              }
              subtitle="Entradas de serviços e vendas"
            />

            <KpiCard
              variant="danger"
              valueTone="danger"
              onClick={() => setCategoryFilter(categoryFilter === "OUTFLOW" ? "ALL" : "OUTFLOW")}
              active={categoryFilter === "OUTFLOW"}
              label="Despesas Pagas"
              icon={<ArrowUpRight className="size-4" aria-hidden="true" />}
              value={
                <>
                  -
                  <SensitiveValue>
                    <span data-motion="count" className="tabular-nums">
                      {formatPriceFromCents(totals.outflowCents, locale, currency)}
                    </span>
                  </SensitiveValue>
                </>
              }
              subtitle="Saídas operacionais liquidadas"
            />

            <KpiCard
              variant="neutral"
              onClick={() => setCategoryFilter(categoryFilter === "DEDUCTION" ? "ALL" : "DEDUCTION")}
              active={categoryFilter === "DEDUCTION"}
              label="Descontos / Sangrias"
              icon={<DollarSign className="size-4" aria-hidden="true" />}
              value={
                <SensitiveValue>
                  <span data-motion="count" className="tabular-nums">
                    {formatPriceFromCents(totals.discountCents, locale, currency)}
                  </span>
                </SensitiveValue>
              }
              subtitle="Descontos e retiradas registradas"
            />

            <KpiCard
              variant={totals.netPeriodCents >= 0 ? "accent" : "danger"}
              valueTone={totals.netPeriodCents >= 0 ? "success" : "danger"}
              onClick={() => setCategoryFilter("ALL")}
              active={categoryFilter === "ALL"}
              label="Saldo Operacional Líquido"
              icon={<Wallet className="size-4" aria-hidden="true" />}
              value={
                <SensitiveValue>
                  <span data-motion="count" className="tabular-nums">
                    {formatPriceFromCents(totals.netPeriodCents, locale, currency)}
                  </span>
                </SensitiveValue>
              }
              subtitle="Resultado financeiro do período"
            />
          </div>

          {/* Barra de Filtros */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface p-4 shadow-xs">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-ink-secondary">Período:</span>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="rounded-lg border border-border-subtle bg-canvas/40 px-2.5 py-1.5 text-xs text-ink"
                />
                <span className="text-ink-muted">até</span>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="rounded-lg border border-border-subtle bg-canvas/40 px-2.5 py-1.5 text-xs text-ink"
                />
              </div>

              <div className="flex items-center gap-2">
                <span className="font-semibold text-ink-secondary">Tipo:</span>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="rounded-lg border border-border-subtle bg-canvas/40 px-2.5 py-1.5 text-xs text-ink"
                >
                  <option value="ALL">Todas as Movimentações</option>
                  <option value="INCOME">Apenas Entradas (Receitas)</option>
                  <option value="OUTFLOW">Apenas Saídas (Despesas)</option>
                  <option value="DEDUCTION">Descontos e sangrias</option>
                </select>
              </div>
            </div>

            <span className="text-xs text-ink-muted">{filteredMovements.length} lançamento(s)</span>
          </div>

          {/* Bloco 3 (180ms): Tabela de Extrato como bloco único suave */}
          <div data-motion-block="3" className="rounded-2xl border border-border-subtle bg-surface shadow-xs overflow-hidden">
            {filteredMovements.length === 0 ? (
          <div className="py-16 text-center text-xs text-ink-muted">
            Nenhuma movimentação registrada no período selecionado.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-canvas/50 border-b border-border-subtle text-ink-muted font-semibold">
                <tr>
                  <th className="py-3 px-4">Data e Hora</th>
                  <th className="py-3 px-4">Tipo</th>
                  <th className="py-3 px-4">Descrição</th>
                  <th className="py-3 px-4">Meio de Pagamento</th>
                  <th className="py-3 px-4 text-right">Valor</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle/50">
                {filteredMovements.map((m) => {
                  const dateStr = formatDateTimeInTimezone(m.occurredAt, timezone, locale);
                  const isIncome = m.type === "INCOME";

                  return (
                    <tr key={m.id} tabIndex={0} role="button" onClick={() => setSelectedMovement(m)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setSelectedMovement(m); } }} className="cursor-pointer hover:bg-canvas/30 focus-visible:outline-2 focus-visible:outline-accent transition-colors">
                      <td className="py-3 px-4 font-mono font-medium text-ink whitespace-nowrap">
                        {dateStr}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        {isIncome ? (
                          <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                            <ArrowUpRight size={12} />
                            Entrada
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[10px] font-semibold text-rose-500">
                            <ArrowDownLeft size={12} />
                            Saída
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 min-w-[200px]">
                        <p className="font-semibold text-ink">{m.description}</p>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap text-ink-secondary">
                        {(m.paymentMethod && PAYMENT_METHOD_LABELS[m.paymentMethod]) || m.paymentMethod || "Caixa Geral"}
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap font-bold text-sm">
                        <span
                          className={
                            isIncome
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-rose-600 dark:text-rose-400"
                          }
                        >
                          {isIncome ? "+" : "-"}
                          <SensitiveValue>
                            {formatPriceFromCents(m.amountCents, locale, currency)}
                          </SensitiveValue>
                        </span>
                      </td>

                      <td
                        className="py-3 px-4 text-right whitespace-nowrap"
                        onClick={(event) => event.stopPropagation()}
                      >
                        {m.expense ? (
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingExpense(m.expense!)}
                              className="rounded-lg border border-border-subtle bg-surface p-1.5 text-ink-secondary hover:text-accent hover:border-accent/40 transition-colors cursor-pointer"
                              title="Editar despesa"
                              aria-label={`Editar despesa ${m.description}`}
                            >
                              <Pencil size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (m.expense?.externalSourceType === "INVENTORY_MOVEMENT") {
                                  toast.warning(
                                    "Despesa vinculada a movimentação manual de estoque. Ajuste pelo módulo de Estoque.",
                                  );
                                  return;
                                }
                                setPendingDeleteExpense(m.expense!);
                              }}
                              className="rounded-lg border border-border-subtle bg-surface p-1.5 text-ink-muted hover:text-rose-500 hover:border-rose-500/30 transition-colors cursor-pointer"
                              title={
                                m.expense.externalSourceType === "INVENTORY_MOVEMENT"
                                  ? "Vinculada a movimentação manual de estoque"
                                  : "Excluir / Estornar despesa"
                              }
                              aria-label={`Excluir despesa ${m.description}`}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-ink-muted">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
          </div>
        </div>
      )}

      {selectedMovement && <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-xs sm:items-center sm:p-4" onClick={() => setSelectedMovement(null)}>
        <section role="dialog" aria-modal="true" aria-labelledby="movement-details-title" onClick={(event) => event.stopPropagation()} className="max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-t-2xl border border-border-subtle bg-surface p-5 shadow-xl sm:rounded-2xl">
          <header className="mb-4 flex items-start justify-between gap-3">
            <div><h2 id="movement-details-title" className="text-lg font-bold text-ink">Detalhes da transação</h2><p className="text-xs text-ink-muted">{selectedMovement.receiptCode ?? selectedMovement.id}</p></div>
            <button type="button" onClick={() => setSelectedMovement(null)} aria-label="Fechar detalhes" className="grid size-9 cursor-pointer place-items-center rounded-lg text-ink-secondary hover:bg-subtle"><X size={18} /></button>
          </header>
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div><dt className="text-xs text-ink-muted">Data e hora</dt><dd className="font-medium text-ink">{formatDateTimeInTimezone(selectedMovement.occurredAt, timezone, locale)}</dd></div>
            <div><dt className="text-xs text-ink-muted">Tipo</dt><dd className="font-medium text-ink">{selectedMovement.type === "INCOME" ? "Entrada" : selectedMovement.type === "DEDUCTION" ? "Desconto / sangria" : "Saída"}</dd></div>
            <div className="sm:col-span-2"><dt className="text-xs text-ink-muted">Descrição / itens</dt><dd className="font-medium text-ink">{selectedMovement.description}</dd>
              {selectedMovement.items?.map((item, index) => <p key={`${item.name}-${index}`} className="mt-1 text-xs text-ink-secondary">{item.quantity ?? 1}× {item.name}{typeof item.amountInCents === "number" ? ` · ${formatPriceFromCents(item.amountInCents, locale, currency)}` : ""}</p>)}
            </div>
            {selectedMovement.clientName && <div><dt className="text-xs text-ink-muted">Cliente</dt><dd className="font-medium text-ink">{selectedMovement.clientName}</dd></div>}
            {selectedMovement.clientPhone && <div><dt className="text-xs text-ink-muted">WhatsApp</dt><dd className="font-medium text-ink">{selectedMovement.clientPhone}</dd></div>}
            {selectedMovement.serviceName && <div><dt className="text-xs text-ink-muted">Serviço</dt><dd className="font-medium text-ink">{selectedMovement.serviceName}</dd></div>}
            {selectedMovement.collaboratorName && <div><dt className="text-xs text-ink-muted">Profissional</dt><dd className="font-medium text-ink">{selectedMovement.collaboratorName}</dd></div>}
            <div><dt className="text-xs text-ink-muted">Forma de pagamento</dt><dd className="font-medium text-ink">{(selectedMovement.paymentMethod && PAYMENT_METHOD_LABELS[selectedMovement.paymentMethod]) || selectedMovement.paymentMethod || "Caixa Geral"}</dd></div>
            <div><dt className="text-xs text-ink-muted">Valor bruto</dt><dd className="font-medium text-ink">{formatPriceFromCents(selectedMovement.amountCents, locale, currency)}</dd></div>
            {selectedMovement.discountInCents != null && <div><dt className="text-xs text-ink-muted">Descontos</dt><dd className="font-medium text-ink">{formatPriceFromCents(selectedMovement.discountInCents, locale, currency)}</dd></div>}
            {selectedMovement.netInCents != null && <div><dt className="text-xs text-ink-muted">Valor líquido</dt><dd className="font-medium text-ink">{formatPriceFromCents(selectedMovement.netInCents, locale, currency)}</dd></div>}
            {selectedMovement.commissionInCents != null && <div><dt className="text-xs text-ink-muted">Comissão</dt><dd className="font-medium text-ink">{formatPriceFromCents(selectedMovement.commissionInCents, locale, currency)}</dd></div>}
          </dl>
          {selectedMovement.appointmentId && <a href={`/owner/finance?receiptId=${encodeURIComponent(selectedMovement.appointmentId)}`} className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-accent-ink hover:bg-accent-hover"><ExternalLink size={15} />Abrir comanda / recibo</a>}
          {selectedMovement.expense && (
            <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-border-subtle pt-4">
              <button
                type="button"
                onClick={() => {
                  const target = selectedMovement.expense!;
                  setSelectedMovement(null);
                  setEditingExpense(target);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:border-accent transition-colors cursor-pointer"
              >
                <Pencil size={13} />
                Editar despesa
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = selectedMovement.expense!;
                  if (target.externalSourceType === "INVENTORY_MOVEMENT") {
                    toast.warning(
                      "Despesa vinculada a movimentação manual de estoque. Ajuste pelo módulo de Estoque.",
                    );
                    return;
                  }
                  setPendingDeleteExpense(target);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 transition-colors cursor-pointer"
              >
                <Trash2 size={13} />
                Excluir / Estornar
              </button>
            </div>
          )}
        </section>
      </div>}

      <FinanceExpenseEditDialog
        expense={editingExpense}
        todayIso={todayIso}
        onClose={() => setEditingExpense(null)}
        onSaved={() => void loadData()}
      />

      <ConfirmDialog
        open={Boolean(pendingDeleteExpense)}
        title="Excluir / Estornar despesa"
        description={
          pendingDeleteExpense
            ? `Tem certeza que deseja excluir "${pendingDeleteExpense.description}"? Os totais e o saldo operacional líquido do período serão recalculados imediatamente.`
            : "Tem certeza que deseja excluir esta despesa?"
        }
        confirmLabel="Excluir / Estornar"
        variant="danger"
        busy={deletingExpense}
        onCancel={() => setPendingDeleteExpense(null)}
        onConfirm={() => {
          void confirmDeleteExpense();
        }}
      />
    </div>
  );
}

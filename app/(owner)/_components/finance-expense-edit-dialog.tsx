"use client";

import { useState } from "react";
import { Pencil, X } from "lucide-react";
import { toast } from "sonner";
import { ApiError, apiRequest } from "@/lib/api-client";
import type { FinanceExpense, PaymentMethod } from "@/lib/types/finance";

interface FinanceExpenseEditDialogProps {
  expense: FinanceExpense | null;
  todayIso: string;
  onClose: () => void;
  onSaved: () => void;
}

const PAYMENT_METHOD_OPTIONS: Array<{ value: PaymentMethod; label: string }> = [
  { value: "PIX", label: "PIX" },
  { value: "CASH", label: "Dinheiro" },
  { value: "DEBIT_CARD", label: "Cartão de Débito" },
  { value: "CREDIT_CARD", label: "Cartão de Crédito" },
  { value: "TRANSFER", label: "Transferência" },
  { value: "OTHER", label: "Outro" },
];

// Modal reutilizável para corrigir lançamentos de despesa (descrição, valor, meio de pagamento, data e status)
// tanto no Extrato Financeiro quanto em Contas a Pagar e a Receber.
export function FinanceExpenseEditDialog({
  expense,
  todayIso,
  onClose,
  onSaved,
}: FinanceExpenseEditDialogProps) {
  if (!expense) return null;
  return (
    <FinanceExpenseEditForm
      key={expense.id}
      expense={expense}
      todayIso={todayIso}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}

function FinanceExpenseEditForm({
  expense,
  todayIso,
  onClose,
  onSaved,
}: {
  expense: FinanceExpense;
  todayIso: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [description, setDescription] = useState(expense.description);
  const [amount, setAmount] = useState((expense.amountCents / 100).toFixed(2).replace(".", ","));
  const [dueDate, setDueDate] = useState(expense.dueDate);
  const [status, setStatus] = useState<"PAID" | "PENDING">(
    expense.status === "PAID" ? "PAID" : "PENDING",
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(expense.paymentMethod ?? "PIX");
  const [paidOn, setPaidOn] = useState(
    expense.paidOn ?? (expense.dueDate <= todayIso ? expense.dueDate : todayIso),
  );
  const [saving, setSaving] = useState(false);

  const isInventoryLinked = expense.externalSourceType === "INVENTORY_MOVEMENT";

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const cleanDescription = description.trim();
    if (!cleanDescription) {
      toast.warning("Informe a descrição da despesa.");
      return;
    }

    const parsedValue = Number(amount.replace(/\./g, "").replace(",", "."));
    const amountCents = Math.round(parsedValue * 100);
    if (!Number.isFinite(amountCents) || amountCents <= 0) {
      toast.warning("Informe um valor válido maior que zero.");
      return;
    }

    if (status === "PAID" && paidOn > todayIso) {
      toast.warning("A data de pagamento não pode ser futura.");
      return;
    }

    setSaving(true);
    try {
      const body: Record<string, unknown> = {
        description: cleanDescription,
        dueDate,
        status,
        ...(isInventoryLinked ? {} : { amountCents }),
        ...(status === "PAID"
          ? { paymentMethod, paidOn }
          : { paymentMethod: null, paidOn: null }),
      };

      await apiRequest(`/finance/expenses/${expense.id}`, {
        method: "PATCH",
        body,
      });

      toast.success("Despesa atualizada com sucesso!");
      onSaved();
      onClose();
    } catch (error) {
      if (error instanceof ApiError && error.code === "FINANCE_EXPENSE_INVENTORY_LINKED") {
        toast.error(
          "Esta despesa está vinculada a uma movimentação manual de estoque. Ajuste o valor pelo módulo de Estoque.",
        );
      } else if (error instanceof ApiError && error.code === "FINANCE_INVALID_PAYMENT_DAY") {
        toast.error("A data de pagamento não pode ser posterior à data de hoje.");
      } else {
        toast.error("Não foi possível atualizar a despesa.");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-expense-dialog-title"
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-border-subtle bg-surface p-5 shadow-2xl space-y-4"
      >
        <header className="flex items-center justify-between gap-2">
          <h3
            id="edit-expense-dialog-title"
            className="text-base font-bold text-ink flex items-center gap-2"
          >
            <Pencil size={16} className="text-accent" aria-hidden="true" />
            Editar Despesa
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal de edição"
            className="grid size-8 cursor-pointer place-items-center rounded-lg text-ink-secondary hover:bg-subtle"
          >
            <X size={16} />
          </button>
        </header>

        {isInventoryLinked && (
          <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-700 dark:text-amber-300">
            Despesa vinculada a movimentação manual de estoque: você pode ajustar descrição, data e pagamento; para alterar o valor, ajuste no Estoque.
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div>
            <label htmlFor="edit-expense-description" className="font-semibold text-ink-secondary block mb-1">
              Descrição
            </label>
            <input
              id="edit-expense-description"
              type="text"
              required
              maxLength={240}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className="w-full rounded-xl border border-border-subtle bg-canvas/40 px-3 py-2 text-ink"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="edit-expense-amount" className="font-semibold text-ink-secondary block mb-1">
                Valor (R$)
              </label>
              <input
                id="edit-expense-amount"
                type="text"
                required
                disabled={isInventoryLinked}
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                className="w-full rounded-xl border border-border-subtle bg-canvas/40 px-3 py-2 text-ink font-mono disabled:opacity-60"
              />
            </div>

            <div>
              <label htmlFor="edit-expense-status" className="font-semibold text-ink-secondary block mb-1">
                Status
              </label>
              <select
                id="edit-expense-status"
                value={status}
                onChange={(event) => setStatus(event.target.value as "PAID" | "PENDING")}
                className="w-full rounded-xl border border-border-subtle bg-canvas/40 px-3 py-2 text-ink"
              >
                <option value="PAID">Pago</option>
                <option value="PENDING">Pendente</option>
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="edit-expense-due-date" className="font-semibold text-ink-secondary block mb-1">
                Data de Vencimento
              </label>
              <input
                id="edit-expense-due-date"
                type="date"
                required
                value={dueDate}
                onChange={(event) => setDueDate(event.target.value)}
                className="w-full rounded-xl border border-border-subtle bg-canvas/40 px-3 py-2 text-ink"
              />
            </div>

            {status === "PAID" && (
              <div>
                <label htmlFor="edit-expense-paid-on" className="font-semibold text-ink-secondary block mb-1">
                  Data do Pagamento
                </label>
                <input
                  id="edit-expense-paid-on"
                  type="date"
                  required
                  max={todayIso}
                  value={paidOn}
                  onChange={(event) => setPaidOn(event.target.value)}
                  className="w-full rounded-xl border border-border-subtle bg-canvas/40 px-3 py-2 text-ink"
                />
              </div>
            )}
          </div>

          {status === "PAID" && (
            <div>
              <label htmlFor="edit-expense-method" className="font-semibold text-ink-secondary block mb-1">
                Meio de Pagamento
              </label>
              <select
                id="edit-expense-method"
                value={paymentMethod}
                onChange={(event) => setPaymentMethod(event.target.value as PaymentMethod)}
                className="w-full rounded-xl border border-border-subtle bg-canvas/40 px-3 py-2 text-ink"
              >
                {PAYMENT_METHOD_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-ink-secondary hover:text-ink transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-accent px-4 py-2 font-bold text-accent-ink hover:bg-accent-hover transition-colors disabled:opacity-50 cursor-pointer"
            >
              {saving ? "Salvando..." : "Salvar Alterações"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

"use client";

import { Loader2, Printer } from "lucide-react";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { formatDateTimeInTimezone, formatPriceFromCents } from "@/lib/format";
import { useLocale } from "@/lib/i18n/locale-context";
import type { Currency, PaymentMethod } from "@/lib/types/finance";
import "./receipt-print.css";

export interface PrintableReceiptItem {
  id: string;
  name: string;
  quantity: number;
  unitPriceCents: number;
  subtotalCents: number;
  collaboratorName?: string | null;
}

export interface PrintableReceiptPayment {
  id: string;
  method: PaymentMethod;
  amountCents: number;
  paidAt?: string;
}

export interface PrintableReceiptData {
  companyName: string;
  companyPhone?: string | null;
  companyAddress?: string | null;
  companyDocument?: string | null;
  receiptCode: string;
  issuedAt: string;
  clientName: string;
  clientPhone?: string | null;
  clientDocument?: string | null;
  professionals: string[];
  items: PrintableReceiptItem[];
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
  paidCents: number;
  openInCents: number;
  payments: PrintableReceiptPayment[];
  notes?: string | null;
  currency: Currency | string;
  timezone: string;
}

export function PrintableReceipt({
  data,
  onSendWhatsApp,
  sendingWhatsApp = false,
}: {
  data: PrintableReceiptData;
  onSendWhatsApp?: () => void;
  sendingWhatsApp?: boolean;
}) {
  const { locale, t } = useLocale();
  const isEs = locale === "es";
  const money = (cents: number) => formatPriceFromCents(cents, locale, data.currency);
  const isPaid = data.openInCents <= 0 && (data.totalCents === 0 || data.paidCents > 0);

  return (
    <div className="space-y-3">
      {/* Comprovante profissional de alto contraste (sempre fundo branco e texto escuro para leitura e impressão nítida) */}
      <div className="receipt-print-sheet rounded-2xl border border-[#E5E7EB] bg-white p-5 text-xs text-[#111827] shadow-xs space-y-4">
        {/* Cabeçalho da Barbearia / Empresa */}
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E5E7EB] pb-3.5">
          <div className="space-y-0.5">
            <h3 className="text-base font-bold tracking-tight text-[#111827]">{data.companyName}</h3>
            {data.companyAddress && (
              <p className="text-[11px] text-[#4B5563]">{data.companyAddress}</p>
            )}
            {data.companyPhone && (
              <p className="text-[11px] font-mono text-[#4B5563]">{data.companyPhone}</p>
            )}
            {data.companyDocument && (
              <p className="text-[11px] text-[#6B7280]">
                {isEs ? "Doc. Fiscal:" : "Doc. Fiscal:"} {data.companyDocument}
              </p>
            )}
          </div>

          <div className="text-right space-y-0.5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
              {isEs ? "Comprobante / Recibo" : "Comprovante / Recibo"}
            </p>
            <p className="font-mono text-sm font-bold text-[#111827]">{data.receiptCode}</p>
            <p className="text-[11px] text-[#4B5563] tabular-nums">
              {isEs ? "Emitido:" : "Emitido em:"}{" "}
              {formatDateTimeInTimezone(data.issuedAt, data.timezone, locale)}
            </p>
          </div>
        </header>

        {/* Dados do Cliente e Profissionais */}
        <section className="grid gap-3 sm:grid-cols-2 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-3">
          <div className="space-y-0.5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
              {isEs ? "Cliente" : "Cliente"}
            </p>
            <p className="font-semibold text-[#111827]">{data.clientName}</p>
            {data.clientPhone && (
              <p className="text-[11px] font-mono text-[#4B5563]">{data.clientPhone}</p>
            )}
            {data.clientDocument && (
              <p className="text-[11px] text-[#6B7280]">{data.clientDocument}</p>
            )}
          </div>

          <div className="space-y-0.5 sm:text-right">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
              {isEs ? "Profesional(es)" : "Profissional(is)"}
            </p>
            <p className="font-semibold text-[#111827]">
              {data.professionals.length > 0 ? data.professionals.join(", ") : "—"}
            </p>
            <div className="pt-1">
              <span
                className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-bold ${
                  isPaid
                    ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]"
                    : "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]"
                }`}
              >
                {isPaid
                  ? isEs
                    ? "Pagado"
                    : "Pago"
                  : isEs
                    ? `Saldo pendiente: ${money(data.openInCents)}`
                    : `Saldo pendente: ${money(data.openInCents)}`}
              </span>
            </div>
          </div>
        </section>

        {/* Tabela detalhada de Serviços e Produtos */}
        <section className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[#111827]">
            <thead className="border-b border-[#E5E7EB] text-[11px] text-[#4B5563]">
              <tr>
                <th className="py-2 pr-2 font-semibold">
                  {isEs ? "Servicio / Producto" : "Serviço / Produto"}
                </th>
                <th className="py-2 px-2 text-center font-semibold">
                  {isEs ? "Cant." : "Qtd"}
                </th>
                <th className="py-2 px-2 text-right font-semibold">
                  {isEs ? "Unitario" : "Unitário"}
                </th>
                <th className="py-2 pl-2 text-right font-semibold">
                  {isEs ? "Subtotal" : "Subtotal"}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {data.items.map((item) => (
                <tr key={item.id}>
                  <td className="py-2 pr-2">
                    <p className="font-semibold text-[#111827]">{item.name}</p>
                    {item.collaboratorName && (
                      <p className="text-[10px] text-[#6B7280]">{item.collaboratorName}</p>
                    )}
                  </td>
                  <td className="py-2 px-2 text-center tabular-nums text-[#374151]">
                    {item.quantity}
                  </td>
                  <td className="py-2 px-2 text-right tabular-nums text-[#374151]">
                    {money(item.unitPriceCents)}
                  </td>
                  <td className="py-2 pl-2 text-right font-semibold tabular-nums text-[#111827]">
                    {money(item.subtotalCents)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* Totais e Descontos */}
        <section className="border-t border-[#E5E7EB] pt-3 space-y-1 tabular-nums">
          <div className="flex justify-between text-[#4B5563]">
            <span>{isEs ? "Subtotal" : "Subtotal"}</span>
            <span>{money(data.subtotalCents)}</span>
          </div>
          {data.discountCents > 0 && (
            <div className="flex justify-between text-[#B91C1C]">
              <span>{isEs ? "Descuentos / Fidelidad" : "Descontos / Fidelidade"}</span>
              <span>- {money(data.discountCents)}</span>
            </div>
          )}
          <div className="flex justify-between border-t border-[#E5E7EB] pt-1.5 text-sm font-bold text-[#111827]">
            <span>{isEs ? "Total" : "Total"}</span>
            <span>{money(data.totalCents)}</span>
          </div>
          <div className="flex justify-between text-[#065F46] font-semibold">
            <span>{isEs ? "Total Pagado" : "Total Pago"}</span>
            <span>{money(data.paidCents)}</span>
          </div>
          {data.openInCents > 0 && (
            <div className="flex justify-between text-[#92400E] font-semibold">
              <span>{isEs ? "Saldo Pendiente" : "Saldo Pendente"}</span>
              <span>{money(data.openInCents)}</span>
            </div>
          )}
        </section>

        {/* Formas de Pagamento */}
        <section className="border-t border-[#E5E7EB] pt-3 space-y-1.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
            {isEs ? "Forma(s) de Pago" : "Forma(s) de Pagamento"}
          </p>
          {data.payments.length > 0 ? (
            <ul className="space-y-1">
              {data.payments.map((payment) => (
                <li key={payment.id} className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#111827]">
                    {t.finance.paymentMethods[payment.method] ?? payment.method}
                  </span>
                  <span className="font-semibold tabular-nums text-[#111827]">
                    {money(payment.amountCents)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[11px] text-[#6B7280]">
              {isEs ? "Sin pagos registrados todavía." : "Nenhum pagamento registrado até o momento."}
            </p>
          )}
        </section>

        {data.notes && (
          <section className="border-t border-[#E5E7EB] pt-2 text-[11px] text-[#4B5563]">
            <span className="font-semibold text-[#111827]">{isEs ? "Obs.:" : "Obs.:"}</span> {data.notes}
          </section>
        )}

        {/* Mensagem de agradecimento */}
        <footer className="border-t border-dashed border-[#D1D5DB] pt-3 text-center text-[11px] text-[#6B7280]">
          {isEs
            ? `¡Gracias por su preferencia! — ${data.companyName}`
            : `Obrigado pela preferência! Volte sempre — ${data.companyName}`}
        </footer>
      </div>

      {/* Botões de ação do recibo (ocultos na impressão) */}
      <div className="no-print flex flex-wrap items-center justify-end gap-2">
        {onSendWhatsApp && (
          <button
            type="button"
            disabled={sendingWhatsApp}
            onClick={onSendWhatsApp}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-50 transition-colors shadow-xs dark:text-emerald-300"
          >
            {sendingWhatsApp ? (
              <Loader2 size={14} className="animate-spin" aria-hidden="true" />
            ) : (
              <WhatsAppIcon className="size-3.5 text-[#25D366]" />
            )}
            {isEs ? "Enviar Recibo por WhatsApp" : "Enviar Recibo via WhatsApp"}
          </button>
        )}
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-accent px-4 py-2 text-xs font-bold text-accent-ink hover:bg-accent-hover transition-colors shadow-xs"
        >
          <Printer size={14} aria-hidden="true" />
          {isEs ? "Imprimir Recibo" : "Imprimir Recibo"}
        </button>
      </div>
    </div>
  );
}

export const ReceiptPrintable = PrintableReceipt;

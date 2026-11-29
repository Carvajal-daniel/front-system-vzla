"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Banknote, ChevronDown, CreditCard, Landmark, Plus, QrCode, Receipt, MessageSquareText, User, Wallet, X } from "lucide-react";
import { PaidBadge } from "@/components/ui/agenda-status";
import { useSession } from "@/components/ui/auth-guard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError, apiRequest } from "@/lib/api-client";
import { isAppointmentPaid } from "@/lib/agenda";
import { formatDateTimeInTimezone, formatPriceFromCents, getTodayIsoDateInTimezone } from "@/lib/format";
import { useLocale } from "@/lib/i18n/locale-context";
import { agendaStrings } from "@/lib/i18n/agenda";
import { resolveFinanceErrorMessage } from "@/lib/i18n/collections";
import { sendInternalWhatsApp } from "@/lib/internal-whatsapp";
import { billingDocument, getBillingClients, paymentError, type BillingClient, type GatewaySettings, type PaymentProvider, type PixRequest } from "@/lib/online-payments";
import { useCompanySettings } from "@/lib/use-company-settings";
import type { Appointment } from "@/lib/types/appointment";
import type { Collaborator } from "@/lib/types/team";
import {
  paymentMethods,
  type AppointmentCollections,
  type FinanceAppointment,
  type PaymentMethod,
  type SavedFinanceOrder,
} from "@/lib/types/finance";
import { PrintableReceipt, type PrintableReceiptData } from "./printable-receipt";
import { PixChargeDialog } from "./pix-charge-dialog";
import { ReturnScheduleFields, type ReturnScheduleDraft } from "./return-schedule-fields";
import {
  addDaysToIsoDate,
  createClientReturn,
  extractLocalTimeInTimezone,
} from "@/lib/client-returns";
import { toast } from "sonner";

const disabledCursor = "disabled:pointer-events-auto disabled:cursor-not-allowed";
const control = `h-10 w-full rounded-xl border border-border-strong bg-surface px-3 text-sm text-ink ${disabledCursor}`;
const choice = `${control} cursor-pointer`;
const optionCursor = "cursor-pointer disabled:cursor-not-allowed";
const actionCursor = `cursor-pointer ${disabledCursor}`;
type Candidate = Pick<FinanceAppointment, "id" | "clientName" | "serviceName" | "startsAt">;

function toCents(text: string) {
  if (!/^\d{1,8}(?:[,.]\d{1,2})?$/.test(text.trim())) return 0;
  const [whole, fractional = ""] = text.trim().split(/[,.]/);
  return Number(whole) * 100 + Number(fractional.padEnd(2, "0"));
}

function currencyInput(cents: number) {
  return (Math.max(0, cents) / 100).toFixed(2);
}

// Formata mensagem do comprovante para envio exclusivo pelo MessagingService interno.
function buildReceiptWhatsAppText(
  receipt: PrintableReceiptData,
  locale: Parameters<typeof formatPriceFromCents>[1],
): string {
  const isEs = locale === "es";
  const money = (cents: number) => formatPriceFromCents(cents, locale, receipt.currency);
  const itemsText = receipt.items
    .map((item) => `• ${item.name} (${item.quantity}x): ${money(item.subtotalCents)}`)
    .join("\n");
  const balanceLine =
    receipt.openInCents > 0
      ? isEs
        ? `\nSaldo pendiente: ${money(receipt.openInCents)}`
        : `\nSaldo pendente: ${money(receipt.openInCents)}`
      : "";

  if (isEs) {
    return `¡Hola ${receipt.clientName}! Aquí tienes tu comprobante ${receipt.receiptCode} de ${receipt.companyName}:\n\n${itemsText}\n\nTotal pagado: ${money(receipt.paidCents)}${balanceLine}\n\n¡Gracias por tu preferencia!`;
  }
  return `Olá ${receipt.clientName}! Segue o seu comprovante ${receipt.receiptCode} de ${receipt.companyName}:\n\n${itemsText}\n\nTotal pago: ${money(receipt.paidCents)}${balanceLine}\n\nObrigado pela preferência!`;
}

export function ReceiptDialog({ appointmentId, order, candidates = [], timezone, onClose, onChanged, closingOrder = false, allowOnlinePix = false }: {
  appointmentId?: string;
  order?: SavedFinanceOrder;
  candidates?: Candidate[];
  timezone: string;
  onClose: () => void;
  onChanged?: () => void;
  closingOrder?: boolean;
  allowOnlinePix?: boolean;
}) {
  const { locale, t } = useLocale();
  const isEs = locale === "es";
  const f = t.finance;
  const { session } = useSession();
  const { settings } = useCompanySettings(session.company.id);
  const dialog = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState(appointmentId ?? "");
  const [busy, setBusy] = useState(false);
  const [sendingOrderWa, setSendingOrderWa] = useState(false);
  const [gateway, setGateway] = useState<GatewaySettings>();
  const [pixRequest, setPixRequest] = useState<PixRequest | null>(null);
  const showingPix = pixRequest !== null;

  const companyInfo = {
    companyName: session.company.companyName,
    companyPhone: settings.reminders?.servicePhone || session.phone || null,
    companyDocument:
      settings.documents?.businessDoc?.trim() ||
      settings.documents?.personalDoc?.trim() ||
      null,
    currency: session.company.currency ?? "BRL",
  };

  useEffect(() => {
    if (!allowOnlinePix) return;
    const controller = new AbortController();
    void apiRequest<GatewaySettings>("/payments/config", { signal: controller.signal }).then((result) => {
      if (!controller.signal.aborted) setGateway(result);
    }).catch(() => undefined);
    return () => controller.abort();
  }, [allowOnlinePix]);

  useEffect(() => {
    const element = dialog.current;
    if (!showingPix) element?.showModal();
    return () => { element?.close(); };
  }, [showingPix]);

  const orderReceiptData: PrintableReceiptData | null = order
    ? {
        companyName: companyInfo.companyName,
        companyPhone: companyInfo.companyPhone,
        companyDocument: companyInfo.companyDocument,
        receiptCode: order.code.startsWith("#") ? order.code : `#${order.code}`,
        issuedAt: order.createdAt,
        clientName:
          order.clientName?.trim() || (isEs ? "Venta Suelta" : "Venda Avulsa"),
        clientPhone: order.clientPhone,
        clientDocument: order.clientDocument ?? null,
        professionals: Array.from(
          new Set(
            order.items
              .map((item) => item.collaboratorName)
              .filter((name): name is string => Boolean(name)),
          ),
        ),
        items: order.items.map((item) => ({
          id: item.id,
          name: item.name,
          quantity: item.quantity,
          unitPriceCents: item.unitPriceCents,
          subtotalCents: item.subtotalCents,
          collaboratorName: item.collaboratorName,
        })),
        subtotalCents: order.subtotalCents,
        discountCents: order.discountCents,
        totalCents: order.totalCents,
        paidCents: order.paidCents,
        openInCents: order.openInCents,
        payments: order.payments.map((p) => ({
          id: p.id,
          method: p.method,
          amountCents: p.amountCents,
          paidAt: p.paidAt,
        })),
        notes: order.notes ?? null,
        currency: companyInfo.currency,
        timezone,
      }
    : null;

  return <>
    <dialog ref={dialog}
      onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}
      aria-labelledby="receipt-dialog-title"
      className="fixed inset-0 m-auto max-h-[90dvh] w-[min(94vw,44rem)] overflow-y-auto rounded-2xl border border-border-strong bg-surface p-4 text-ink shadow-2xl backdrop:bg-slate-950/55 sm:p-6">
      <div className="no-print mb-4 flex items-center justify-between gap-2">
        <h2 id="receipt-dialog-title" className="flex items-center gap-2 text-lg font-semibold">
          {order ? (
            <>
              <Receipt className="size-5 text-accent" aria-hidden="true" />
              {isEs ? "Recibo de Comanda" : "Recibo da Comanda"}
            </>
          ) : (
            <>
              <Wallet className="size-5 text-accent" aria-hidden="true" />
              {closingOrder ? agendaStrings(locale).closeOrder : f.registerReceipt}
            </>
          )}
        </h2>
        <Button variant="ghost" size="icon-sm" type="button" aria-label={t.common.close} className={actionCursor}
          onClick={onClose} disabled={busy}><X aria-hidden="true" /></Button>
      </div>
      {orderReceiptData ? (
        <PrintableReceipt
          data={orderReceiptData}
          sendingWhatsApp={sendingOrderWa}
          onSendWhatsApp={
            orderReceiptData.clientPhone
              ? () => {
                  setSendingOrderWa(true);
                  void sendInternalWhatsApp({
                    to: orderReceiptData.clientPhone!,
                    content: buildReceiptWhatsAppText(orderReceiptData, locale),
                    originModule: "CLIENTS",
                    purpose: "INDIVIDUAL",
                    contactName: orderReceiptData.clientName,
                    defaultCountry: timezone === "America/Caracas" ? "VE" : "BR",
                  }).finally(() => setSendingOrderWa(false));
                }
              : undefined
          }
        />
      ) : (
        <>
          {!appointmentId && candidates.length > 0 && (
            <div className="no-print mb-4 space-y-1">
              <Label htmlFor="receipt-appointment">{f.chooseAppointment}</Label>
              <select id="receipt-appointment" className={choice} value={selected} disabled={busy}
                onChange={(event) => setSelected(event.target.value)}>
                <option value="" className={optionCursor}>{f.chooseAppointment}</option>
                {candidates.map((item) => (
                  <option key={item.id} value={item.id} className={optionCursor}>
                    {item.clientName} · {item.serviceName} · {formatDateTimeInTimezone(item.startsAt, timezone, locale)}
                  </option>
                ))}
              </select>
            </div>
          )}
          {selected ? (
            <ReceiptAppointment
              key={selected}
              appointmentId={selected}
              companyInfo={companyInfo}
              timezone={timezone}
              onClose={onClose}
              onChanged={onChanged}
              onBusy={setBusy}
              closingOrder={closingOrder}
              pixProvider={gateway?.paymentProvider ?? "NONE"}
              onPix={setPixRequest}
            />
          ) : !candidates.length && <p className="text-sm text-ink-muted">{f.noEligible}</p>}
        </>
      )}
    </dialog>
    {pixRequest && <PixChargeDialog request={pixRequest} onClose={() => setPixRequest(null)} onConfirmed={() => {
      onChanged?.();
      onClose();
    }} />}
  </>;
}

function ReceiptAppointment({ appointmentId, companyInfo, timezone, onClose, onChanged, onBusy, closingOrder, pixProvider, onPix }: {
  appointmentId: string;
  companyInfo: {
    companyName: string;
    companyPhone: string | null;
    companyDocument: string | null;
    currency: string;
  };
  timezone: string;
  onClose: () => void;
  onChanged?: () => void;
  onBusy: (busy: boolean) => void;
  closingOrder: boolean;
  pixProvider: PaymentProvider;
  onPix: (request: PixRequest) => void;
}) {
  const { t } = useLocale();
  const [data, setData] = useState<AppointmentCollections | null>(null);
  const [appointment, setAppointment] = useState<Appointment | null>(null);
  const [professionalName, setProfessionalName] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.all([
      apiRequest<AppointmentCollections>("/finance/appointments/" + appointmentId, { signal: controller.signal }),
      apiRequest<Appointment>("/appointments/" + encodeURIComponent(appointmentId), { signal: controller.signal }).catch(() => null),
      apiRequest<{ collaborators?: Collaborator[] } | Collaborator[]>("/collaborators", { signal: controller.signal }).catch(() => []),
    ])
      .then(([response, appDetails, collabsRes]) => {
        if (controller.signal.aborted) return;
        const collabs = Array.isArray(collabsRes) ? collabsRes : collabsRes?.collaborators ?? [];
        const matchedPro = appDetails
          ? collabs.find((c) => c.id === appDetails.collaboratorId)?.name ?? null
          : null;
        setAppointment(appDetails);
        setProfessionalName(matchedPro);
        setData(response);
        setLoadFailed(false);
      }, () => {
        if (!controller.signal.aborted) setLoadFailed(true);
      });
    return () => controller.abort();
  }, [appointmentId, version]);

  if (loadFailed) return (
    <p role="alert" className="text-sm">{t.errors.networkDescription}{" "}
      <Button type="button" variant="outline" className={actionCursor} onClick={() => { setLoadFailed(false); setVersion((v) => v + 1); }}>
        {t.common.retry}
      </Button>
    </p>
  );
  if (!data) return <p role="status" className="text-sm text-ink-muted">{t.common.loading}</p>;
  return (
    <ReceiptDetails
      data={data}
      companyInfo={companyInfo}
      appointment={appointment}
      professionalName={professionalName}
      timezone={timezone}
      onClose={onClose}
      onBusy={onBusy}
      closingOrder={closingOrder}
      pixProvider={pixProvider}
      onPix={onPix}
      onChanged={() => {
        setVersion((v) => v + 1);
        onChanged?.();
      }}
    />
  );
}

function ReceiptDetails({ data, companyInfo, appointment, professionalName, timezone, onClose, onChanged, onBusy, closingOrder, pixProvider, onPix }: {
  data: AppointmentCollections;
  companyInfo: {
    companyName: string;
    companyPhone: string | null;
    companyDocument: string | null;
    currency: string;
  };
  appointment: Appointment | null;
  professionalName: string | null;
  timezone: string;
  onClose: () => void;
  onChanged: () => void;
  onBusy: (busy: boolean) => void;
  closingOrder: boolean;
  pixProvider: PaymentProvider;
  onPix: (request: PixRequest) => void;
}) {
  const { locale, t } = useLocale();
  const f = t.finance;
  const today = getTodayIsoDateInTimezone(timezone);
  const [date, setDate] = useState(today);
  const [amount, setAmount] = useState(() => currencyInput(data.openInCents));
  const [method, setMethod] = useState<PaymentMethod>("CASH");
  const [split, setSplit] = useState(false);
  const [otherAmount, setOtherAmount] = useState("");
  const [otherMethod, setOtherMethod] = useState<PaymentMethod>("PIX");
  const [pixDocument, setPixDocument] = useState("");
  const [refund, setRefund] = useState<{ id: string; amount: string; reason: string; date: string } | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const idempotency = useRef<{ payload: string; key: string } | null>(null);
  const submitting = useRef(false);
  const [completedForClosure, setCompletedForClosure] = useState(false);
  const [showPaymentForm, setShowPaymentForm] = useState(() => data.collectedInCents <= 0);
  const [sendingReceiptWa, setSendingReceiptWa] = useState(false);
  const prevCollectedRef = useRef(data.collectedInCents);
  const [returnServices, setReturnServices] = useState<Array<{ id: string; name: string }>>([]);
  const [returnDraft, setReturnDraft] = useState<ReturnScheduleDraft>(() => ({
    enabled: false,
    daysPreset: 21,
    targetDate: addDaysToIsoDate(today, 21),
    preferredTime: extractLocalTimeInTimezone(appointment?.startsAt, timezone),
    serviceId: appointment?.serviceId ?? "",
    mode: "REMINDER_ONLY",
    notes: "",
  }));

  useEffect(() => {
    const controller = new AbortController();
    void apiRequest<Array<{ id: string; name: string; active?: boolean }> | { services?: Array<{ id: string; name: string; active?: boolean }> }>(
      "/services",
      { signal: controller.signal },
    )
      .then((res) => {
        if (controller.signal.aborted) return;
        const raw = Array.isArray(res) ? res : res?.services ?? [];
        const active = raw.filter((s) => s.active !== false).map((s) => ({ id: s.id, name: s.name }));
        setReturnServices(active);
        setReturnDraft((prev) => ({
          ...prev,
          serviceId: prev.serviceId || appointment?.serviceId || active[0]?.id || "",
          preferredTime:
            prev.preferredTime ||
            extractLocalTimeInTimezone(appointment?.startsAt, timezone),
        }));
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [appointment?.serviceId, appointment?.startsAt, timezone]);

  // Transiciona automaticamente para a Etapa B (Recibo) assim que um pagamento é confirmado.
  useEffect(() => {
    if (data.collectedInCents > prevCollectedRef.current && data.collectedInCents > 0) {
      setShowPaymentForm(false);
    } else if (data.collectedInCents <= 0) {
      setShowPaymentForm(true);
    }
    prevCollectedRef.current = data.collectedInCents;
  }, [data.collectedInCents]);

  const canChargePix = pixProvider !== "NONE" && data.currency === "BRL" && data.openInCents > 0 &&
    data.collectedInCents === 0 && !data.commissionPaidAt;
  const showPixActions = canChargePix && method === "PIX";
  const hasPayments = data.collectedInCents > 0;
  const isReceiptStage = hasPayments && !showPaymentForm;
  const money = (cents: number) => formatPriceFromCents(cents, locale, data.currency);
  const localDate = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" });

  async function completeForClosure() {
    if (submitting.current) return;
    submitting.current = true;
    setSending(true);
    onBusy(true);
    setError("");
    setNotice("");
    try {
      await apiRequest(`/appointments/${encodeURIComponent(data.appointmentId)}/status`, {
        method: "PATCH", body: { status: "COMPLETED" },
      });
      setCompletedForClosure(true);
      setNotice(agendaStrings(locale).completedSuccess);
      onChanged();
    } catch {
      setError(t.errors.unexpectedDescription);
    } finally {
      submitting.current = false;
      setSending(false);
      onBusy(false);
    }
  }

  async function send(path: string, payload: object, success: string) {
    if (submitting.current) return;
    submitting.current = true;
    const fingerprint = JSON.stringify([path, payload]);
    setSending(true);
    onBusy(true);
    setNotice("");
    setError("");
    try {
      if (idempotency.current?.payload !== fingerprint) {
        idempotency.current = { payload: fingerprint, key: crypto.randomUUID() };
      }
      await apiRequest(path, {
        method: "POST",
        body: { ...payload, requestKey: idempotency.current.key },
      });
      idempotency.current = null;

      // Programa o retorno / próxima sessão quando o switch opcional foi ativado no fechamento.
      if (
        path === "/finance/receipts" &&
        returnDraft.enabled &&
        appointment?.clientPhone &&
        returnDraft.serviceId
      ) {
        try {
          const returnRes = await createClientReturn({
            clientName: appointment.clientName || data.clientName,
            clientPhone: appointment.clientPhone,
            sourceAppointmentId: appointment.id,
            serviceId: returnDraft.serviceId,
            collaboratorId: appointment.collaboratorId,
            targetDate: returnDraft.targetDate,
            preferredTime:
              returnDraft.mode === "AUTO_PREBOOK"
                ? returnDraft.preferredTime
                : null,
            mode: returnDraft.mode,
            notes: returnDraft.notes.trim() || null,
          });
          if (returnRes.fallbackApplied && returnRes.fallbackMessage) {
            toast.warning(returnRes.fallbackMessage);
          } else {
            toast.success(
              returnRes.returnSchedule.mode === "AUTO_PREBOOK"
                ? locale === "es"
                  ? "Próxima sesión pre-agendada automáticamente."
                  : "Próxima sessão pré-agendada automaticamente!"
                : locale === "es"
                  ? "Recordatorio automático de retorno programado."
                  : "Lembrete automático de retorno programado!",
            );
          }
        } catch (returnErr) {
          toast.error(
            returnErr instanceof Error
              ? returnErr.message
              : locale === "es"
                ? "Pago guardado, pero no se pudo programar el retorno."
                : "Pagamento salvo, mas não foi possível programar o retorno.",
          );
        }
      }

      setRefund(null);
      setSplit(false);
      setAmount("");
      setOtherAmount("");
      setNotice(success);
      onChanged();
    } catch (err) {
      const code = err instanceof ApiError ? err.message : "";
      setError(
        resolveFinanceErrorMessage(
          code,
          f as unknown as Record<string, unknown>,
          t.errors.unexpectedDescription,
        ),
      );
    } finally {
      submitting.current = false;
      setSending(false);
      onBusy(false);
    }
  }

  function submitReceipt(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const payments = [{ method, amountInCents: toCents(amount) }];
    if (split) payments.push({ method: otherMethod, amountInCents: toCents(otherAmount) });
    if (payments.some((item) => item.amountInCents < 1) ||
        payments.reduce((sum, item) => sum + item.amountInCents, 0) > data.openInCents ||
        (split && method === otherMethod)) {
      setError(f.FINANCE_AMOUNT_EXCEEDS_BALANCE);
      return;
    }
    void send("/finance/receipts", { appointmentId: data.appointmentId, effectiveOn: date, payments }, f.appliedReceipt);
  }

  async function startPix() {
    // Auto-seleciona Pix imediatamente ao acionar "Gerar QR Code Pix"
    setMethod("PIX");
    if (submitting.current || !canChargePix) return;
    const phone = appointment?.clientPhone.replace(/\D/g, "");
    if (!appointment || !phone) {
      setError(locale === "es" ? "Verifica el teléfono del cliente en la cita." : "Confira o telefone do cliente no agendamento.");
      return;
    }
    const document = billingDocument(pixDocument);
    if (pixDocument.trim() && !document) {
      setError(locale === "es" ? "Ingresa un CPF o CNPJ válido." : "Informe um CPF ou CNPJ válido.");
      return;
    }

    submitting.current = true;
    setSending(true);
    onBusy(true);
    setError("");
    setNotice("");
    try {
      const [{ items: orders }, clients] = await Promise.all([
        apiRequest<{ items: SavedFinanceOrder[] }>("/finance/orders"),
        getBillingClients(undefined, phone),
      ]);
      const linkedOrders = orders.filter((order) => order.appointmentId === appointment.id);
      const existingOrder = linkedOrders.find((order) => order.status === "CLOSED") ?? linkedOrders[0];
      let client = clients.find((client) => client.phone.replace(/\D/g, "") === phone);
      if (pixProvider === "MERCADO_PAGO" && !client?.email) {
        setError(locale === "es"
          ? "Registra el correo del cliente para cobrar con Mercado Pago."
          : "Cadastre o e-mail do cliente para cobrar pelo Mercado Pago.");
        return;
      }
      const order = existingOrder ?? await apiRequest<SavedFinanceOrder>("/finance/orders", {
        method: "POST",
        body: {
          appointmentId: appointment.id,
          requestKey: appointment.id,
          clientName: appointment.clientName,
          clientPhone: appointment.clientPhone,
          orderDate: today,
          status: "OPEN",
          items: [{
            itemType: "SERVICE",
            referenceId: appointment.serviceId,
            name: data.serviceName,
            collaboratorId: appointment.collaboratorId,
            quantity: 1,
            unitPriceCents: data.openInCents,
            commissionPercentage: appointment.commissionPercentageSnapshot,
          }],
        },
      });
      if (order.status !== "OPEN" || order.openInCents <= 0) {
        setError(locale === "es" ? "La comanda de esta cita no tiene un saldo pendiente." : "A comanda deste agendamento não tem saldo em aberto.");
        return;
      }
      if (!client) {
        const result = await apiRequest<{ client: BillingClient }>("/v1/clients", {
          method: "POST", body: { name: appointment.clientName, phone: appointment.clientPhone },
        });
        client = result.client;
      }
      onPix({ referenceType: "ORDER", referenceId: order.id, clientId: client.id, document: document ?? billingDocument(order.clientDocument ?? "") });
    } catch (failure) {
      setError(paymentError(failure, locale === "es" ? "No se pudo preparar la comanda para Pix." : "Não foi possível preparar a comanda para o Pix."));
    } finally {
      submitting.current = false;
      setSending(false);
      onBusy(false);
    }
  }

  function submitRefund(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!refund) return;
    const amountInCents = toCents(refund.amount);
    const original = data.receipts.find((item) => item.id === refund.id);
    if (amountInCents < 1 || !original || amountInCents > original.refundableInCents) {
      setError(f.FINANCE_AMOUNT_EXCEEDS_BALANCE);
      return;
    }
    if (!refund.reason.trim()) { setError(f.FINANCE_REFUND_REASON_REQUIRED); return; }
    void send("/finance/receipts/" + refund.id + "/refunds",
      { amountInCents, effectiveOn: refund.date, reason: refund.reason.trim() }, f.appliedRefund);
  }

  const activePayments = data.receipts
    .filter((r) => !r.reversesReceiptId)
    .map((r) => ({
      id: r.id,
      method: r.method,
      amountCents: r.amountInCents,
      paidAt: r.recordedAt,
    }));

  const printableData: PrintableReceiptData = {
    companyName: companyInfo.companyName,
    companyPhone: companyInfo.companyPhone,
    companyDocument: companyInfo.companyDocument,
    receiptCode: `#REC-${data.appointmentId.slice(0, 8).toUpperCase()}`,
    issuedAt: data.receipts[0]?.recordedAt ?? appointment?.startsAt ?? new Date().toISOString(),
    clientName: data.clientName,
    clientPhone: appointment?.clientPhone ?? null,
    professionals: professionalName ? [professionalName] : [],
    items: [
      {
        id: data.appointmentId,
        name: data.serviceName,
        quantity: 1,
        unitPriceCents: data.netInCents,
        subtotalCents: data.netInCents,
        collaboratorName: professionalName,
      },
    ],
    subtotalCents: data.netInCents,
    discountCents: 0,
    totalCents: data.netInCents,
    paidCents: data.collectedInCents,
    openInCents: data.openInCents,
    payments: activePayments,
    notes: appointment?.notes ?? null,
    currency: data.currency,
    timezone,
  };

  return (
    <div className="space-y-4">
      {error && <p role="alert" className="no-print rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3 py-2 text-xs font-medium text-[var(--status-danger-ink)]">{error}</p>}
      {notice && <p role="status" className="no-print rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">{notice}</p>}

      {isReceiptStage ? (
        /* Etapa B — Comprovante / Recibo (exibido exclusivamente após pagamento confirmado) */
        <div className="space-y-4">
          <PrintableReceipt
            data={printableData}
            sendingWhatsApp={sendingReceiptWa}
            onSendWhatsApp={
              printableData.clientPhone
                ? () => {
                    setSendingReceiptWa(true);
                    void sendInternalWhatsApp({
                      to: printableData.clientPhone!,
                      content: buildReceiptWhatsAppText(printableData, locale),
                      originModule: "CLIENTS",
                      purpose: "INDIVIDUAL",
                      contactName: printableData.clientName,
                      defaultCountry: timezone === "America/Caracas" ? "VE" : "BR",
                    }).finally(() => setSendingReceiptWa(false));
                  }
                : undefined
            }
          />

          {data.openInCents > 0 && data.canCollect && (
            <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs">
              <span className="font-medium text-ink">
                {locale === "es"
                  ? `Saldo pendiente: ${money(data.openInCents)}`
                  : `Saldo restante em aberto: ${money(data.openInCents)}`}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className={actionCursor}
                onClick={() => {
                  setAmount(currencyInput(data.openInCents));
                  setShowPaymentForm(true);
                }}
              >
                <Plus className="size-3.5" aria-hidden="true" />
                {locale === "es" ? "Registrar pago restante" : "Registrar pagamento restante"}
              </Button>
            </div>
          )}
        </div>
      ) : (
        /* Etapa A — Registro de Pagamento (sem card de recibo antes da confirmação) */
        <div className="no-print space-y-4">
          {hasPayments && (
            <div className="flex justify-start">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className={actionCursor}
                onClick={() => setShowPaymentForm(false)}
              >
                <ArrowLeft className="size-3.5" aria-hidden="true" />
                {locale === "es" ? "Volver al comprobante" : "Voltar ao comprovante"}
              </Button>
            </div>
          )}

          {/* Banner de Comanda Completa (oculto na impressão e oculto quando já pago/fechado para impedir cobrança duplicada) */}
          {!isAppointmentPaid(data) && data.canCollect && data.openInCents > 0 && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-accent/30 bg-accent/10 p-3 text-xs">
              <span className="text-ink">
                {locale === "es"
                  ? "Para incluir productos, propina o más detalles en este cobro:"
                  : "Para incluir produtos, gorjeta ou mais detalhes nessa cobrança:"}
              </span>
              <Link
                href={`/owner/finance/orders/new?appointmentId=${encodeURIComponent(data.appointmentId)}`}
                onClick={onClose}
                className="inline-flex cursor-pointer items-center gap-1 font-bold text-accent hover:underline shrink-0"
              >
                <span>{locale === "es" ? "Abrir Comanda Completa" : "Abrir Comanda Completa"}</span>
                <ArrowRight size={13} />
              </Link>
            </div>
          )}

          {/* Topo: Resumo compacto do cliente, serviço/profissional e cards de métricas */}
          <div className="rounded-xl border border-border-subtle bg-subtle/50 p-3.5 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 space-y-0.5">
                <p className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                  <User className="size-4 shrink-0 text-accent" aria-hidden="true" />
                  <span className="truncate">{data.clientName}</span>
                </p>
                <p className="text-xs text-ink-secondary">
                  {data.serviceName}
                  {professionalName ? ` · ${professionalName}` : ""}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-border-subtle bg-surface px-2.5 py-0.5 text-[11px] font-semibold text-ink-secondary">
                  {t.status[completedForClosure ? "COMPLETED" : data.status]}
                </span>
                {isAppointmentPaid(data) && <PaidBadge label={agendaStrings(locale).paid} />}
                {closingOrder && data.status === "CONFIRMED" && !completedForClosure && (
                  <Button type="button" variant="outline" size="sm" className={actionCursor} disabled={sending}
                    onClick={() => void completeForClosure()}>
                    {agendaStrings(locale).completeForClosure}
                  </Button>
                )}
              </div>
            </div>
            {data.historical && <p className="text-xs text-ink-muted">{f.legacy}</p>}

            <dl className="grid gap-2 text-xs tabular-nums sm:grid-cols-3">
              <div className="rounded-xl border border-border-subtle bg-surface p-2.5">
                <dt className="text-[11px] font-medium text-ink-secondary">{f.gross}</dt>
                <dd className="mt-1 text-base font-bold text-ink">{money(data.netInCents)}</dd>
              </div>
              <div className="rounded-xl border border-border-subtle bg-surface p-2.5">
                <dt className="text-[11px] font-medium text-ink-secondary">{f.collected}</dt>
                <dd className="mt-1 text-base font-bold text-emerald-600 dark:text-emerald-400">
                  {money(data.collectedInCents)}
                </dd>
              </div>
              <div className={`rounded-xl border p-2.5 ${
                (data.retainedInCents || data.openInCents) > 0
                  ? "border-accent/40 bg-accent/10"
                  : "border-border-subtle bg-surface"
              }`}>
                <dt className="text-[11px] font-medium text-ink-secondary">
                  {data.retainedInCents ? f.retained : f.outstanding}
                </dt>
                <dd className={`mt-1 text-base font-bold ${
                  (data.retainedInCents || data.openInCents) > 0 ? "text-accent" : "text-ink"
                }`}>
                  {money(data.retainedInCents || data.openInCents)}
                </dd>
              </div>
            </dl>
          </div>

          {/* Previsão de fidelidade */}
          {data.openInCents > 0 && (
            <div className="flex items-center gap-1.5 rounded-lg bg-surface-subtle px-3 py-2 text-xs text-ink-secondary">
              <MessageSquareText size={13} className="text-amber-500" />
              <span>
                {locale === "es" ? (
                  <>Este pago generará <strong className="text-ink">{Math.round(data.openInCents / 100)} puntos</strong> de fidelidad para el cliente.</>
                ) : (
                  <>Este pagamento gerará <strong className="text-ink">{Math.round(data.openInCents / 100)} pontos</strong> de fidelidade para o cliente.</>
                )}
              </span>
            </div>
          )}
          {data.retainedInCents > 0 && <p className="text-xs text-ink-muted">{f.retainedHint}</p>}
          {data.canCollect && !refund && (
            <form onSubmit={submitReceipt} className="space-y-3.5 rounded-xl border border-border-subtle bg-surface p-3.5">
              <fieldset disabled={sending} className="space-y-3.5">
                {/* Seleção visual de Forma de Pagamento em Pills/Cards */}
                <div className="space-y-1.5">
                  <span className="block text-xs font-semibold text-ink-secondary">{f.method}</span>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label={f.method}>
                    {paymentMethods.map((item) => {
                      const selected = method === item;
                      const MethodIcon =
                        item === "PIX"
                          ? QrCode
                          : item === "CASH"
                            ? Banknote
                            : item === "CREDIT_CARD"
                              ? CreditCard
                              : Landmark;
                      return (
                        <button
                          key={item}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => setMethod(item)}
                          className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border px-2.5 py-2.5 text-xs font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50 ${
                            selected
                              ? "border-accent bg-accent/12 text-accent shadow-xs"
                              : "border-border-subtle bg-subtle/40 text-ink-secondary hover:border-border-strong hover:text-ink"
                          }`}
                        >
                          <MethodIcon className="size-4 shrink-0" aria-hidden="true" />
                          <span className="truncate text-center leading-tight">{f.paymentMethods[item]}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1 text-xs">
                    <span className="font-medium text-ink-secondary">{f.amount} · {data.currency}</span>
                    <Input required inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} className={control} />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="font-medium text-ink-secondary">{f.effectiveOn}</span>
                    <Input required type="date" max={today} value={date} onChange={(event) => setDate(event.target.value)} className={choice} />
                  </label>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-ink has-disabled:cursor-not-allowed">
                    <input type="checkbox" className="cursor-pointer accent-accent disabled:cursor-not-allowed" checked={split} onChange={(event) => setSplit(event.target.checked)} />
                    {f.split}
                  </label>
                  <Button type="button" size="sm" variant="outline" className={actionCursor} onClick={() => {
                    if (split) setOtherAmount(currencyInput(data.openInCents - toCents(amount)));
                    else setAmount(currencyInput(data.openInCents));
                  }}>{f.useRemainder}</Button>
                </div>

                {split && (
                  <div className="space-y-2.5 rounded-xl border border-border-subtle bg-subtle/40 p-3">
                    <span className="block text-xs font-semibold text-ink-secondary">{f.secondMethod}</span>
                    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4" role="radiogroup" aria-label={f.secondMethod}>
                      {paymentMethods.map((item) => {
                        const selected = otherMethod === item;
                        const isSameAsPrimary = method === item;
                        const MethodIcon =
                          item === "PIX"
                            ? QrCode
                            : item === "CASH"
                              ? Banknote
                              : item === "CREDIT_CARD"
                                ? CreditCard
                                : Landmark;
                        return (
                          <button
                            key={item}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            disabled={isSameAsPrimary}
                            onClick={() => setOtherMethod(item)}
                            className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-xs font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-40 ${
                              selected && !isSameAsPrimary
                                ? "border-accent bg-accent/12 text-accent"
                                : "border-border-subtle bg-surface text-ink-secondary hover:border-border-strong hover:text-ink"
                            }`}
                          >
                            <MethodIcon className="size-3.5 shrink-0" aria-hidden="true" />
                            <span className="truncate">{f.paymentMethods[item]}</span>
                          </button>
                        );
                      })}
                    </div>
                    <label className="block space-y-1 text-xs">
                      <span className="font-medium text-ink-secondary">{f.amount} · {data.currency}</span>
                      <Input required inputMode="decimal" value={otherAmount} onChange={(event) => setOtherAmount(event.target.value)} className={control} />
                    </label>
                  </div>
                )}
              </fieldset>
              {showPixActions && pixProvider === "ASAAS" && (
                <label className="block space-y-1 text-xs">
                  <span className="font-medium text-ink-secondary">{locale === "es" ? "CPF o CNPJ para Pix Online" : "CPF ou CNPJ para Pix Online"}</span>
                  <Input inputMode="numeric" maxLength={18} value={pixDocument} disabled={sending}
                    onChange={(event) => setPixDocument(event.target.value)} className={control} />
                </label>
              )}
              {appointment?.clientPhone && (
                <ReturnScheduleFields
                  draft={returnDraft}
                  onChange={setReturnDraft}
                  todayIso={today}
                  services={returnServices}
                  locale={locale}
                  disabled={sending}
                />
              )}
              <div className="flex flex-wrap gap-2 pt-1">
                <Button type="submit" disabled={sending} className={actionCursor}>{sending ? t.common.saving : f.saveReceipt}</Button>
                {showPixActions && <Button type="button" variant="outline" disabled={sending} className={actionCursor} onClick={() => void startPix()}>
                  <QrCode aria-hidden="true" />
                  {locale === "es" ? "Generar código QR Pix" : "Gerar QR Code Pix"}
                </Button>}
              </div>
            </form>
          )}
        </div>
      )}

      {/* Rodapé: Histórico colapsável e limpo de pagamentos e estornos */}
      <div className="no-print">
        <section aria-label={f.paymentHistory} className="rounded-xl border border-border-subtle bg-surface">
          <button
            type="button"
            onClick={() => setHistoryOpen((prev) => !prev)}
            aria-expanded={historyOpen || refund !== null}
            className="flex w-full cursor-pointer items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs font-semibold text-ink hover:bg-subtle/60 rounded-xl transition-colors"
          >
            <span className="flex items-center gap-2">
              <span>{f.paymentHistory}</span>
              <span className="rounded-full bg-subtle px-2 py-0.5 text-[11px] font-semibold text-ink-secondary tabular-nums">
                {data.receipts.length}
              </span>
            </span>
            <ChevronDown
              className={`size-4 text-ink-muted transition-transform ${historyOpen || refund !== null ? "rotate-180" : ""}`}
              aria-hidden="true"
            />
          </button>
          {(historyOpen || refund !== null) && (
            <div className="border-t border-border-subtle px-3.5 pb-3 pt-2">
              {!data.receipts.length ? <p className="text-xs text-ink-muted">{f.historyEmpty}</p> : (
                <ul className="divide-y divide-border-subtle">
                  {data.receipts.map((item) => (
                    <li key={item.id} className="space-y-2 py-2.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                        <div>
                          <p className="font-semibold">
                            {item.reversesReceiptId ? f.refundRecorded : f.receiptRecorded} · {f.paymentMethods[item.method]}
                          </p>
                          <p className="mt-1 text-ink-muted">
                            {localDate.format(new Date(item.effectiveOn))} · {f.recordedBy} {formatDateTimeInTimezone(item.recordedAt, timezone, locale)}
                          </p>
                          {item.reason && <p className="mt-1 text-ink-secondary">{item.reason}</p>}
                        </div>
                        <span className="font-semibold tabular-nums">{money(item.reversesReceiptId ? -item.amountInCents : item.amountInCents)}</span>
                      </div>
                      {item.refundableInCents > 0 && refund?.id !== item.id &&
                        <Button type="button" size="sm" variant="outline" disabled={sending} className={actionCursor} onClick={() => {
                          setHistoryOpen(true);
                          setRefund({
                            id: item.id, amount: currencyInput(item.refundableInCents), reason: "", date: today,
                          });
                        }}>{f.refund}</Button>}
                      {refund?.id === item.id && (
                        <form className="space-y-2 rounded-lg border border-border-subtle p-3" onSubmit={submitRefund}>
                          <p className="font-medium">{f.refundAvailable} · {money(item.refundableInCents)}</p>
                          <fieldset disabled={sending} className="grid gap-2 sm:grid-cols-2">
                            <label className="space-y-1"><span>{f.amount} · {data.currency}</span>
                              <Input required inputMode="decimal" className={disabledCursor} value={refund.amount} onChange={(event) => setRefund({ ...refund, amount: event.target.value })} />
                            </label>
                            <label className="space-y-1"><span>{f.effectiveOn}</span>
                              <Input required type="date" className={actionCursor} min={item.effectiveOn} max={today} value={refund.date} onChange={(event) => setRefund({ ...refund, date: event.target.value })} />
                            </label>
                            <label className="space-y-1 sm:col-span-2"><span>{f.refundReason}</span>
                              <Input required maxLength={500} className={disabledCursor} value={refund.reason} onChange={(event) => setRefund({ ...refund, reason: event.target.value })} />
                            </label>
                          </fieldset>
                          <div className="flex gap-2">
                            <Button type="submit" disabled={sending} className={actionCursor}>{f.refund}</Button>
                            <Button type="button" variant="outline" disabled={sending} className={actionCursor} onClick={() => setRefund(null)}>{t.common.cancel}</Button>
                          </div>
                        </form>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

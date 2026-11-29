"use client";

import Link from "next/link";
import { ArrowUpRight, BellRing, UserRoundCheck } from "lucide-react";
import { StatusBadge } from "@/components/ui/status-badge";
import type { EvolutionConnectionStatus } from "@/lib/whatsapp-connection";

export interface WhatsAppOverviewCardsProps {
  es: boolean;
  status: EvolutionConnectionStatus;
  phoneNumber: string | null;
  remindersSent30d: number;
  humanQueueCount: number;
}

export function WhatsAppOverviewCards({ es, status, phoneNumber, remindersSent30d, humanQueueCount }: WhatsAppOverviewCardsProps) {
  const connected = status === "CONNECTED";
  const pending = status === "QRCODE_PENDING";
  return <section aria-label={es ? "Resumen de WhatsApp" : "Resumo do WhatsApp"} className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-xl border border-border-subtle bg-surface px-4 py-3">
    <div className="flex items-center gap-2"><StatusBadge tone={connected ? "success" : pending ? "warning" : "neutral"} label={connected ? "Conectado" : pending ? (es ? "Esperando QR" : "Aguardando QR") : (es ? "Desconectado" : "Desconectado")} />{phoneNumber && <span className="text-sm tabular-nums text-ink-secondary">{phoneNumber}</span>}</div>
    <span className="inline-flex items-center gap-2 text-sm text-ink-secondary"><BellRing className="size-4 text-ink-muted" aria-hidden="true" />{remindersSent30d} {es ? "recordatorios (30 días)" : "lembretes (30 dias)"}</span>
    <span className="inline-flex items-center gap-2 text-sm text-ink-secondary"><UserRoundCheck className="size-4 text-ink-muted" aria-hidden="true" />{humanQueueCount} {es ? "conversaciones esperando atención" : "conversas aguardando atendente"}</span>
    <Link href="/owner/whatsapp" className="ml-auto inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-ink hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">{es ? "Abrir Inbox" : "Abrir Inbox"}<ArrowUpRight className="size-4" aria-hidden="true" /></Link>
  </section>;
}
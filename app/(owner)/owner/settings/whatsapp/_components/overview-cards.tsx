"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BellRing,
  Loader2,
  Power,
  QrCode,
  UserRoundCheck,
} from "lucide-react";
import { AgendaDialog } from "@/components/ui/agenda-controls";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import type { EvolutionConnectionStatus } from "@/lib/whatsapp-connection";

export interface WhatsAppOverviewCardsProps {
  es: boolean;
  status: EvolutionConnectionStatus;
  phoneNumber: string | null;
  remindersEnabled: boolean;
  remindersSent30d: number;
  humanQueueCount: number;
  disconnecting: boolean;
  onOpenWizard: () => void;
  onDisconnect: () => void;
}

export function WhatsAppOverviewCards({
  es,
  status,
  phoneNumber,
  remindersEnabled,
  remindersSent30d,
  humanQueueCount,
  disconnecting,
  onOpenWizard,
  onDisconnect,
}: WhatsAppOverviewCardsProps) {
  const [confirmDisconnectOpen, setConfirmDisconnectOpen] = useState(false);
  const isConnected = status === "CONNECTED";
  const isPending = status === "QRCODE_PENDING";

  const statusTone = isConnected
    ? "success"
    : isPending
      ? "warning"
      : "danger";
  const statusLabel = isConnected
    ? "Conectado"
    : isPending
      ? es
        ? "Esperando QR"
        : "Aguardando QR"
      : "Desconectado";

  return (
    <>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* Card 1: Status do WhatsApp */}
        <article className="flex flex-col justify-between rounded-2xl border border-border-subtle bg-surface p-4 sm:p-5 shadow-xs">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                {es ? "Estado de WhatsApp" : "Status do WhatsApp"}
              </p>
              <div className="flex items-center gap-2">
                <StatusBadge tone={statusTone} label={statusLabel} />
              </div>
              <p className="pt-0.5 text-xs text-ink-secondary tabular-nums">
                {phoneNumber
                  ? phoneNumber
                  : es
                    ? "Ningún número vinculado"
                    : "Nenhum número vinculado"}
              </p>
            </div>

            <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-border-subtle bg-subtle text-ink-secondary">
              <QrCode size={18} aria-hidden="true" />
            </span>
          </div>

          <div className="mt-4 flex items-center gap-2 border-t border-border-subtle/70 pt-3">
            {isConnected ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onOpenWizard}
                  className="min-h-11 flex-1 rounded-xl border-border-subtle bg-surface text-xs font-semibold text-ink hover:bg-subtle cursor-pointer sm:min-h-9"
                >
                  {es ? "Configurar" : "Configurar"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setConfirmDisconnectOpen(true)}
                  disabled={disconnecting}
                  className="min-h-11 rounded-xl border-border-subtle bg-surface text-xs font-semibold text-ink hover:border-border-strong hover:bg-subtle cursor-pointer sm:min-h-9"
                >
                  {disconnecting ? (
                    <Loader2 size={13} className="animate-spin" aria-hidden="true" />
                  ) : (
                    <Power size={13} aria-hidden="true" />
                  )}
                  {es ? "Desconectar" : "Desconectar"}
                </Button>
              </>
            ) : (
              <Button
                type="button"
                size="sm"
                onClick={onOpenWizard}
                className="min-h-11 w-full rounded-xl bg-accent text-xs font-semibold text-accent-ink hover:bg-accent-hover cursor-pointer sm:min-h-9"
              >
                <QrCode size={14} aria-hidden="true" />
                {es ? "Conectar WhatsApp" : "Conectar WhatsApp"}
              </Button>
            )}
          </div>
        </article>

        {/* Card 2: Lembretes Automáticos */}
        <article className="flex flex-col justify-between rounded-2xl border border-border-subtle bg-surface p-4 sm:p-5 shadow-xs">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                {es ? "Recordatorios Automáticos" : "Lembretes Automáticos"}
              </p>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-bold tabular-nums text-ink">
                  {remindersSent30d}
                </span>
                <span className="text-xs text-ink-muted">
                  {es ? "envíos (30 días)" : "envios (30 dias)"}
                </span>
              </div>
              <p className="text-xs text-ink-secondary">
                {remindersEnabled
                  ? es
                    ? "Confirmaciones 24h/2h activas"
                    : "Confirmações 24h/2h ativas"
                  : es
                    ? "Activa en Configuración de Agenda"
                    : "Ative nas Configurações da Agenda"}
              </p>
            </div>

            <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-border-subtle bg-subtle text-ink-secondary">
              <BellRing size={18} aria-hidden="true" />
            </span>
          </div>

          <div className="mt-4 flex items-center justify-between gap-2 border-t border-border-subtle/70 pt-3">
            <span className="inline-flex items-center rounded-full border border-border-subtle bg-subtle px-2.5 py-0.5 text-xs font-medium text-ink-secondary">
              {es ? "Sin consumo de cuota IA" : "Sem consumo de cota IA"}
            </span>
            <Link
              href="/owner/settings"
              className="inline-flex min-h-11 items-center text-xs font-semibold text-ink-secondary hover:text-ink transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:min-h-8"
            >
              {es ? "Ajustar" : "Ajustar"}
            </Link>
          </div>
        </article>

        {/* Card 3: Fila Humana */}
        <article className="flex flex-col justify-between rounded-2xl border border-border-subtle bg-surface p-4 sm:p-5 shadow-xs">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                {es ? "Cola Humana" : "Fila Humana"}
              </p>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-bold tabular-nums text-ink">
                  {humanQueueCount}
                </span>
                <span className="text-xs text-ink-muted">
                  {humanQueueCount === 1
                    ? es
                      ? "conversación pausada"
                      : "conversa pausada"
                    : es
                      ? "conversaciones pausadas"
                      : "conversas pausadas"}
                </span>
              </div>
              <p className="text-xs text-ink-secondary">
                {humanQueueCount > 0
                  ? es
                    ? "Esperando atención de tu equipo"
                    : "Aguardando um atendente humano"
                  : es
                    ? "Ningún cliente esperando en cola"
                    : "Nenhum cliente aguardando na fila"}
              </p>
            </div>

            <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-border-subtle bg-subtle text-ink-secondary">
              <UserRoundCheck size={18} aria-hidden="true" />
            </span>
          </div>

          <div className="mt-4 flex items-center justify-between gap-2 border-t border-border-subtle/70 pt-3">
            <span className="text-xs text-ink-muted">
              {es ? "Transbordo directo al Inbox" : "Transbordo direto para o Inbox"}
            </span>
            <Link
              href="/owner/whatsapp"
              className="inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-ink hover:text-accent transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:min-h-8"
            >
              {es ? "Abrir Inbox" : "Abrir Inbox"}
              <ArrowUpRight size={13} aria-hidden="true" />
            </Link>
          </div>
        </article>
      </div>

      {/* Diálogo de confirmação para desconectar WhatsApp (ação destrutiva vermelha sólida com texto branco apenas aqui) */}
      {confirmDisconnectOpen && (
        <AgendaDialog
          centered
          title={es ? "Desconectar WhatsApp" : "Desconectar WhatsApp"}
          onClose={() => setConfirmDisconnectOpen(false)}
        >
          <div className="space-y-4">
            <p className="text-sm text-ink-secondary leading-relaxed">
              {es
                ? "Al desconectar, los recordatorios automáticos y la Recepcionista IA dejarán de responder hasta que vuelvas a vincular el número."
                : "Ao desconectar, os lembretes automáticos e a Recepcionista IA deixarão de responder até que o número seja pareado novamente."}
            </p>
            <div className="flex items-center justify-end gap-2 border-t border-border-subtle pt-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmDisconnectOpen(false)}
                className="min-h-11 rounded-xl border-border-subtle text-xs font-semibold cursor-pointer sm:min-h-9"
              >
                {es ? "Cancelar" : "Cancelar"}
              </Button>
              <button
                type="button"
                disabled={disconnecting}
                onClick={() => {
                  setConfirmDisconnectOpen(false);
                  onDisconnect();
                }}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-[var(--status-danger)] px-4 text-xs font-semibold text-[var(--accent-ink)] transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--status-danger)] sm:min-h-9"
              >
                {disconnecting ? (
                  <Loader2 size={13} className="animate-spin" aria-hidden="true" />
                ) : (
                  <Power size={13} aria-hidden="true" />
                )}
                {es ? "Confirmar desconexión" : "Desconectar agora"}
              </button>
            </div>
          </div>
        </AgendaDialog>
      )}
    </>
  );
}

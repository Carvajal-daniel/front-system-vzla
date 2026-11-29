"use client";

import { CalendarClock, Repeat } from "lucide-react";
import {
  addDaysToIsoDate,
  type ClientReturnMode,
} from "@/lib/client-returns";

export interface ReturnScheduleDraft {
  enabled: boolean;
  daysPreset: number | "custom";
  targetDate: string;
  preferredTime: string;
  serviceId: string;
  mode: ClientReturnMode;
  notes: string;
}

export function ReturnScheduleFields({
  draft,
  onChange,
  todayIso,
  services,
  locale,
  disabled = false,
}: {
  draft: ReturnScheduleDraft;
  onChange: (next: ReturnScheduleDraft) => void;
  todayIso: string;
  services: Array<{ id: string; name: string }>;
  locale: string;
  disabled?: boolean;
}) {
  const isEs = locale === "es";
  const presets = [15, 21, 30] as const;

  return (
    <div className="rounded-xl border border-border-subtle bg-subtle/40 p-3 space-y-3">
      <label className="flex cursor-pointer items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-xs font-semibold text-ink">
          <Repeat className="size-4 text-accent" aria-hidden="true" />
          {isEs
            ? "¿Programar retorno / próxima sesión?"
            : "Programar retorno / próxima sessão?"}
        </span>
        <input
          type="checkbox"
          disabled={disabled}
          checked={draft.enabled}
          onChange={(e) => onChange({ ...draft, enabled: e.target.checked })}
          className="size-4 cursor-pointer accent-accent"
        />
      </label>

      {draft.enabled && (
        <div className="space-y-3 border-t border-border-subtle pt-3 text-xs">
          {/* Prazo em dias ou data específica */}
          <div className="space-y-1.5">
            <span className="block font-medium text-ink-secondary">
              {isEs ? "Plazo o fecha del retorno" : "Prazo ou data do retorno"}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {presets.map((days) => {
                const active = draft.daysPreset === days;
                return (
                  <button
                    key={days}
                    type="button"
                    disabled={disabled}
                    onClick={() =>
                      onChange({
                        ...draft,
                        daysPreset: days,
                        targetDate: addDaysToIsoDate(todayIso, days),
                      })
                    }
                    className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                      active
                        ? "border-accent bg-accent text-accent-ink"
                        : "border-border-subtle bg-surface text-ink-secondary hover:text-ink"
                    }`}
                  >
                    {days} {isEs ? "días" : "dias"}
                  </button>
                );
              })}
              <input
                type="date"
                disabled={disabled}
                min={todayIso}
                value={draft.targetDate}
                onChange={(e) =>
                  onChange({
                    ...draft,
                    daysPreset: "custom",
                    targetDate: e.target.value,
                  })
                }
                className="h-8 rounded-lg border border-border-strong bg-surface px-2 text-xs text-ink"
              />
            </div>
          </div>

          {/* Serviço da próxima sessão */}
          {services.length > 0 && (
            <label className="block space-y-1">
              <span className="font-medium text-ink-secondary">
                {isEs ? "Servicio de la próxima sesión" : "Serviço da próxima sessão"}
              </span>
              <select
                disabled={disabled}
                value={draft.serviceId}
                onChange={(e) => onChange({ ...draft, serviceId: e.target.value })}
                className="h-9 w-full cursor-pointer rounded-lg border border-border-strong bg-surface px-2.5 text-xs text-ink"
              >
                {services.map((svc) => (
                  <option key={svc.id} value={svc.id}>
                    {svc.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          {/* Modo: Pré-agendar automaticamente vs Lembrete WhatsApp */}
          <div className="space-y-1.5">
            <span className="block font-medium text-ink-secondary">
              {isEs ? "Acción automática" : "Ação automática"}
            </span>
            <div className="grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                disabled={disabled}
                onClick={() => onChange({ ...draft, mode: "REMINDER_ONLY" })}
                className={`cursor-pointer rounded-xl border p-2.5 text-left transition-colors ${
                  draft.mode === "REMINDER_ONLY"
                    ? "border-accent bg-accent-soft text-ink"
                    : "border-border-subtle bg-surface text-ink-secondary hover:text-ink"
                }`}
              >
                <p className="font-semibold">
                  {isEs ? "Solo recordatorio WhatsApp" : "Apenas lembrete WhatsApp"}
                </p>
                <p className="mt-0.5 text-[11px] opacity-80">
                  {isEs
                    ? "Envía aviso automático cerca de la fecha."
                    : "Dispara lembrete automático próximo à data."}
                </p>
              </button>

              <button
                type="button"
                disabled={disabled}
                onClick={() => onChange({ ...draft, mode: "AUTO_PREBOOK" })}
                className={`cursor-pointer rounded-xl border p-2.5 text-left transition-colors ${
                  draft.mode === "AUTO_PREBOOK"
                    ? "border-accent bg-accent-soft text-ink"
                    : "border-border-subtle bg-surface text-ink-secondary hover:text-ink"
                }`}
              >
                <p className="font-semibold">
                  {isEs ? "Pre-agendar automáticamente" : "Pré-agendar automaticamente"}
                </p>
                <p className="mt-0.5 text-[11px] opacity-80">
                  {isEs
                    ? "Reserva el horario; si está ocupado, crea recordatorio."
                    : "Reserva na agenda; se ocupado, vira lembrete WhatsApp."}
                </p>
              </button>
            </div>
          </div>

          {draft.mode === "AUTO_PREBOOK" && (
            <label className="flex items-center gap-2">
              <CalendarClock className="size-4 text-accent shrink-0" aria-hidden="true" />
              <span className="font-medium text-ink-secondary">
                {isEs ? "Horario sugerido:" : "Horário sugerido:"}
              </span>
              <input
                type="time"
                disabled={disabled}
                value={draft.preferredTime}
                onChange={(e) =>
                  onChange({ ...draft, preferredTime: e.target.value })
                }
                className="h-8 rounded-lg border border-border-strong bg-surface px-2 text-xs text-ink"
              />
            </label>
          )}

          {/* Descrição / Observação do retorno (enviada também no lembrete WhatsApp) */}
          <label className="block space-y-1">
            <span className="font-medium text-ink-secondary">
              {isEs
                ? "Descripción / Observación del retorno"
                : "Descrição / Observação do retorno"}
            </span>
            <textarea
              rows={2}
              maxLength={500}
              disabled={disabled}
              value={draft.notes}
              onChange={(e) => onChange({ ...draft, notes: e.target.value })}
              placeholder={
                isEs
                  ? "Ej: Retoque de mechas, 2ª sesión de hidratación, mantenimiento..."
                  : "Ex: Retoque de luzes, 2ª sessão de hidratação, manutenção..."
              }
              className="w-full rounded-lg border border-border-strong bg-surface px-2.5 py-2 text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none disabled:opacity-50"
            />
          </label>
        </div>
      )}
    </div>
  );
}

"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { ArrowRight, Copy, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSession } from "@/components/ui/auth-guard";
import { companyWeekday } from "@/lib/agenda";
import { agendaIntervals, type CompanySettings } from "@/lib/company-settings";
import { useLocale } from "@/lib/i18n/locale-context";
import { apiRequest } from "@/lib/api-client";
import { saveCompanySettings, useCompanySettings } from "@/lib/use-company-settings";
import { Card, Save, Toggle, useSave } from "../settings-primitives";

type Shift = { start: string; end: string };
type ScheduleDay = { dayOfWeek: number; isOpen: boolean; shifts: Shift[] };
const timeInput = "h-11 w-[132px] rounded-lg border border-border-strong bg-surface px-3 text-sm tabular-nums text-ink focus:border-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/25 disabled:opacity-60";
const presets = [
  { label: "09–18h", start: "09:00", end: "18:00" },
  { label: "08–20h", start: "08:00", end: "20:00" },
  { label: "08–22h", start: "08:00", end: "22:00" },
] as const;

function minutes(value: string) {
  if (!value || !value.includes(":")) return Number.NaN;
  const [hours, mins] = value.split(":").map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(mins)) return Number.NaN;
  return hours * 60 + mins;
}

function timeAt(value: number) {
  return `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
}

function initialSchedule(company: Parameters<typeof companyWeekday>[0]): ScheduleDay[] {
  return [1, 2, 3, 4, 5, 6, 0].map((dayOfWeek) => {
    const { isOpen, hours } = companyWeekday(company, dayOfWeek);
    const shifts = hours?.shifts?.map(({ start, end }) => ({ start: start.slice(0, 5), end: end.slice(0, 5) }));
    return {
      dayOfWeek,
      isOpen,
      shifts: shifts?.length ? shifts : [{
        start: hours?.openTime?.slice(0, 5) || "08:00",
        end: hours?.closeTime?.slice(0, 5) || "19:00",
      }],
    };
  });
}

function AgendaIntervalChips({
  value,
  onChange,
}: {
  value: CompanySettings["agendaInterval"];
  onChange: (value: CompanySettings["agendaInterval"]) => void;
}) {
  const { locale } = useLocale();
  const es = locale === "es";
  return <fieldset className="space-y-3">
    <legend className="sr-only">{es ? "Intervalo de la grade" : "Intervalo da grade"}</legend>
    <div className="inline-flex flex-wrap gap-1 rounded-xl border border-border-subtle bg-subtle p-1">
      {agendaIntervals.map((option) => <label key={option} className={`inline-flex min-h-9 cursor-pointer items-center rounded-lg px-3 text-sm font-semibold transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent ${value === option ? "bg-surface text-ink shadow-xs" : "text-ink-secondary hover:bg-surface/70"}`}>
        <input type="radio" name="agenda-interval" className="sr-only" checked={option === value} onChange={() => onChange(option)} />
        {option} min
      </label>)}
    </div>
  </fieldset>;
}

export function ScheduleSettingsPanel() {
  const { session, refreshSession } = useSession();
  const { locale, t } = useLocale();
  const es = locale === "es";
  const settings = useCompanySettings(session.company.id, undefined, true, true).settings;
  const intervalSave = useSave();
  const scheduleSave = useSave();
  const [intervalDraft, setIntervalDraft] = useState<CompanySettings["agendaInterval"] | undefined>();
  const [schedule, setSchedule] = useState(() => initialSchedule(session.company));
  const openDays = schedule.filter((day) => day.isOpen).length;
  const firstOpenDay = schedule.find((day) => day.isOpen);
  const invalid = schedule.some((day) => day.isOpen && (
    day.shifts.length === 0 || day.shifts.some(({ start, end }, index) =>
      !start || !end || minutes(start) >= minutes(end) || (index > 0 && minutes(day.shifts[index - 1].end) > minutes(start)))
  ));
  const currentInterval = intervalDraft ?? settings.agendaInterval;

  function updateDay(dayOfWeek: number, patch: Partial<ScheduleDay>) {
    setSchedule((current) => current.map((day) => day.dayOfWeek === dayOfWeek ? { ...day, ...patch } : day));
  }

  function applyPreset(start: string, end: string) {
    setSchedule((current) => current.map((day) => day.isOpen ? { ...day, shifts: [{ start, end }] } : day));
  }

  function addBreak(day: ScheduleDay) {
    const candidate = day.shifts
      .map((shift, index) => ({ shift, index, length: minutes(shift.end) - minutes(shift.start) }))
      .filter(({ length }) => length >= 150)
      .sort((a, b) => b.length - a.length)[0];
    if (!candidate) return;
    const pauseLength = Math.min(60, Math.floor((candidate.length - 60) / 3));
    const lunchStart = minutes("12:00");
    const breakStart = minutes(candidate.shift.start) < lunchStart && minutes(candidate.shift.end) > minutes("13:00")
      ? lunchStart
      : minutes(candidate.shift.start) + Math.floor((candidate.length - pauseLength) / 2);
    const next = [...day.shifts];
    next.splice(candidate.index, 1,
      { start: candidate.shift.start, end: timeAt(breakStart) },
      { start: timeAt(breakStart + pauseLength), end: candidate.shift.end },
    );
    updateDay(day.dayOfWeek, { shifts: next });
  }

  function removeBreak(day: ScheduleDay, index: number) {
    const shifts = [...day.shifts];
    shifts.splice(index - 1, 2, { start: shifts[index - 1].start, end: shifts[index].end });
    updateDay(day.dayOfWeek, { shifts });
  }

  function submitSchedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (invalid) return;
    void scheduleSave.run(async () => {
      // Salva também o intervalo da grade se o usuário alterou o chip antes de clicar em "Salvar horários".
      if (intervalDraft !== undefined && intervalDraft !== settings.agendaInterval) {
        await saveCompanySettings(session.company.id, { agendaInterval: intervalDraft });
        setIntervalDraft(undefined);
      }
      await apiRequest("/me/profile", { method: "PATCH", body: {
        operatingDays: schedule.filter((day) => day.isOpen).map((day) => day.dayOfWeek).sort().join(","),
        operatingSchedule: schedule.map(({ dayOfWeek, isOpen, shifts }) => ({
          dayOfWeek,
          isOpen,
          openTime: isOpen ? shifts[0].start : null,
          closeTime: isOpen ? shifts[shifts.length - 1].end : null,
          ...(isOpen && shifts.length > 1 ? { shifts } : {}),
        })),
      } });
      await refreshSession();
    });
  }

  return <div className="space-y-4">
    <Card title={es ? "Días y horarios de atención" : "Dias e horários de funcionamento"}>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border-b border-border-subtle pb-4">
        <span className="text-sm font-semibold text-ink">{es ? `${openDays} días abiertos` : `${openDays} dias abertos`}</span>
        <span className="text-sm text-ink-secondary">{es ? `Semana ${firstOpenDay?.shifts[0].start ?? "—"}–${firstOpenDay?.shifts.at(-1)?.end ?? "—"}` : `Semana ${firstOpenDay?.shifts[0].start ?? "—"}–${firstOpenDay?.shifts.at(-1)?.end ?? "—"}`}</span>
        <form className="flex items-center gap-2" onSubmit={(event) => { event.preventDefault(); if (intervalDraft === undefined) return; void intervalSave.run(async () => { await saveCompanySettings(session.company.id, { agendaInterval: intervalDraft }); setIntervalDraft(undefined); }); }}>
          <span className="text-xs font-medium text-ink-muted">Grade</span><AgendaIntervalChips value={currentInterval} onChange={setIntervalDraft} /><Save state={intervalSave} dirty={intervalDraft !== undefined} />
        </form>
      </div>      <form className="space-y-4" onSubmit={submitSchedule}>
        <div className="flex flex-wrap items-center gap-2 border-b border-border-subtle pb-4">
          <span className="mr-1 text-sm font-medium text-ink-secondary">{es ? "Aplicar horario" : "Atalhos de horário"}</span>
          {presets.map((preset) => <Button key={preset.label} type="button" variant="outline" className="min-h-10" onClick={() => applyPreset(preset.start, preset.end)}>{preset.label}</Button>)}
          <Button type="button" variant="outline" className="min-h-10" disabled={!schedule.find((day) => day.isOpen)} onClick={() => {
            const firstOpen = schedule.find((day) => day.isOpen);
            if (firstOpen) setSchedule((current) => current.map((day) => ({ ...day, isOpen: firstOpen.isOpen, shifts: firstOpen.shifts.map((shift) => ({ ...shift })) })));
          }}><Copy className="size-4" aria-hidden="true" />{es ? "Copiar primer día a todos" : "Copiar primeiro dia para todos"}</Button>
        </div>

        <div className="sticky top-14 z-10 hidden grid-cols-[180px_132px_24px_132px_minmax(120px,auto)_minmax(280px,1fr)] items-center gap-2 border-b border-border-subtle bg-surface/95 px-4 py-2 backdrop-blur-sm xl:grid">
          <span className="text-xs font-semibold text-ink-muted">{es ? "Día" : "Dia"}</span><span /><span /><span /><span />
          <div className="flex justify-between text-[11px] tabular-nums text-ink-muted">{["06","08","10","12","14","16","18","20","22","24"].map((hour) => <span key={hour}>{hour}</span>)}</div>
        </div>
        <div className="space-y-0">
          {schedule.map((day) => {
            const dayLabel = t.days[day.dayOfWeek as 0 | 1 | 2 | 3 | 4 | 5 | 6];
            const first = day.shifts[0];
            const last = day.shifts[day.shifts.length - 1];
            const dayInvalid = day.isOpen && day.shifts.some(({ start, end }, index) => !start || !end || minutes(start) >= minutes(end) || (index > 0 && minutes(day.shifts[index - 1].end) > minutes(start)));
            return <article key={day.dayOfWeek} className={`min-h-16 border-b border-border-subtle px-3 py-3 sm:px-4 ${day.isOpen ? "bg-surface" : "bg-subtle/40 opacity-75"}`}>
              <div className="grid min-w-0 grid-cols-[minmax(120px,auto)_1fr] items-center gap-x-3 gap-y-2 xl:grid-cols-[180px_132px_24px_132px_minmax(120px,auto)_minmax(280px,1fr)] xl:gap-2">
                <label className="flex min-h-11 min-w-0 cursor-pointer items-center gap-2.5 text-sm font-semibold text-ink xl:col-start-1">
                  <Toggle label={`${dayLabel}: ${day.isOpen ? (es ? "abierto" : "aberto") : (es ? "cerrado" : "fechado")}`} checked={day.isOpen} onChange={(checked) => updateDay(day.dayOfWeek, { isOpen: checked })} />
                  <span className="whitespace-nowrap">{dayLabel}</span>
                </label>
                {day.isOpen ? <>
                  <div className="col-span-2 grid grid-cols-[132px_24px_132px_auto] items-center gap-2 xl:contents">
                    <label className="flex items-center gap-1.5 text-xs text-ink-muted xl:col-start-2"><span className="sr-only">{es ? "Abre" : "Abre"}</span><input aria-label={`${dayLabel}, abre`} className={timeInput} type="time" step={60} required value={first.start} onChange={(event) => updateDay(day.dayOfWeek, { shifts: day.shifts.map((shift, index) => index === 0 ? { ...shift, start: event.target.value } : shift) })} /></label>
                    <ArrowRight className="hidden size-4 text-ink-muted xl:block" aria-hidden="true" />
                    <label className="flex items-center gap-1.5 text-xs text-ink-muted xl:col-start-4"><span className="sr-only">{es ? "Cierra" : "Fecha"}</span><input aria-label={`${dayLabel}, fecha`} className={timeInput} type="time" step={60} required value={last.end} onChange={(event) => updateDay(day.dayOfWeek, { shifts: day.shifts.map((shift, index) => index === day.shifts.length - 1 ? { ...shift, end: event.target.value } : shift) })} /></label>
                    <Button type="button" variant="ghost" className="min-h-10 justify-self-start px-2 xl:col-start-5" disabled={!day.shifts.some((shift) => minutes(shift.end) - minutes(shift.start) >= 150)} onClick={() => addBreak(day)}><Plus className="size-4" aria-hidden="true" />{es ? "Intervalo" : "+ Intervalo"}</Button>
                  </div>
                  {day.shifts.length > 1 && <div className="col-span-2 flex flex-wrap gap-2 xl:col-start-1 xl:col-end-6">{day.shifts.slice(1).map((shift, index) => <div key={`${shift.start}-${shift.end}-${index}`} className="inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-subtle px-2.5 py-1"><span className="text-xs text-ink-secondary">{es ? "Pausa" : "Intervalo"}</span><span className="text-xs tabular-nums text-ink">{day.shifts[index].end}–{shift.start}</span><Button type="button" variant="ghost" className="size-8 min-h-8 min-w-8 p-0" aria-label={`${es ? "Quitar pausa" : "Remover intervalo"} ${index + 1}, ${dayLabel}`} onClick={() => removeBreak(day, index + 1)}><Trash2 className="size-4" aria-hidden="true" /></Button></div>)}</div>}
                  <div aria-label={es ? `Horario de ${dayLabel}` : `Faixa de horário de ${dayLabel}`} className="relative col-span-2 h-4 min-w-0 overflow-hidden rounded-full bg-subtle xl:col-span-1 xl:col-start-6">
                    {day.shifts.map((shift, index) => { const startMin = minutes(shift.start); const endMin = minutes(shift.end); const left = Number.isFinite(startMin) ? Math.max(0, startMin / 1440 * 100) : 0; const right = Number.isFinite(endMin) ? Math.min(100, endMin / 1440 * 100) : left; return <span key={`${shift.start}-${shift.end}-${index}`} className="absolute inset-y-0 rounded-full bg-accent" style={{ left: `${left}%`, width: `${Math.max(0, right - left)}%` }} />; })}
                    <span className="sr-only">{first.start} – {last.end}</span>
                  </div>
                  {dayInvalid && <p role="alert" className="col-span-2 text-sm text-rose-600 dark:text-rose-400 xl:col-span-full">{es ? "La hora de cierre debe ser posterior a la apertura y los intervalos no pueden superponerse." : "O fechamento deve ser depois da abertura, e os intervalos não podem se sobrepor."}</p>}
                </> : <p className="col-span-2 flex min-h-11 items-center rounded-lg border border-dashed border-border-subtle bg-subtle px-3 text-sm font-medium text-ink-muted xl:col-start-2 xl:col-end-7">{es ? "Cerrado" : "Fechado"}</p>}
              </div>
            </article>;
          })}
        </div>        {invalid && <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">{es ? "Corrige los horarios indicados antes de guardar." : "Corrija os horários indicados antes de salvar."}</p>}
        <div className="flex justify-end gap-3 pt-1">
          <Button
            type="submit"
            disabled={invalid || scheduleSave.saving}
            className="min-h-11 bg-accent px-5 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-50"
          >
            {scheduleSave.saving
              ? es ? "Guardando…" : "Salvando…"
              : es ? "Guardar horarios" : "Salvar horários"}
          </Button>
          <Save state={scheduleSave} disabled={invalid} />
        </div>
      </form>
    </Card>
  </div>;
}


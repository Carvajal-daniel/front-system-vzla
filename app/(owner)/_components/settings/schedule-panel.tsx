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
import { Card, Save, useSave } from "../settings-primitives";

type Shift = { start: string; end: string };
type ScheduleDay = { dayOfWeek: number; isOpen: boolean; shifts: Shift[] };
const timeInput = "h-10 w-[5.25rem] rounded-lg border border-border-strong bg-surface px-2 text-sm text-ink focus:border-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/25 disabled:opacity-60";
const presets = [
  { label: "09–18h", start: "09:00", end: "18:00" },
  { label: "08–20h", start: "08:00", end: "20:00" },
  { label: "08–22h", start: "08:00", end: "22:00" },
] as const;

function minutes(value: string) {
  const [hours, mins] = value.split(":").map(Number);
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
    <legend className="text-sm font-semibold text-ink">{es ? "Intervalo de la cuadrícula interna" : "Intervalo da grade interna"}</legend>
    <div className="flex flex-wrap gap-2">
      {agendaIntervals.map((option) => <label key={option} className={`inline-flex min-h-11 cursor-pointer items-center rounded-xl border px-4 text-sm font-semibold transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent ${value === option ? "border-accent bg-accent text-accent-ink" : "border-border-subtle bg-surface text-ink-secondary hover:bg-subtle"}`}>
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

  function updateBreak(day: ScheduleDay, index: number, edge: "start" | "end", value: string) {
    const shifts = [...day.shifts];
    if (edge === "start") shifts[index - 1] = { ...shifts[index - 1], end: value };
    else shifts[index] = { ...shifts[index], start: value };
    updateDay(day.dayOfWeek, { shifts });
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
    <form className="space-y-4" onSubmit={(event) => {
      event.preventDefault();
      if (intervalDraft === undefined) return;
      void intervalSave.run(async () => {
        await saveCompanySettings(session.company.id, { agendaInterval: intervalDraft });
        setIntervalDraft(undefined);
      });
    }}>
      <Card title={es ? "Intervalo de la agenda" : "Grade da agenda"}>
        <p className="text-sm text-ink-secondary">{es ? "Define cada cuánto aparecen los horarios disponibles." : "Defina de quanto em quanto tempo os horários ficam disponíveis na agenda."}</p>
        <AgendaIntervalChips value={currentInterval} onChange={setIntervalDraft} />
        <Save state={intervalSave} disabled={intervalDraft === undefined} />
      </Card>
    </form>

    <Card title={es ? "Días y horarios de atención" : "Dias e horários de funcionamento"} aside={<span className="rounded-full bg-subtle px-3 py-1 text-xs font-semibold text-ink-secondary">{es ? `${openDays} días abiertos` : `${openDays} dias abertos`}</span>}>
      <form className="space-y-4" onSubmit={submitSchedule}>
        <div className="flex flex-wrap items-center gap-2 border-b border-border-subtle pb-4">
          <span className="mr-1 text-sm font-medium text-ink-secondary">{es ? "Aplicar horario" : "Atalhos de horário"}</span>
          {presets.map((preset) => <Button key={preset.label} type="button" variant="outline" className="min-h-10" onClick={() => applyPreset(preset.start, preset.end)}>{preset.label}</Button>)}
          <Button type="button" variant="outline" className="min-h-10" disabled={!schedule.find((day) => day.isOpen)} onClick={() => {
            const firstOpen = schedule.find((day) => day.isOpen);
            if (firstOpen) setSchedule((current) => current.map((day) => ({ ...day, isOpen: firstOpen.isOpen, shifts: firstOpen.shifts.map((shift) => ({ ...shift })) })));
          }}><Copy className="size-4" aria-hidden="true" />{es ? "Copiar primer día a todos" : "Copiar primeiro dia para todos"}</Button>
        </div>

        <div className="space-y-3">
          {schedule.map((day) => {
            const dayLabel = t.days[day.dayOfWeek as 0 | 1 | 2 | 3 | 4 | 5 | 6];
            const first = day.shifts[0];
            const last = day.shifts[day.shifts.length - 1];
            const dayInvalid = day.isOpen && day.shifts.some(({ start, end }, index) => !start || !end || minutes(start) >= minutes(end) || (index > 0 && minutes(day.shifts[index - 1].end) > minutes(start)));
            return <article key={day.dayOfWeek} className={`min-w-0 rounded-xl border p-3 transition-opacity sm:p-4 ${day.isOpen ? "border-border-subtle bg-surface" : "border-border-subtle bg-subtle/50 opacity-75"}`}>
              <div className="grid min-w-0 gap-3 sm:grid-cols-[9.25rem_minmax(0,1fr)] sm:items-start">
                <label className="flex min-h-11 min-w-0 cursor-pointer items-center gap-2.5 text-sm font-semibold text-ink">
                  <input type="checkbox" role="switch" aria-label={`${dayLabel}: ${day.isOpen ? (es ? "abierto" : "aberto") : (es ? "cerrado" : "fechado")}`} className="settings-switch shrink-0" checked={day.isOpen} onChange={(event) => updateDay(day.dayOfWeek, { isOpen: event.target.checked })} />
                  <span className="whitespace-nowrap">{dayLabel}</span>
                </label>
                {day.isOpen ? <div className="min-w-0 space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="flex items-center gap-1.5 text-xs text-ink-muted"><span>{es ? "Abre" : "Abre"}</span><input aria-label={`${dayLabel}, abre`} className={timeInput} type="time" step={60} required value={first.start} onChange={(event) => updateDay(day.dayOfWeek, { shifts: day.shifts.map((shift, index) => index === 0 ? { ...shift, start: event.target.value } : shift) })} /></label>
                    <ArrowRight className="size-4 text-ink-muted" aria-hidden="true" />
                    <label className="flex items-center gap-1.5 text-xs text-ink-muted"><span>{es ? "Cierra" : "Fecha"}</span><input aria-label={`${dayLabel}, fecha`} className={timeInput} type="time" step={60} required value={last.end} onChange={(event) => updateDay(day.dayOfWeek, { shifts: day.shifts.map((shift, index) => index === day.shifts.length - 1 ? { ...shift, end: event.target.value } : shift) })} /></label>
                    <Button type="button" variant="ghost" className="min-h-10 px-2" disabled={!day.shifts.some((shift) => minutes(shift.end) - minutes(shift.start) >= 150)} onClick={() => addBreak(day)}><Plus className="size-4" aria-hidden="true" />{es ? "+ Pausa" : "+ Intervalo"}</Button>
                  </div>

                  {day.shifts.length > 1 && <div className="flex flex-wrap gap-2">
                    {day.shifts.slice(1).map((shift, index) => <div key={`${shift.start}-${shift.end}-${index}`} className="inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-border-subtle bg-subtle/60 px-2 py-1.5">
                      <span className="text-xs font-medium text-ink-secondary">{es ? "Pausa" : "Intervalo"}</span>
                      <input aria-label={`${dayLabel}, ${es ? "inicio de pausa" : "início do intervalo"} ${index + 1}`} className={`${timeInput} h-9`} type="time" step={60} required value={day.shifts[index].end} onChange={(event) => updateBreak(day, index + 1, "start", event.target.value)} />
                      <span aria-hidden="true" className="text-xs text-ink-muted">→</span>
                      <input aria-label={`${dayLabel}, ${es ? "fin de pausa" : "fim do intervalo"} ${index + 1}`} className={`${timeInput} h-9`} type="time" step={60} required value={shift.start} onChange={(event) => updateBreak(day, index + 1, "end", event.target.value)} />
                      <Button type="button" variant="ghost" className="size-9 min-h-9 min-w-9 p-0 text-ink-muted" aria-label={`${es ? "Quitar pausa" : "Remover intervalo"} ${index + 1}, ${dayLabel}`} onClick={() => removeBreak(day, index + 1)}><Trash2 className="size-4" aria-hidden="true" /></Button>
                    </div>)}
                  </div>}

                  <div aria-label={es ? `Horario de ${dayLabel}` : `Faixa de horário de ${dayLabel}`} className="relative h-2 overflow-hidden rounded-full bg-subtle">
                    {day.shifts.map((shift, index) => {
                      const left = Math.max(0, minutes(shift.start) / 1440 * 100);
                      const right = Math.min(100, minutes(shift.end) / 1440 * 100);
                      return <span key={`${shift.start}-${shift.end}-${index}`} className="absolute inset-y-0 rounded-full bg-accent" style={{ left: `${left}%`, width: `${Math.max(0, right - left)}%` }} />;
                    })}
                  </div>
                  {dayInvalid && <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">{es ? "La hora de cierre debe ser posterior a la apertura y los intervalos no pueden superponerse." : "O fechamento deve ser depois da abertura, e os intervalos não podem se sobrepor."}</p>}
                </div> : <p className="flex min-h-11 items-center text-sm font-medium text-ink-muted">{es ? "Cerrado" : "Fechado"}</p>}
              </div>
            </article>;
          })}
        </div>
        {invalid && <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">{es ? "Corrige los horarios indicados antes de guardar." : "Corrija os horários indicados antes de salvar."}</p>}
        <div className="flex justify-end"><Save state={scheduleSave} disabled={invalid} /></div>
      </form>
    </Card>
  </div>;
}


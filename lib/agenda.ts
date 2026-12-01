import type { Appointment, ScheduleBlock } from "@/lib/types/appointment";
import type { ReminderSettings } from "@/lib/company-settings";
import { apiRequest } from "@/lib/api-client";
import { normalizePhoneE164 } from "@/lib/phone-e164";
import { renderReminderMessage } from "@/lib/reminder-templates";
import type { Company } from "@/lib/types/auth";

export type AgendaView = "day" | "week" | "month" | "list";
export const agendaViews: AgendaView[] = ["day", "week", "month", "list"];

export function calendarDate(day: string) {
  return new Date(`${day}T00:00:00Z`);
}

export function parseAgendaDate(value: unknown): string | undefined {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return;

  const date = calendarDate(value);
  if (Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value) {
    return value;
  }
}

export function shiftAgendaDay(day: string, steps: number) {
  const date = calendarDate(day);
  date.setUTCDate(date.getUTCDate() + steps);
  return date.toISOString().slice(0, 10);
}

export function shiftAgendaMonth(day: string, steps: number) {
  const date = calendarDate(`${day.slice(0, 7)}-01`);
  date.setUTCMonth(date.getUTCMonth() + steps);
  return date.toISOString().slice(0, 10);
}

function weekStart(day: string) {
  return shiftAgendaDay(day, -((calendarDate(day).getUTCDay() + 6) % 7));
}

export function agendaDays(from: string, count: number) {
  return Array.from({ length: count }, (_, index) => shiftAgendaDay(from, index));
}

export function agendaMonth(day: string) {
  const start = shiftAgendaMonth(day, 0);
  const end = shiftAgendaMonth(day, 1);
  const from = weekStart(start);
  const last = shiftAgendaDay(weekStart(shiftAgendaDay(end, -1)), 7);
  const count = (calendarDate(last).getTime() - calendarDate(from).getTime()) / 86_400_000;
  return { start, end, from, to: last, days: agendaDays(from, count) };
}

export function agendaRange(view: AgendaView, day: string) {
  if (view === "day") return { from: day, to: shiftAgendaDay(day, 1), days: [day] };
  if (view === "week") {
    const from = weekStart(day);
    return { from, to: shiftAgendaDay(from, 7), days: agendaDays(from, 7) };
  }
  const month = agendaMonth(day);
  return view === "month" ? month : { from: month.start, to: month.end, days: month.days.filter((date) => date >= month.start && date < month.end) };
}

export function formatAgendaDay(date: string, locale: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" }).format(calendarDate(date));
}

export function agendaClock(timezone: string) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  });
  return (instant: string | number) => {
    const parts = Object.fromEntries(formatter.formatToParts(new Date(instant)).map(({ type, value }) => [type, value]));
    return { date: `${parts.year}-${parts.month}-${parts.day}`, minute: Number(parts.hour) * 60 + Number(parts.minute) };
  };
}

export function agendaBoundary(day: string, timezone: string) {
  const clock = agendaClock(timezone);
  const midnight = calendarDate(day).getTime();
  const localMillis = (instant: number) => {
    const local = clock(instant);
    return calendarDate(local.date).getTime() + local.minute * 60_000;
  };
  const first = midnight - (localMillis(midnight) - midnight);
  const second = midnight - (localMillis(first) - first);
  // At a forward offset change at midnight, use the first real time of the new civil day.
  return new Date(localMillis(second) === midnight ? second : Math.max(first, second)).toISOString();
}

/**
 * Converte data e minuto civis locais no fuso horário informado para um instante ISO UTC exato.
 * Permite posicionar reagendamentos arrastados na grade de forma precisa e imune a diferenças de fuso do navegador.
 */
export function localDayMinuteToUtcIso(day: string, minute: number, timezone: string): string {
  const clock = agendaClock(timezone);
  const targetLocal = calendarDate(day).getTime() + minute * 60_000;
  const localMillis = (instant: number) => {
    const local = clock(instant);
    return calendarDate(local.date).getTime() + local.minute * 60_000;
  };
  const first = targetLocal - (localMillis(targetLocal) - targetLocal);
  const second = targetLocal - (localMillis(first) - targetLocal);
  return new Date(localMillis(second) === targetLocal ? second : Math.max(first, second)).toISOString();
}

export function companyWeekday(company: Pick<Company, "operatingSchedule" | "operatingDays">, weekday: number) {
  const hours = company.operatingSchedule?.find((entry) => entry.dayOfWeek === weekday);
  const operatingDays = company.operatingDays?.trim();
  // Settings and calendar dates both use 0 for Sunday, even when the display starts on Monday.
  const isOpen = hours?.isOpen ?? (operatingDays
    ? operatingDays.split(",").some((entry) => entry.trim() === String(weekday))
    : weekday !== 0);
  return { isOpen, hours };
}

export function companyDay(company: Pick<Company, "operatingSchedule" | "operatingDays">, day: string) {
  const { isOpen, hours } = companyWeekday(company, calendarDate(day).getUTCDay());
  const shifts = hours?.shifts ?? (hours?.openTime && hours.closeTime
    ? [{ start: hours.openTime, end: hours.closeTime }] : []);
  const closed = !isOpen || Boolean(hours && shifts.length === 0);
  return { closed, hours, shifts };
}

export function isAppointmentPaid(payment?: { collectedInCents: number; netInCents: number } | null) {
  return !!payment && payment.collectedInCents > 0 && payment.collectedInCents >= payment.netInCents;
}

export function isReadyToComplete(appointment: Pick<Appointment, "status" | "endsAt">, now: number) {
  return appointment.status === "CONFIRMED" && now >= Date.parse(appointment.endsAt);
}

export function overlapsScheduleBlock(
  blocks: readonly ScheduleBlock[], startsAt: number, endsAt: number, collaboratorId?: string,
) {
  return blocks.some((block) =>
    // Bloqueio individual (com collaboratorId) só bloqueia o profissional dono dele;
    // bloqueios da empresa (collaboratorId nulo) bloqueiam toda a agenda.
    (!block.collaboratorId || (Boolean(collaboratorId) && block.collaboratorId === collaboratorId)) &&
    Date.parse(block.startsAt) < endsAt && Date.parse(block.endsAt) > startsAt,
  );
}

export function findAppointmentConflict(
  appointments: readonly Appointment[], appointment: Pick<Appointment, "id" | "collaboratorId">,
  startsAt: number, endsAt: number,
) {
  return appointments.find((row) =>
    row.id !== appointment.id && row.collaboratorId === appointment.collaboratorId &&
    (row.status === "PENDING" || row.status === "PENDING_PAYMENT" || row.status === "CONFIRMED" || row.status === "COMPLETED") &&
    Date.parse(row.startsAt) < endsAt && Date.parse(row.endsAt) > startsAt,
  );
}

export function isUnpaidCompleted(
  appointment: Pick<Appointment, "status" | "usesClubBenefit" | "servicePriceInCentsSnapshot">,
  payment?: { openInCents: number },
) {
  if (appointment.usesClubBenefit || appointment.servicePriceInCentsSnapshot === 0) {
    return false;
  }
  return appointment.status === "COMPLETED" && (payment?.openInCents ?? 0) > 0;
}

export interface WhatsAppReminderOptions {
  companyName?: string;
  professionalName?: string;
  reminders?: ReminderSettings | null;
  appUrl?: string;
}

export interface WhatsAppReminderDraft {
  phone: string;
  message: string;
}

/**
 * Monta o rascunho de mensagem de WhatsApp com telefone normalizado em E.164.
 * Regra de Ouro do WhatsApp: nunca gera links externos; o envio ocorre exclusivamente via MessagingService interno.
 */
export function buildWhatsAppReminderDraft(
  appointment: Appointment,
  locale: string,
  timezone: string,
  purpose: "reminder" | "placement" = "reminder",
  options?: WhatsAppReminderOptions,
): WhatsAppReminderDraft | null {
  const defaultCountry = timezone === "America/Caracas" ? "VE" : "BR";
  const phone = normalizePhoneE164(appointment.clientPhone, defaultCountry);
  if (!phone) return null;

  const startsAt = new Date(appointment.startsAt);
  const date = new Intl.DateTimeFormat(locale, {
    timeZone: timezone,
    dateStyle: "short",
    timeStyle: "short",
  }).format(startsAt);
  const datePart = new Intl.DateTimeFormat(locale, {
    timeZone: timezone,
    dateStyle: "short",
  }).format(startsAt);
  const timePart = new Intl.DateTimeFormat(locale, {
    timeZone: timezone,
    timeStyle: "short",
  }).format(startsAt);
  const companySuffix = options?.companyName
    ? locale === "es"
      ? ` en ${options.companyName}`
      : ` na ${options.companyName}`
    : "";

  if (appointment.status === "CANCELED") {
    const reasonText = appointment.cancellationReason?.trim()
      ? locale === "es"
        ? ` Motivo: ${appointment.cancellationReason.trim()}.`
        : ` Motivo: ${appointment.cancellationReason.trim()}.`
      : "";
    const message =
      locale === "es"
        ? `Hola, ${appointment.clientName}. Te informamos que tu cita de ${appointment.serviceNameSnapshot} el ${datePart} a las ${timePart}${companySuffix} fue cancelada.${reasonText} Cuando quieras reprogramar un nuevo horario, ¡estamos a tu disposición por aquí!`
        : `Olá, ${appointment.clientName}. Informamos que o seu agendamento de ${appointment.serviceNameSnapshot} em ${datePart} às ${timePart}${companySuffix} foi cancelado.${reasonText} Quando quiser remarcar um novo horário, estamos à disposição por aqui!`;
    return { phone, message };
  }

  if (appointment.status === "NO_SHOW") {
    const message =
      locale === "es"
        ? `Hola, ${appointment.clientName}. Notamos que no pudiste asistir a tu cita de ${appointment.serviceNameSnapshot} el ${datePart} a las ${timePart}${companySuffix}. Si deseas reprogramar para otro día y horario, ¡solo escríbenos por aquí!`
        : `Olá, ${appointment.clientName}. Notamos que você não pôde comparecer ao seu agendamento de ${appointment.serviceNameSnapshot} em ${datePart} às ${timePart}${companySuffix}. Caso queira remarcar para outro dia e horário, é só nos chamar por aqui!`;
    return { phone, message };
  }

  if (purpose === "placement") {
    const message =
      locale === "es"
        ? `Hola, ${appointment.clientName}. Se liberó un horario y confirmamos tu cita de ${appointment.serviceNameSnapshot} el ${date}.`
        : `Olá, ${appointment.clientName}. Surgiu uma vaga e confirmamos seu agendamento de ${appointment.serviceNameSnapshot} em ${date}.`;
    return { phone, message };
  }

  if (options?.companyName || options?.professionalName || options?.reminders) {
    const reminderLocale = locale === "es" ? "es" : "pt-BR";
    const message = renderReminderMessage(
      options.reminders?.template ?? "plain",
      {
        clientName: appointment.clientName,
        companyName:
          options.companyName ??
          (reminderLocale === "es" ? "nuestro establecimiento" : "nosso estabelecimento"),
        professionalName:
          options.professionalName ??
          (reminderLocale === "es" ? "nuestro equipo" : "nossa equipe"),
        serviceName: appointment.serviceNameSnapshot,
        date: datePart,
        time: timePart,
        appUrl: options.appUrl,
      },
      { locale: reminderLocale, customMessage: options.reminders?.message },
    );
    return { phone, message };
  }

  const message =
    locale === "es"
      ? `Hola, ${appointment.clientName}. Te recordamos tu cita de ${appointment.serviceNameSnapshot} el ${date}. ¿Puedes confirmar tu asistencia?`
      : `Olá, ${appointment.clientName}. Lembramos do seu agendamento de ${appointment.serviceNameSnapshot} em ${date}. Pode confirmar sua presença?`;
  return { phone, message };
}

export async function dispatchInternalWhatsAppMessage(input: {
  to: string;
  content: string;
  originModule?: "AGENDA" | "CLIENTS" | "ASSISTANT" | "LOYALTY" | "INBOX" | "OPERATIONS";
  purpose?: "INDIVIDUAL" | "REMINDER" | "SURVEY" | "LOYALTY" | "AI_REPLY" | "CAMPAIGN";
  contactName?: string | null;
}) {
  return apiRequest<{
    provider: string;
    normalizedPhone: string;
    externalMessageId: string | null;
  }>("/whatsapp/messages/dispatch", {
    method: "POST",
    body: {
      to: input.to,
      content: input.content,
      originModule: input.originModule ?? "AGENDA",
      purpose: input.purpose ?? "REMINDER",
      contactName: input.contactName ?? null,
    },
  });
}

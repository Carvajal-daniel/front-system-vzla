"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  Ban,
  CalendarDays,
  Crown,
  Info,
  LoaderCircle,
  ChevronDown,
  Plus,
  Search,
  ShieldAlert,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { clientPhoneKey, getClientBookingStatus, useClients } from "@/lib/use-clients";
import { ApiError, apiRequest } from "@/lib/api-client";
import { agendaMonth, localDayMinuteToUtcIso, shiftAgendaDay } from "@/lib/agenda";
import {
  formatNationalPhoneDisplay,
  formatDateTimeInTimezone,
  formatPhoneToE164,
  formatPriceFromCents,
  formatTimeInTimezone,
  isValidInternationalPhone,
  stripNonDigits,
} from "@/lib/format";
import { useLocale } from "@/lib/i18n/locale-context";
import { agendaStrings } from "@/lib/i18n/agenda";
import type {
  Appointment,
  CreateAppointmentPayload,
  RescheduleAppointmentPayload,
} from "@/lib/types/appointment";
import type { Company } from "@/lib/types/auth";
import type { PhoneCountryCode, PublicAvailabilityResponse } from "@/lib/types/public-booking";
import type { Service, ServiceCollaboratorsResponse } from "@/lib/types/service";
import type { Collaborator } from "@/lib/types/team";
import { useWaitlist } from "@/lib/use-waitlist";
import { loyaltyApi, type LoyaltyRewardDTO } from "@/lib/loyalty-api";
import { useCompanySettings } from "@/lib/use-company-settings";
import type { ClubSubscription } from "@/lib/online-payments";
import { AgendaBlockForm } from "./agenda-block-form";
import { AgendaMonthGrid } from "./agenda-calendar";
import { AgendaDialog, AgendaSelect, ProfessionalAvatar } from "./agenda-controls";
import { ConfirmDialog } from "./confirm-dialog";

const field =
  "min-h-10 w-full rounded-xl border border-border-subtle bg-surface px-3 py-2 text-sm text-ink outline-none focus-visible:border-accent";
const emptyDays = new Set<string>();

type Result<T> = { key: string; value?: T; failed?: boolean };
export type AgendaEditorTab = "appointment" | "block" | "waitlist";

function splitClientPhone(value: string, fallback: PhoneCountryCode) {
  const digits = stripNonDigits(value);
  if (/^55\d{10,11}$/.test(digits)) return { country: "+55" as const, digits: digits.slice(2) };
  if (/^58\d{10}$/.test(digits)) return { country: "+58" as const, digits: digits.slice(2) };
  return { country: fallback, digits };
}

export function AgendaEditor({
  company,
  collaborators,
  services,
  today,
  focusDate,
  initialDate,
  initialTime,
  initialEndTime,
  initialPersonId,
  initialTab = "appointment",
  initialClientName,
  initialClientPhone,
  initialServiceId,
  initialIsFitIn = false,
  appointment,
  onClose,
  onSaved,
  onBlockSaved,
}: {
  company: Company;
  collaborators: Collaborator[];
  services: Service[];
  today: string;
  focusDate: string;
  initialDate?: string;
  initialTime?: string;
  initialEndTime?: string;
  initialPersonId?: string;
  initialTab?: AgendaEditorTab;
  initialClientName?: string;
  initialClientPhone?: string;
  initialServiceId?: string;
  initialIsFitIn?: boolean;
  appointment?: Appointment;
  onClose: () => void;
  onSaved: (appointment: Appointment) => void;
  onBlockSaved?: () => void;
}) {
  const { locale, t } = useLocale();
  const copy = agendaStrings(locale);
  const waitlist = useWaitlist(company.id);
  const { clients, loading: clientsLoading, createClient } = useClients(company.id);
  const { settings } = useCompanySettings(company.id, undefined, !appointment, !appointment);
  const [clubSubscriptions, setClubSubscriptions] = useState<ClubSubscription[]>([]);

  useEffect(() => {
    if (appointment) return;
    const controller = new AbortController();
    void apiRequest<ClubSubscription[]>("/client-subscriptions", { signal: controller.signal })
      .then((rows) => {
        if (!controller.signal.aborted && Array.isArray(rows)) {
          setClubSubscriptions(rows);
        }
      })
      .catch(() => {
        // Sem assinaturas ou permissão não-owner: mantém lista vazia sem bloquear o agendamento.
      });
    return () => controller.abort();
  }, [appointment]);

  // Controle de abas: Novo Agendamento, Bloquear Agenda, Fila de Espera
  const [activeTab, setActiveTab] = useState<AgendaEditorTab>(
    appointment ? "appointment" : initialTab,
  );
  const [appointmentStep, setAppointmentStep] = useState<1 | 2 | 3>(1);

  // ==========================================
  // ESTADOS DA ABA 1: NOVO AGENDAMENTO
  // ==========================================
  const initialD = appointment ? "" : initialDate ?? "";
  const [serviceId, setServiceId] = useState(
    appointment?.serviceId ?? initialServiceId ?? (services.length === 1 ? services[0].id : ""),
  );
  const [additionalServiceIds, setAdditionalServiceIds] = useState<string[]>([]);
  const [personId, setPersonId] = useState(
    appointment?.collaboratorId ?? initialPersonId ?? "",
  );
  const [month, setMonth] = useState(
    initialD && initialD >= today ? initialD : focusDate >= today ? focusDate : today,
  );
  const [date, setDate] = useState(initialD);
  const [time, setTime] = useState(appointment ? appointment.startsAt : initialTime ?? "");
  const selectedRange = initialTime && initialEndTime && initialD === date ? { start: initialTime, end: initialEndTime } : null;
  const [name, setName] = useState(initialClientName ?? "");
  const initialPhone = splitClientPhone(initialClientPhone ?? "", locale === "es" ? "+58" : "+55");
  const [phone, setPhone] = useState(initialPhone.digits);
  const [country, setCountry] = useState<PhoneCountryCode>(initialPhone.country);
  const [notes, setNotes] = useState("");
  const [isFitIn, setIsFitIn] = useState(Boolean(!appointment && initialIsFitIn));
  const [fitInCustomTime, setFitInCustomTime] = useState("");
  const [preservePreselectedSlot, setPreservePreselectedSlot] = useState(
    Boolean(!appointment && initialDate && initialTime),
  );
  const [fitInNowMs, setFitInNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!isFitIn) return;
    const interval = window.setInterval(() => setFitInNowMs(Date.now()), 30_000);
    return () => window.clearInterval(interval);
  }, [isFitIn]);
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurrenceInterval, setRecurrenceInterval] = useState<"weekly" | "biweekly" | "monthly">(
    "weekly",
  );
  const [sendWhatsAppReminder, setSendWhatsAppReminder] = useState(true);
  const [moreOptionsOpen, setMoreOptionsOpen] = useState(
    Boolean(notes || isRecurring || !sendWhatsAppReminder),
  );
  const [isClientDropdownOpen, setIsClientDropdownOpen] = useState(false);
  const [serviceQuery, setServiceQuery] = useState("");
  const [servicePickerOpen, setServicePickerOpen] = useState(false);
  const [additionalPickerOpen, setAdditionalPickerOpen] = useState(false);
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [phoneValidationError, setPhoneValidationError] = useState("");
  const phoneInputRef = useRef<HTMLInputElement>(null);

  const [savingAppointment, setSavingAppointment] = useState(false);
  const [appointmentError, setAppointmentError] = useState("");
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);
  const [clubPlans, setClubPlans] = useState<Array<{ id: string; allowedDaysOfWeek?: number[] | null; includedServiceIds?: string[] }>>([]);
  const [overrideReason, setOverrideReason] = useState("");
  const [availableLoyaltyRewards, setAvailableLoyaltyRewards] = useState<LoyaltyRewardDTO[]>([]);
  const [selectedLoyaltyRewardId, setSelectedLoyaltyRewardId] = useState<string>("");
  const [refreshAvailability, setRefreshAvailability] = useState(0);
  const isStartedAppointment = Boolean(
    appointment && Date.parse(appointment.startsAt) <= Date.now(),
  );

  // Etapa 4: Consulta prêmios de fidelidade disponíveis (EARNED) pelo telefone do cliente ao agendar.
  useEffect(() => {
    if (appointment) return;
    const digits = stripNonDigits(phone);
    if (digits.length < 8) {
      setAvailableLoyaltyRewards([]);
      setSelectedLoyaltyRewardId("");
      return;
    }
    const controller = new AbortController();
    const formatted = formatPhoneToE164(country, phone);
    void loyaltyApi
      .getClientAvailableRewards(formatted, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        const earned = (res.rewards ?? []).filter((r) => r.status === "EARNED");
        setAvailableLoyaltyRewards(earned);
      })
      .catch(() => {
        if (!controller.signal.aborted) setAvailableLoyaltyRewards([]);
      });
    return () => controller.abort();
  }, [appointment, country, phone]);

  const [links, setLinks] = useState<Result<string[]>>({ key: "" });
  const [availability, setAvailability] = useState<Result<string[]>>({ key: "" });
  const [slots, setSlots] = useState<Result<PublicAvailabilityResponse>>({ key: "" });
  const [step1PreviewSlots, setStep1PreviewSlots] = useState<Result<PublicAvailabilityResponse>>({ key: "" });

  // ==========================================
  // ESTADOS DA ABA 2: BLOQUEAR AGENDA
  // ==========================================
  const [savingBlock, setSavingBlock] = useState(false);
  const [isBlockDirty, setIsBlockDirty] = useState(false);

  // ==========================================
  // ESTADOS DA ABA 3: FILA DE ESPERA
  // ==========================================
  const [waitClientName, setWaitClientName] = useState(initialClientName ?? "");
  const [waitClientPhone, setWaitClientPhone] = useState(initialClientPhone ?? "");
  const [waitCountry, setWaitCountry] = useState<PhoneCountryCode>(
    locale === "es" ? "+58" : "+55",
  );
  const [waitServiceId, setWaitServiceId] = useState(initialServiceId ?? "");
  const [waitCollaboratorId, setWaitCollaboratorId] = useState("");
  const [waitTimingMode, setWaitTimingMode] = useState<"ANY_TIME" | "SPECIFIC">("ANY_TIME");
  const [waitPreferredDate, setWaitPreferredDate] = useState(initialD || today);
  const [waitPreferredTime, setWaitPreferredTime] = useState("14:00");
  const [waitNotes, setWaitNotes] = useState("");
  const [savingWaitlist, setSavingWaitlist] = useState(false);
  const [waitlistError, setWaitlistError] = useState("");
  const [initialSnapshot] = useState(() => ({
    serviceId:
      appointment?.serviceId ??
      initialServiceId ??
      (services.length === 1 ? services[0].id : ""),
    personId: appointment?.collaboratorId ?? initialPersonId ?? "",
    date: initialD,
    time: appointment ? appointment.startsAt : initialTime ?? "",
    name: (initialClientName ?? "").trim(),
    phone: initialPhone.digits,
    country: initialPhone.country,
    isFitIn: Boolean(!appointment && initialIsFitIn),
    waitClientName: (initialClientName ?? "").trim(),
    waitClientPhone: initialClientPhone ?? "",
    waitCountry: (locale === "es" ? "+58" : "+55") as PhoneCountryCode,
    waitServiceId: initialServiceId ?? "",
    waitCollaboratorId: "",
    waitTimingMode: "ANY_TIME" as const,
    waitPreferredDate: initialD || today,
    waitPreferredTime: "14:00",
  }));

  // ==========================================
  // LÓGICA DE MULTI-SERVIÇOS E PREÇO TOTAL
  // ==========================================
  const primaryService = useMemo(
    () => services.find((s) => s.id === serviceId),
    [services, serviceId],
  );

  const selectedServices = useMemo(() => {
    const list: Service[] = [];
    if (primaryService) list.push(primaryService);
    for (const id of additionalServiceIds) {
      const extra = services.find((s) => s.id === id);
      if (extra && !list.some((s) => s.id === extra.id)) {
        list.push(extra);
      }
    }
    return list;
  }, [primaryService, additionalServiceIds, services]);

  const totalDurationMinutes = useMemo(
    () => selectedServices.reduce((sum, s) => sum + s.durationMinutes, 0),
    [selectedServices],
  );

  const totalPriceInCents = useMemo(
    () => selectedServices.reduce((sum, s) => sum + s.priceInCents, 0),
    [selectedServices],
  );

  // ==========================================
  // REGRA DO LEMBRETE WHATSAPP (MÍNIMO 6 HORAS)
  // ==========================================
  const isLessThanSixHours = useMemo(() => {
    if (!time) return false;
    const timeMs = new Date(time).getTime();
    if (Number.isNaN(timeMs)) return false;
    const sixHoursLater = Date.now() + 6 * 60 * 60 * 1000;
    return timeMs < sixHoursLater;
  }, [time]);

  // ==========================================
  // CONSULTAS DE DISPONIBILIDADE
  // ==========================================
  const { start, end } = agendaMonth(month);
  const from = start < today ? today : start;
  const to = shiftAgendaDay(end, -1);
  // Inclui a duração total consolidada (serviço principal + adicionais) na chave e na consulta
  // para que o modal só exiba horários que passam exatamente pela validação de criação no backend.
  const effectiveDurationMinutes =
    !appointment && totalDurationMinutes > 0 ? totalDurationMinutes : undefined;
  const availabilityKey = `${serviceId}/${personId}/${from}/${to}/${effectiveDurationMinutes ?? 0}/${refreshAvailability}`;
  const slotKey = `${serviceId}/${personId}/${date}/${effectiveDurationMinutes ?? 0}/${refreshAvailability}`;
  const appointmentId = appointment?.id;

  useEffect(() => {
    if (!serviceId) return;
    const controller = new AbortController();
    void apiRequest<ServiceCollaboratorsResponse>(
      `/services/${encodeURIComponent(serviceId)}/collaborators`,
      { signal: controller.signal },
    )
      .then((data) =>
        setLinks({
          key: serviceId,
          value: data.collaborators.filter((entry) => entry.isActive).map((entry) => entry.collaboratorId),
        }),
      )
      .catch(() => {
        if (!controller.signal.aborted) setLinks({ key: serviceId, failed: true });
      });
    return () => controller.abort();
  }, [serviceId]);

  useEffect(() => {
    if (!serviceId || !personId || from > to) return;
    const controller = new AbortController();
    void apiRequest<{ availableDays: string[] }>("/appointments/availability", {
      query: {
        serviceId,
        collaboratorId: personId,
        from,
        to,
        appointmentId,
        durationMinutes: effectiveDurationMinutes,
      },
      signal: controller.signal,
    })
      .then((data) => {
        if (!controller.signal.aborted)
          setAvailability({ key: availabilityKey, value: data.availableDays });
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setAvailability({ key: availabilityKey, failed: true });
      });
    return () => controller.abort();
  }, [availabilityKey, appointmentId, effectiveDurationMinutes, from, personId, serviceId, to]);

  useEffect(() => {
    if (!serviceId || !personId || !date) return;
    const controller = new AbortController();
    void apiRequest<PublicAvailabilityResponse>("/appointments/availability", {
      query: {
        serviceId,
        collaboratorId: personId,
        date,
        appointmentId,
        durationMinutes: effectiveDurationMinutes,
      },
      signal: controller.signal,
    })
      .then((data) => {
        if (!controller.signal.aborted) setSlots({ key: slotKey, value: data });
      })
      .catch(() => {
        if (!controller.signal.aborted) setSlots({ key: slotKey, failed: true });
      });
    return () => controller.abort();
  }, [appointmentId, date, effectiveDurationMinutes, personId, serviceId, slotKey]);

  const step1PreviewDate = date || (focusDate >= today ? focusDate : today);
  const step1PreviewKey = `${serviceId}/${personId}/${step1PreviewDate}/${effectiveDurationMinutes ?? 0}/${refreshAvailability}`;

  useEffect(() => {
    if (appointment || !serviceId || !personId || !step1PreviewDate) return;
    const controller = new AbortController();
    void apiRequest<PublicAvailabilityResponse>("/appointments/availability", {
      query: {
        serviceId,
        collaboratorId: personId,
        date: step1PreviewDate,
        durationMinutes: effectiveDurationMinutes,
      },
      signal: controller.signal,
    })
      .then((data) => {
        if (!controller.signal.aborted) {
          setStep1PreviewSlots({ key: step1PreviewKey, value: data });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setStep1PreviewSlots({ key: step1PreviewKey, failed: true });
        }
      });
    return () => controller.abort();
  }, [appointment, effectiveDurationMinutes, personId, serviceId, step1PreviewDate, step1PreviewKey]);

  const availableDays =
    availability.key === availabilityKey && availability.value
      ? new Set(availability.value)
      : emptyDays;
  const people = collaborators.filter((person) => person.isActive && (
    links.key === serviceId && links.value
      ? links.value.includes(person.id)
      : person.id === initialPersonId
  ));
  // Em modo Encaixe, libera toda a grade do dia (06:00 às 23:30) e seleção livre de horário exato,
  // ignorando bloqueios de agenda, folgas, expediente padrão e conflitos — mas nunca horários já passados.
  const fitInMinStartMs = fitInNowMs - 2 * 60_000;
  const fitInSlots = useMemo(() => {
    if (!isFitIn || !date || !personId || date < today) return [];
    // Respeita exatamente o intervalo salvo em Configurações → Horários (5, 10, 15, 30 ou 60 min).
    const step = settings.agendaInterval || 30;
    const list: Array<{ startsAt: string; endsAt: string; collaboratorId: string; collaboratorName: string }> = [];
    const collabName = collaborators.find((c) => c.id === personId)?.name ?? "";
    const duration = Math.max(15, totalDurationMinutes || 30);
    for (let minute = 6 * 60; minute <= 23 * 60 + 30; minute += step) {
      const startsAt = localDayMinuteToUtcIso(date, minute, company.timezone);
      if (Date.parse(startsAt) < fitInMinStartMs) continue;
      const endsAt = new Date(Date.parse(startsAt) + duration * 60_000).toISOString();
      list.push({ startsAt, endsAt, collaboratorId: personId, collaboratorName: collabName });
    }
    return list;
  }, [collaborators, company.timezone, date, fitInMinStartMs, isFitIn, personId, settings.agendaInterval, today, totalDurationMinutes]);

  const activeSlots = isFitIn
    ? fitInSlots
    : slots.key === slotKey
      ? slots.value?.slots.filter((slot) => {
          if (!selectedRange) return true;
          const start = Date.parse(slot.startsAt);
          const end = Math.max(Date.parse(slot.endsAt), start + totalDurationMinutes * 60_000);
          return start >= Date.parse(selectedRange.start) && end <= Date.parse(selectedRange.end);
        })
      : undefined;

  const isUsingPreselectedSlot = Boolean(
    preservePreselectedSlot &&
      !appointment &&
      date &&
      time &&
      date === initialDate &&
      time === initialTime &&
      !Number.isNaN(Date.parse(time)),
  );

  const hasValidSelectedTime = isFitIn
    ? Boolean(date && date >= today && time && !Number.isNaN(Date.parse(time)) && Date.parse(time) >= fitInMinStartMs)
    : isUsingPreselectedSlot || Boolean(activeSlots?.some((slot) => Date.parse(slot.startsAt) === Date.parse(time)));

  const matchingClients = useMemo(() => {
    if (!name.trim()) return [];
    const q = name.trim().toLowerCase();
    return clients.filter(
      (c) =>
        (c.name ?? "").toLowerCase().includes(q) ||
        (c.phone ?? "").replace(/\D/g, "").includes(q),
    );
  }, [clients, name]);

  const clientPhone = appointment?.clientPhone || (isValidInternationalPhone(country, phone) ? formatPhoneToE164(country, phone) : "");
  const phoneKey = clientPhoneKey(clientPhone);
  const matchedClients = useMemo(() => clients.filter((client) => client.id === selectedClientId || Boolean(phoneKey && (
    clientPhoneKey(client.phone) === phoneKey || client.appointments.some((visit) => clientPhoneKey(visit.clientPhone) === phoneKey)
  ))), [clients, phoneKey, selectedClientId]);
  const isClientBlocked = matchedClients.some((client) => client.isBlocked) || getClientBookingStatus(company.id, clientPhone).isBlocked;
  const pendingDebt = matchedClients.reduce((sum, client) => sum + client.pendingDebtCents, 0);

  // Regra única de sinal anti-no-show: assinante ativo do Clube VIP é sempre isento de sinal,
  // inclusive ao escolher serviços extras fora do plano.
  const matchedClientIds = useMemo(() => {
    const ids = new Set<string>();
    if (selectedClientId) ids.add(selectedClientId);
    for (const c of matchedClients) ids.add(c.id);
    return ids;
  }, [matchedClients, selectedClientId]);

  const activeClientSubscription = useMemo(() => {
    if (matchedClientIds.size === 0) return null;
    return (
      clubSubscriptions.find(
        (sub) =>
          matchedClientIds.has(sub.clientId) &&
          (sub.status === "ACTIVE" || sub.status === "PAST_DUE"),
      ) ?? null
    );
  }, [clubSubscriptions, matchedClientIds]);

  useEffect(() => {
    if (appointment || !activeClientSubscription || clubPlans.length > 0) return;
    const controller = new AbortController();
    void apiRequest<{ plans?: Array<{ id: string; allowedDaysOfWeek?: number[] | null; includedServiceIds?: string[] }> }>(
      "/club/plans",
      { signal: controller.signal },
    )
      .then((res) => {
        if (!controller.signal.aborted && Array.isArray(res.plans)) {
          setClubPlans(res.plans);
        }
      })
      .catch(() => {
        // Fallback silencioso: nunca bloqueia o fluxo de agendamento se /club/plans não responder.
      });
    return () => controller.abort();
  }, [activeClientSubscription, appointment, clubPlans.length]);

  // Verifica se o dia/serviço escolhido está fora da cobertura do plano VIP apenas para aviso informativo
  // (nunca bloqueia o botão Salvar; cobrança segue avulsa mantendo isenção de sinal).
  const vipOutOfCoverageNotice = useMemo(() => {
    if (!activeClientSubscription || !date) return null;
    const plan = clubPlans.find((item) => item.id === activeClientSubscription.planId);
    if (!plan) return null;
    const [y, m, d] = date.split("-").map(Number);
    const dayOfWeek = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    const outOfDay = Array.isArray(plan.allowedDaysOfWeek) && plan.allowedDaysOfWeek.length > 0 && !plan.allowedDaysOfWeek.includes(dayOfWeek);
    const outOfService =
      Boolean(serviceId) &&
      Array.isArray(plan.includedServiceIds) &&
      plan.includedServiceIds.length > 0 &&
      !plan.includedServiceIds.includes(serviceId);
    if (!outOfDay && !outOfService) return null;
    return "Benefício VIP não cobre este dia/serviço — será cobrado o valor avulso no atendimento, sem exigência de sinal.";
  }, [activeClientSubscription, clubPlans, date, serviceId]);

  const existingFutureAppointment = useMemo(() => {
    if (appointment) return null;
    const now = Date.now();
    return matchedClients.flatMap((client) => client.futureAppointments ?? [])
      .filter(
        (visit) =>
          visit.status === "PENDING" ||
          visit.status === "PENDING_PAYMENT" ||
          visit.status === "CONFIRMED",
      )
      .filter((visit) => Date.parse(visit.startsAt) > now)
      .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))[0] ?? null;
  }, [appointment, matchedClients]);

  const depositEnabled = Boolean(
    settings.onlinePayment?.enabled && (settings.onlinePayment?.depositPercentage ?? 0) > 0,
  );
  const depositPercentage = settings.onlinePayment?.depositPercentage ?? 0;

  const canSaveAppointment =
    hasValidSelectedTime &&
    !isClientBlocked &&
    !clientsLoading &&
    (Boolean(appointment) || (name.trim().length >= 2 && isValidInternationalPhone(country, phone)));
  const isChecking =
    !isFitIn && !!serviceId && !!personId && from <= to && availability.key !== availabilityKey;
  const availabilityFailed = !isFitIn && availability.key === availabilityKey && availability.failed;
  const slotsFailed = !isFitIn && slots.key === slotKey && slots.failed;

  const selectDate = (day: string) => {
    setPreservePreselectedSlot(false);
    setDate(day);
    setTime("");
    setFitInCustomTime("");
  };

  // Cadastro rápido de novo cliente exigindo telefone válido (mínimo 8 dígitos)
  const handleQuickCreateClient = () => {
    const cleanDigits = stripNonDigits(phone);
    if (cleanDigits.length < 8) {
      setPhoneValidationError("Informe o WhatsApp/telefone obrigatório para cadastrar o cliente");
      phoneInputRef.current?.focus();
      return;
    }
    setPhoneValidationError("");
    try {
      createClient({ name: name.trim(), phone: formatPhoneToE164(country, phone) });
      toast.success(`Cliente "${name.trim()}" cadastrado com sucesso!`);
      setIsClientDropdownOpen(false);
    } catch {
      toast.error(t.errors.unexpectedDescription);
    }
  };

  // ==========================================
  // SUBMISSÃO: ABA 1 (NOVO AGENDAMENTO)
  // ==========================================
  async function submitAppointment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!appointment && appointmentStep < 3) {
      if (appointmentStep === 1 && (!serviceId || !personId)) {
        setAppointmentError("Escolha ao menos um serviço e um profissional para continuar.");
        return;
      }
      if (appointmentStep === 2 && !hasValidSelectedTime) {
        setAppointmentError("Escolha uma data e um horário disponível para continuar.");
        return;
      }
      setAppointmentError("");
      setAppointmentStep((current) =>
        current === 1 ? (isUsingPreselectedSlot ? 3 : 2) : 3,
      );
      return;
    }
    if (!canSaveAppointment || savingAppointment || getClientBookingStatus(company.id, clientPhone).isBlocked) return;
    if (!appointment) {
      const cleanDigits = stripNonDigits(phone);
      if (cleanDigits.length < 8) {
        setPhoneValidationError("Informe o WhatsApp/telefone obrigatório para cadastrar o cliente");
        phoneInputRef.current?.focus();
        return;
      }
      if (!isValidInternationalPhone(country, phone)) {
        setPhoneValidationError(t.errors.invalidPhone);
        setAppointmentError(t.errors.invalidPhone);
        phoneInputRef.current?.focus();
        return;
      }
    }
    setPhoneValidationError("");
    setSavingAppointment(true);
    setAppointmentError("");

    // Constrói as notas incluindo serviços adicionais e recorrência se selecionados
    const extraServicesNote =
      additionalServiceIds.length > 0
        ? `\n[Serviços Adicionais]: ${selectedServices
            .slice(1)
            .map((s) => s.name)
            .join(", ")}`
        : "";
    const recurrenceNote = isRecurring ? `\n[Recorrência]: ${recurrenceInterval}` : "";
    const combinedNotes = `${notes.trim()}${extraServicesNote}${recurrenceNote}`.trim();

    if (isStartedAppointment && overrideReason.trim().length < 5) {
      setAppointmentError(
        "Este atendimento já iniciou. Informe o motivo obrigatório do ajuste (mínimo 5 caracteres).",
      );
      return;
    }

    const payload: CreateAppointmentPayload | RescheduleAppointmentPayload = appointment
      ? {
          startsAt: time,
          collaboratorId: personId,
          ...(isStartedAppointment ? { overrideReason: overrideReason.trim() } : {}),
        }
      : {
          serviceId,
          ...(additionalServiceIds.length > 0 ? { additionalServiceIds } : {}),
          collaboratorId: personId,
          startsAt: time,
          clientName: name.trim(),
          clientPhone: formatPhoneToE164(country, phone),
          notes: combinedNotes || undefined,
          // Regra de negócio: nenhum agendamento nasce como CONFIRMED; confirmação depende do cliente.
          initialStatus: "PENDING",
          ...(isFitIn ? { isFitIn: true } : {}),
        };

    try {
      const saved = await apiRequest<
        Appointment & {
          replacedAppointment?: { id: string } | null;
          coverageStatus?: "COVERED" | "OUT_OF_PLAN_COVERAGE";
          coverageNotice?: string | null;
        }
      >(
        appointment ? `/appointments/${appointment.id}/reschedule` : "/appointments",
        {
          method: appointment ? "PATCH" : "POST",
          body: payload,
        },
      );
      if (!appointment && selectedLoyaltyRewardId) {
        try {
          await loyaltyApi.reserveReward(selectedLoyaltyRewardId, saved.id);
        } catch {
          // Mantém o agendamento criado mesmo se a reserva do prêmio falhar.
        }
      }
      toast.success(
        appointment
          ? "Agendamento reprogramado com sucesso!"
          : isFitIn
            ? "Encaixe confirmado com sucesso!"
            : saved.replacedAppointment
              ? "Agendamento confirmado! O horário anterior do cliente foi cancelado automaticamente."
              : saved.coverageStatus === "OUT_OF_PLAN_COVERAGE"
                ? saved.coverageNotice || "Agendamento confirmado no valor avulso (sem exigência de sinal VIP)."
                : "Agendamento confirmado com sucesso!",
      );
      onSaved(saved);
    } catch (failure) {
      if (failure instanceof ApiError) {
        // Preserva mensagens específicas de regras de negócio (ex.: anti-duplicidade, plano, expediente)
        // em vez de mascarar qualquer 409 como "Não há horários livres".
        if (failure.status === 422 || failure.status === 403) {
          setAppointmentError(failure.message);
        } else if (/^Appointment must start on a \d+-minute boundary\.$/.test(failure.message)) {
          setAppointmentError(copy.slotBoundary);
        } else if (failure.status === 409) {
          const isGenericSlotConflict =
            failure.message === "The selected time slot is no longer available for this collaborator.";
          setAppointmentError(
            isGenericSlotConflict
              ? t.common.slotNoLongerAvailable
              : failure.message || t.common.slotNoLongerAvailable,
          );
        } else if (failure.status === 400) {
          if (failure.message === "Appointment start time must be in the future.") {
            setAppointmentError("O horário selecionado já passou. Escolha um horário futuro.");
          } else if (
            failure.message ===
            "Requested time falls outside the collaborator's active working hours."
          ) {
            setAppointmentError(
              "O horário escolhido excede o expediente do profissional ou da empresa para a duração total dos serviços.",
            );
          } else if (
            failure.message === "Requested time overlaps with the collaborator's scheduled break."
          ) {
            setAppointmentError("O horário escolhido coincide com o intervalo de descanso do profissional.");
          } else if (
            failure.message === "Requested time overlaps with an active schedule block."
          ) {
            setAppointmentError("O horário escolhido coincide com um bloqueio ativo na agenda.");
          } else {
            setAppointmentError(failure.message || t.errors.networkDescription);
          }
        } else {
          setAppointmentError(failure.message || t.errors.networkDescription);
        }
      } else {
        setAppointmentError(t.errors.networkDescription);
      }
      setPreservePreselectedSlot(false);
      setTime("");
      setRefreshAvailability((value) => value + 1);
      if (!appointment && appointmentStep === 3) {
        setAppointmentStep(2);
      }
    } finally {
      setSavingAppointment(false);
    }
  }

  // ==========================================
  // SUBMISSÃO: ABA 3 (FILA DE ESPERA)
  // ==========================================
  async function submitWaitlist(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingWaitlist) return;

    if (!waitClientName.trim()) {
      setWaitlistError("Informe o nome do cliente.");
      return;
    }
    if (!isValidInternationalPhone(waitCountry, waitClientPhone)) {
      setWaitlistError(t.errors.invalidPhone);
      return;
    }
    if (!waitServiceId) {
      setWaitlistError("Selecione um serviço desejado.");
      return;
    }

    setSavingWaitlist(true);
    setWaitlistError("");

    try {
      const chosenService = services.find((s) => s.id === waitServiceId);
      const chosenCollab = collaborators.find((c) => c.id === waitCollaboratorId);

      waitlist.addEntry({
        clientName: waitClientName.trim(),
        clientPhone: formatPhoneToE164(waitCountry, waitClientPhone),
        serviceId: waitServiceId,
        serviceName: chosenService?.name ?? "Serviço",
        collaboratorId: waitCollaboratorId || null,
        collaboratorName: chosenCollab?.name ?? "Qualquer profissional",
        preferredTiming: waitTimingMode,
        preferredDate: waitTimingMode === "SPECIFIC" ? waitPreferredDate : undefined,
        preferredTime: waitTimingMode === "SPECIFIC" ? waitPreferredTime : undefined,
        notes: waitNotes.trim() || undefined,
      });

      toast.success("Cliente adicionado à fila de espera!");
      onClose();
    } catch {
      setWaitlistError("Falha ao registrar cliente na fila.");
    } finally {
      setSavingWaitlist(false);
    }
  }

  const dialogTitle = appointment
    ? t.owner.reschedule
    : activeTab === "appointment"
      ? isFitIn
        ? locale === "es"
          ? "Nuevo Encaje"
          : "Novo Encaixe"
        : "Novo Agendamento"
      : activeTab === "block"
        ? t.owner.newBlock
        : "Fila de Espera";
  const canContinue = appointmentStep === 1
    ? Boolean(serviceId && personId)
    : appointmentStep === 2
      ? Boolean(date && hasValidSelectedTime)
      : canSaveAppointment;
  const isAppointmentDirty =
    serviceId !== initialSnapshot.serviceId ||
    additionalServiceIds.length > 0 ||
    personId !== initialSnapshot.personId ||
    date !== initialSnapshot.date ||
    time !== initialSnapshot.time ||
    fitInCustomTime.trim().length > 0 ||
    name.trim() !== initialSnapshot.name ||
    phone !== initialSnapshot.phone ||
    country !== initialSnapshot.country ||
    notes.trim().length > 0 ||
    isFitIn !== initialSnapshot.isFitIn ||
    isRecurring ||
    !sendWhatsAppReminder ||
    Boolean(selectedLoyaltyRewardId);
  const isWaitlistDirty =
    waitServiceId !== initialSnapshot.waitServiceId ||
    waitClientName.trim() !== initialSnapshot.waitClientName ||
    waitClientPhone !== initialSnapshot.waitClientPhone ||
    waitCountry !== initialSnapshot.waitCountry ||
    waitCollaboratorId !== initialSnapshot.waitCollaboratorId ||
    waitTimingMode !== initialSnapshot.waitTimingMode ||
    waitPreferredDate !== initialSnapshot.waitPreferredDate ||
    waitPreferredTime !== initialSnapshot.waitPreferredTime ||
    waitNotes.trim().length > 0;
  const hasUnsavedChanges =
    !appointment && (isAppointmentDirty || isBlockDirty || isWaitlistDirty);

  const requestClose = () => {
    if (hasUnsavedChanges) {
      setConfirmDiscardOpen(true);
      return;
    }
    onClose();
  };

  return (
    <>
    <AgendaDialog
      title={dialogTitle}
      closeDisabled={savingAppointment || savingBlock || savingWaitlist}
      wide
      fixedBody={!appointment && activeTab === "appointment"}
      footer={activeTab === "appointment" ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            {!appointment && (selectedServices.length > 0 || personId || date || time) && (
              <p className="truncate text-xs text-ink-secondary" title={`${selectedServices.length} ${selectedServices.length === 1 ? "serviço" : "serviços"} · ${totalDurationMinutes} min · ${collaborators.find((person) => person.id === personId)?.name ?? ""} · ${date ? `${date.slice(8, 10)}/${date.slice(5, 7)}` : ""} ${time ? formatTimeInTimezone(time, company.timezone, locale) : ""} · ${formatPriceFromCents(totalPriceInCents, locale, company.currency)}`}>
                {selectedServices.length ? `${selectedServices.length} ${selectedServices.length === 1 ? "serviço" : "serviços"} · ${totalDurationMinutes} min · ` : ""}{personId ? `${collaborators.find((person) => person.id === personId)?.name ?? ""}` : ""}{date ? ` · ${date.slice(8, 10)}/${date.slice(5, 7)}` : ""}{time ? ` ${formatTimeInTimezone(time, company.timezone, locale)}` : ""}{selectedServices.length ? ` · ${formatPriceFromCents(totalPriceInCents, locale, company.currency)}` : ""}
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center justify-end gap-2">
            {!appointment && appointmentStep > 1 && <button type="button" onClick={() => { setAppointmentError(""); setAppointmentStep((current) => current === 3 ? (isUsingPreselectedSlot ? 1 : 2) : 1); }} className="min-h-10 cursor-pointer rounded-xl px-4 text-sm font-medium text-ink-secondary hover:bg-subtle focus-visible:outline-2 focus-visible:outline-accent">Voltar</button>}
            {!appointment && appointmentStep < 3 ? (
              <button type="submit" form="agenda-appointment-form" disabled={!canContinue || savingAppointment} className="min-h-10 cursor-pointer rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-55">Continuar</button>
            ) : (
              <button type="submit" form="agenda-appointment-form" disabled={savingAppointment || !canSaveAppointment} className="flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-55">
                {savingAppointment && <LoaderCircle size={16} className="animate-spin" />}{t.common.save}
              </button>
            )}
          </div>
        </div>
      ) : undefined}
      onClose={requestClose}
    >
      {/* Abas superiores 3 em 1 (apenas quando não é reprogramação direta) */}
      {!appointment && (
        <div className="mb-3 flex min-h-9 rounded-xl border border-border-subtle bg-canvas/60 p-1 text-xs">
          <button
            type="button"
            disabled={savingBlock || savingAppointment || savingWaitlist}
            onClick={() => setActiveTab("appointment")}
            className={`flex-1 cursor-pointer rounded-lg px-1 py-1 font-semibold transition-colors flex items-center justify-center gap-1.5 disabled:cursor-not-allowed ${
              activeTab === "appointment"
                ? "bg-accent text-accent-ink shadow-xs"
                : "text-ink-secondary hover:text-ink"
            }`}
          >
            <CalendarDays aria-hidden="true" className="hidden size-3.5 sm:block" />
            <span className="truncate">Novo Agendamento</span>
          </button>

          <button
            type="button"
            disabled={savingBlock || savingAppointment || savingWaitlist}
            onClick={() => setActiveTab("block")}
            className={`flex-1 cursor-pointer rounded-lg px-1 py-1 font-semibold transition-colors flex items-center justify-center gap-1.5 disabled:cursor-not-allowed ${
              activeTab === "block"
                ? "bg-accent text-accent-ink shadow-xs"
                : "text-ink-secondary hover:text-ink"
            }`}
          >
            <Ban aria-hidden="true" className="hidden size-3.5 sm:block" />
            <span className="truncate">Bloquear Agenda</span>
          </button>

          <button
            type="button"
            disabled={savingBlock || savingAppointment || savingWaitlist}
            onClick={() => setActiveTab("waitlist")}
            className={`flex-1 cursor-pointer rounded-lg px-1 py-1 font-semibold transition-colors flex items-center justify-center gap-1.5 disabled:cursor-not-allowed ${
              activeTab === "waitlist"
                ? "bg-accent text-accent-ink shadow-xs"
                : "text-ink-secondary hover:text-ink"
            }`}
          >
            <Users aria-hidden="true" className="hidden size-3.5 sm:block" />
            <span className="truncate">Fila de Espera</span>
            {waitlist.count > 0 && (
              <span className="rounded-full bg-surface px-1.5 py-0.5 text-xs font-bold text-accent">
                {waitlist.count}
              </span>
            )}
          </button>
        </div>
      )}

      {/* ========================================================= */}
      {/* ABA 1: NOVO AGENDAMENTO */}
      {/* ========================================================= */}
      {activeTab === "appointment" && (
        <form id="agenda-appointment-form" noValidate onSubmit={submitAppointment} className="flex min-h-[400px] flex-col gap-3" onKeyDown={(event) => {
          if (event.key === "Enter" && event.target instanceof HTMLElement && event.target.tagName !== "TEXTAREA" && !(event.target instanceof HTMLButtonElement)) {
            event.preventDefault();
            if (appointmentStep === 1 && serviceId && personId) setAppointmentStep(isUsingPreselectedSlot ? 3 : 2);
            else if (appointmentStep === 2 && date && hasValidSelectedTime) setAppointmentStep(3);
            else if (appointmentStep === 3) (event.currentTarget as HTMLFormElement).requestSubmit();
          }
        }}>
          {!appointment && <nav aria-label="Etapas do agendamento" className="flex shrink-0 items-center justify-center gap-2 text-xs">
            {["Serviço", "Data e horário", "Cliente"].map((label, index) => {
              const step = (index + 1) as 1 | 2 | 3;
                const completed = step === 1 ? Boolean(serviceId && personId) : step === 2 ? Boolean(date && hasValidSelectedTime) : false;
              return <div key={label} className="flex items-center gap-2">
                {index > 0 && <span aria-hidden="true" className="h-px w-5 bg-border-subtle sm:w-10" />}
                <button type="button" disabled={!completed && appointmentStep !== step} aria-current={appointmentStep === step ? "step" : undefined} onClick={() => setAppointmentStep(step)} className={`flex items-center gap-1.5 rounded-lg px-2 py-1.5 font-medium focus-visible:outline-2 focus-visible:outline-accent ${appointmentStep === step ? "bg-accent-soft text-accent" : completed ? "cursor-pointer text-ink" : "text-ink-muted"}`}>
                  <span className={`grid size-5 place-items-center rounded-full border text-[11px] ${appointmentStep === step ? "border-accent bg-accent text-accent-ink" : completed ? "border-accent bg-accent text-accent-ink" : "border-border-strong"}`}>{completed ? "✓" : step}</span><span>{label}</span>
                </button>
              </div>;
            })}
          </nav>}
          {!appointment && (
            <div
              className={`flex shrink-0 items-center justify-between gap-3 rounded-xl border px-3 py-2 text-xs transition-colors ${
                isFitIn
                  ? "border-amber-800/50 bg-amber-900/12 text-amber-950 dark:border-amber-500/45 dark:bg-amber-950/55 dark:text-amber-200"
                  : "border-border-subtle bg-subtle/40 text-ink-secondary"
              }`}
            >
              <div className="min-w-0">
                <p className="font-semibold text-ink">
                  {locale === "es"
                    ? "Encaje (ignorar bloqueos y conflictos)"
                    : "Encaixe (ignorar bloqueios e conflitos)"}
                </p>
                <p className="text-[11px] opacity-85">
                  {locale === "es"
                    ? "Libera cualquier fecha, horario y profesional incluso en días bloqueados u ocupados."
                    : "Libera qualquer data, horário e profissional, mesmo em bloqueios, folgas ou horários ocupados."}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={isFitIn}
                disabled={savingAppointment}
                onClick={() => {
                  const next = !isFitIn;
                  setIsFitIn(next);
                  setAppointmentError("");
                  if (next) {
                    setFitInNowMs(Date.now());
                    if (!date || date < today) {
                      setDate(focusDate >= today ? focusDate : today);
                      setTime("");
                      setFitInCustomTime("");
                    }
                  } else {
                    setPreservePreselectedSlot(false);
                    setTime("");
                    setFitInCustomTime("");
                  }
                }}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700 disabled:cursor-not-allowed disabled:opacity-50 ${
                  isFitIn
                    ? "border-amber-800 bg-amber-700"
                    : "border-border-strong bg-subtle"
                }`}
              >
                <span className="sr-only">
                  {locale === "es"
                    ? "Encaje (ignorar bloqueos y conflictos)"
                    : "Encaixe (ignorar bloqueios e conflitos)"}
                </span>
                <span
                  aria-hidden="true"
                  className={`inline-block size-4 rounded-full bg-white shadow-xs transition-transform ${
                    isFitIn ? "translate-x-5" : "translate-x-1"
                  }`}
                />
              </button>
            </div>
          )}
          {appointmentStep === 3 && existingFutureAppointment && <div role="status" className="rounded-xl border border-border-subtle bg-subtle px-3 py-2 text-xs text-ink-secondary">
            ⚠️ Este cliente já possui um agendamento ativo em {formatDateTimeInTimezone(existingFutureAppointment.startsAt, company.timezone, locale)} com {collaborators.find((person) => person.id === existingFutureAppointment.collaboratorId)?.name ?? "um profissional"}. Ao salvar, o agendamento anterior será cancelado automaticamente.
          </div>}
          <div hidden={!appointment && appointmentStep !== 1} className="space-y-3">
            {appointment ? (
              <div>
                <p className="text-xs font-semibold text-ink-secondary">
                  {t.booking.stepService}
                </p>
                <p className="mt-2 text-sm font-semibold">{appointment.serviceNameSnapshot}</p>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="relative space-y-1.5">
                  <label htmlFor="agenda-service-search" className="block text-xs font-semibold text-ink-secondary">Serviço</label>
                  <div className="flex min-h-10 items-center gap-2 rounded-xl border border-border-subtle bg-surface px-3 focus-within:border-accent">
                    <Search aria-hidden="true" size={15} className="shrink-0 text-ink-muted" />
                    <input id="agenda-service-search" role="combobox" aria-expanded={servicePickerOpen} aria-controls="agenda-service-options" aria-autocomplete="list" autoComplete="off" value={servicePickerOpen ? serviceQuery : services.find((service) => service.id === serviceId)?.name ?? serviceQuery} onFocus={() => { setServiceQuery(""); setServicePickerOpen(true); }} onChange={(event) => { setServiceQuery(event.target.value); setServicePickerOpen(true); }} onKeyDown={(event) => { if (event.key === "Escape") setServicePickerOpen(false); if (event.key === "Enter" && servicePickerOpen) { event.preventDefault(); event.stopPropagation(); const first = services.filter((service) => service.active && service.name.toLocaleLowerCase(locale).includes(serviceQuery.toLocaleLowerCase(locale)))[0]; if (first) { if (time && !isUsingPreselectedSlot) { toast.info("O horário será recalculado para o serviço escolhido."); setTime(""); } setServiceId(first.id); setServicePickerOpen(false); if (isUsingPreselectedSlot && personId) setAppointmentStep(3); } } }} disabled={savingAppointment} placeholder={serviceId ? "Buscar outro serviço…" : "Buscar serviço…"} className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-muted" />
                    <ChevronDown aria-hidden="true" size={15} className="text-ink-muted" />
                  </div>
                  {servicePickerOpen && <ul id="agenda-service-options" role="listbox" className="absolute inset-x-0 top-full z-30 mt-1 max-h-40 overflow-y-auto rounded-xl border border-border-subtle bg-surface p-1 shadow-xl">
                  {services.filter((service) => service.active && service.name.toLocaleLowerCase(locale).includes(serviceQuery.toLocaleLowerCase(locale))).map((service) => <li key={service.id} role="option" aria-selected={service.id === serviceId}><button type="button" onClick={() => { if (time && !isUsingPreselectedSlot) { toast.info("O horário será recalculado para o serviço escolhido."); setTime(""); } setServiceId(service.id); setServicePickerOpen(false); setServiceQuery(""); if (!initialPersonId) setPersonId(""); if (isUsingPreselectedSlot && (personId || initialPersonId)) setAppointmentStep(3); }} className="flex min-h-9 w-full items-center justify-between rounded-lg px-2 text-left text-xs hover:bg-subtle focus-visible:outline-2 focus-visible:outline-accent"><span>{service.name}</span><span className="text-ink-secondary">{formatPriceFromCents(service.priceInCents, locale, company.currency)}</span></button></li>)}
                    {!services.some((service) => service.active && service.name.toLocaleLowerCase(locale).includes(serviceQuery.toLocaleLowerCase(locale))) && <li className="px-2 py-2 text-xs text-ink-secondary">Nenhum serviço encontrado.</li>}
                  </ul>}
                </div>

                {/* Opção de Múltiplos Serviços Adicionais */}
                {serviceId && <div className="space-y-2">
                  <button type="button" aria-expanded={additionalPickerOpen} onClick={() => setAdditionalPickerOpen((open) => !open)} className="min-h-8 rounded-lg px-2 text-xs font-medium text-ink-secondary hover:bg-subtle focus-visible:outline-2 focus-visible:outline-accent"><Plus size={14} className="mr-1 inline" />Adicionar outro serviço</button>
                  {additionalPickerOpen && <div className="max-h-28 overflow-y-auto rounded-xl border border-border-subtle bg-surface p-1">{services.filter((service) => service.active && service.id !== serviceId).map((extra) => <label key={extra.id} className="flex min-h-8 cursor-pointer items-center gap-2 rounded-lg px-2 text-xs hover:bg-subtle"><input type="checkbox" checked={additionalServiceIds.includes(extra.id)} onChange={(event) => { if (time) toast.info("O horário será recalculado para a duração total dos serviços."); setTime(""); setAdditionalServiceIds((prev) => event.target.checked ? [...prev, extra.id] : prev.filter((id) => id !== extra.id)); }} className="size-4 accent-accent" /><span className="min-w-0 flex-1 truncate">{extra.name}</span><span className="text-ink-secondary">{formatPriceFromCents(extra.priceInCents, locale, company.currency)}</span></label>)}</div>}
                  {selectedServices.length > 1 && <div className="flex flex-wrap gap-1.5">{selectedServices.slice(1).map((service) => <span key={service.id} className="inline-flex items-center gap-1 rounded-full border border-border-subtle bg-subtle px-2 py-1 text-xs text-ink">{service.name} · {formatPriceFromCents(service.priceInCents, locale, company.currency)} · {service.durationMinutes} min<button type="button" aria-label={`Remover ${service.name}`} onClick={() => setAdditionalServiceIds((prev) => prev.filter((id) => id !== service.id))} className="rounded-full p-0.5 text-ink-secondary hover:text-ink"><X size={12} /></button></span>)}</div>}
                </div>}
              </div>
            )}

            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-ink-secondary">{copy.professional}</p>
              <div role="radiogroup" aria-label={copy.professional} className="flex min-h-10 items-center gap-2 overflow-x-auto pb-1">{people.map((person) => <button key={person.id} type="button" role="radio" aria-checked={personId === person.id} onClick={() => { if (time) toast.info("O horário será recalculado para o profissional escolhido."); setTime(""); setPersonId(person.id); }} disabled={savingAppointment || !serviceId || links.key !== serviceId} className={`flex shrink-0 items-center gap-2 rounded-full border px-2.5 py-1.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-50 ${personId === person.id ? "border-accent bg-accent-soft text-accent" : "border-border-subtle bg-surface text-ink-secondary hover:bg-subtle"}`}><ProfessionalAvatar person={person} className="size-6" />{person.name}</button>)}</div>
              {!appointment && serviceId && personId && (
                <div role="status" aria-live="polite" className="pt-0.5">
                  {isFitIn ? (
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-800/45 bg-amber-900/12 px-2.5 py-1 text-xs font-medium text-amber-950 dark:border-amber-500/45 dark:bg-amber-950/55 dark:text-amber-200">
                      ⚡ Modo Encaixe ativo — qualquer data e horário liberados
                    </span>
                  ) : step1PreviewSlots.key !== step1PreviewKey ? (
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-border-subtle bg-subtle/60 px-2.5 py-1 text-xs text-ink-muted">
                      <LoaderCircle size={12} className="animate-spin" aria-hidden="true" />
                      Verificando horários livres para {step1PreviewDate === today ? "hoje" : `${step1PreviewDate.slice(8, 10)}/${step1PreviewDate.slice(5, 7)}`}…
                    </span>
                  ) : step1PreviewSlots.failed ? null : (step1PreviewSlots.value?.slots.length ?? 0) > 0 ? (
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                      ✅ {step1PreviewSlots.value!.slots.length}{" "}
                      {step1PreviewSlots.value!.slots.length === 1 ? "horário livre" : "horários livres"}{" "}
                      {step1PreviewDate === today
                        ? "hoje"
                        : `em ${step1PreviewDate.slice(8, 10)}/${step1PreviewDate.slice(5, 7)}`}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-800 dark:text-amber-300">
                      ⚠️ Sem horários livres nesta data — escolha outro profissional ou data
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {links.key === serviceId && links.failed && appointmentStep === 1 && (
            <p role="alert" className="md:col-span-2 text-xs text-[var(--status-danger-ink)]">
              {t.errors.networkDescription}
            </p>
          )}

          {/* Grid do Mês e Horários Disponíveis */}
          <div hidden={!appointment && appointmentStep !== 2} className="grid min-h-0 flex-1 grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
          {selectedRange && <p className="md:col-span-2 rounded-lg bg-subtle px-3 py-1.5 text-xs text-ink-secondary">Intervalo selecionado · {formatTimeInTimezone(selectedRange.start, company.timezone, locale)}–{formatTimeInTimezone(selectedRange.end, company.timezone, locale)}</p>}
          <div className="min-w-0 rounded-xl border border-border-subtle bg-surface p-2.5">
            <div className="mx-auto w-full max-w-72">
              <AgendaMonthGrid
                month={month}
                selected={date}
                today={today}
                company={company}
                booking
                allowClosedOrBlocked={isFitIn}
                compact
                available={isFitIn ? undefined : availableDays}
                onMonth={(value) => {
                  setMonth(value);
                  selectDate("");
                }}
                onSelect={selectDate}
              />
            </div>
          </div>
            <div className="min-w-0 space-y-2 rounded-xl border border-border-subtle bg-surface p-3">
              <p className="text-xs font-semibold text-ink-secondary">
                {isFitIn
                  ? locale === "es"
                    ? "Horarios libres (Modo Encaje)"
                    : "Horários liberados (Modo Encaixe)"
                  : t.common.availableSlotsLabel}
                {date ? ` · ${date.slice(8, 10)}/${date.slice(5, 7)}` : ""}
              </p>
              {isFitIn && date && serviceId && personId && (
                <div className="flex items-center gap-2 rounded-lg border border-amber-800/35 bg-amber-900/10 px-2.5 py-1.5 text-xs dark:border-amber-500/35 dark:bg-amber-950/40">
                  <label htmlFor="agenda-fit-in-custom-time" className="shrink-0 font-semibold text-ink">
                    {locale === "es" ? "Hora exacta:" : "Horário exato:"}
                  </label>
                  <input
                    id="agenda-fit-in-custom-time"
                    type="time"
                    value={fitInCustomTime}
                    onChange={(event) => {
                      const val = event.target.value;
                      setFitInCustomTime(val);
                      if (/^\d{2}:\d{2}$/.test(val)) {
                        const [hh, mm] = val.split(":").map(Number);
                        const candidateIso = localDayMinuteToUtcIso(date, hh * 60 + mm, company.timezone);
                        if (Date.parse(candidateIso) < Date.now() - 2 * 60_000) {
                          setAppointmentError("Não é possível agendar um encaixe em um horário que já passou.");
                          setTime("");
                          return;
                        }
                        setAppointmentError("");
                        setPreservePreselectedSlot(false);
                        setTime(candidateIso);
                      }
                    }}
                    className="min-h-8 rounded-md border border-border-subtle bg-surface px-2 text-xs font-semibold text-ink tabular-nums outline-none focus-visible:border-amber-700"
                  />
                </div>
              )}
              {!serviceId || !personId ? (
                <p className="text-xs text-ink-secondary">
                  Escolha serviço e data
                </p>
              ) : isChecking || (!isFitIn && date && slots.key !== slotKey) ? (
                <p role="status" className="text-xs text-ink-secondary">
                  {t.common.loading}
                </p>
              ) : availabilityFailed || slotsFailed ? (
                <button
                  type="button"
                  onClick={() => setRefreshAvailability((value) => value + 1)}
                  className="cursor-pointer text-xs text-accent underline"
                >
                  {t.common.retry}
                </button>
              ) : !date ? (
                <p className="text-xs text-ink-secondary">Escolha uma data</p>
              ) : activeSlots?.length ? (
                <div className="max-h-64 space-y-2 overflow-y-auto">{(locale === "es" ? ["Mañana", "Tarde", "Noche"] as const : ["Manhã", "Tarde", "Noite"] as const).map((period, periodIndex) => {
                  const periodSlots = activeSlots.filter((slot) => {
                    const hour = Number(formatTimeInTimezone(slot.startsAt, company.timezone, locale).slice(0, 2));
                    return periodIndex === 0 ? hour < 12 : periodIndex === 1 ? hour >= 12 && hour < 18 : hour >= 18;
                  });
                  return periodSlots.length > 0 && <section key={period}><h3 className="mb-1 text-xs font-semibold text-ink-secondary">{period}</h3><div className="grid grid-cols-4 gap-1.5">{periodSlots.map((slot) => (
                    <button
                      key={slot.startsAt}
                      type="button"
                      aria-pressed={Date.parse(time) === Date.parse(slot.startsAt)}
                      onClick={() => {
                        setPreservePreselectedSlot(false);
                        setAppointmentError("");
                        setTime(slot.startsAt);
                      }}
                      disabled={savingAppointment}
                      className={`min-w-14 cursor-pointer rounded-lg border px-2 py-1.5 text-xs font-semibold tabular-nums hover:border-accent disabled:cursor-not-allowed ${
                        Date.parse(time) === Date.parse(slot.startsAt)
                          ? "border-accent bg-accent text-accent-ink"
                          : "border-border-subtle bg-surface text-ink"
                      }`}
                    >
                      {formatTimeInTimezone(slot.startsAt, company.timezone, locale)}
                    </button>
                  ))}</div></section>;
                })}</div>
              ) : (
                <div className="space-y-2"><p className="text-xs text-ink-secondary">{copy.noSlots}</p><button type="button" disabled={!Array.from(availableDays).some((day) => day > (date || today))} onClick={() => { const next = Array.from(availableDays).filter((day) => day > (date || today)).sort()[0]; if (next) { setMonth(next); selectDate(next); } }} className="text-xs font-medium text-accent underline disabled:text-ink-muted">Ver próximo dia livre</button><button type="button" onClick={() => { setWaitClientName(name); setWaitClientPhone(phone); setWaitCountry(country); setWaitServiceId(serviceId); setWaitCollaboratorId(personId); setActiveTab("waitlist"); }} className="block text-xs font-medium text-accent underline">Entrar na fila de espera</button></div>
              )}
            </div>
          </div>

          <div hidden={!appointment && appointmentStep !== 3} className="min-h-0 flex-1 space-y-2 overflow-y-auto">
          {isClientBlocked && (
            <div role="alert" className="md:col-span-2 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs font-semibold text-rose-700 dark:text-rose-300">
              <ShieldAlert aria-hidden="true" size={18} className="shrink-0" />
              <span>{locale === "es" ? "Cliente bloqueado. Desbloquea su ficha para continuar." : "Cliente bloqueado para agendamentos. Desbloqueie na ficha do cliente para continuar."}</span>
            </div>
          )}
          {pendingDebt > 0 && (
            <div role="status" className="inline-flex items-center gap-1.5 rounded-full border border-destructive/30 bg-destructive/10 px-2.5 py-1 text-xs font-medium text-destructive">
              <Info aria-hidden="true" size={18} className="shrink-0" />
              <span>{locale === "es" ? "Saldo pendiente" : "Saldo devedor"} · {formatPriceFromCents(pendingDebt, locale, company.currency)}</span>
            </div>
          )}
          {!appointment && availableLoyaltyRewards.length > 0 && (
            <div
              role="status"
              className="space-y-2 rounded-xl border border-border-subtle bg-subtle p-3 text-xs text-ink"
            >
              <p className="font-semibold">
                🎁 Cliente possui {availableLoyaltyRewards.length} prêmio
                {availableLoyaltyRewards.length > 1 ? "s" : ""} disponível:{" "}
                {availableLoyaltyRewards[0]?.rewardName}
              </p>
              <label className="flex cursor-pointer items-center gap-2 text-xs text-ink">
                <input
                  type="checkbox"
                  checked={Boolean(selectedLoyaltyRewardId)}
                  onChange={(e) =>
                    setSelectedLoyaltyRewardId(
                      e.target.checked ? (availableLoyaltyRewards[0]?.id ?? "") : "",
                    )
                  }
                  className="size-4 accent-accent"
                />
                Reservar este prêmio de fidelidade para este agendamento
              </label>
            </div>
          )}

          {!appointment && activeClientSubscription && (
            <div className="space-y-2">
              <div role="status" className="inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent-soft px-2.5 py-1 text-xs font-medium text-accent">
                <Crown aria-hidden="true" size={16} className="shrink-0" />
                <span>Clube VIP{activeClientSubscription.planName ? ` · ${activeClientSubscription.planName}` : ""} · sem sinal</span>
              </div>
              {vipOutOfCoverageNotice && (
                <div
                  role="status"
                  className="flex items-start gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 p-3 text-xs font-medium text-sky-800 dark:border-sky-400/30 dark:bg-sky-500/15 dark:text-sky-200"
                >
                  <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-sky-600 dark:text-sky-300" />
                  <span>{vipOutOfCoverageNotice}</span>
                </div>
              )}
            </div>
          )}
          {!appointment && (
            <>

              <div className="grid gap-3 sm:grid-cols-2">
                {selectedServices.length > 0 && <section className="rounded-xl border border-border-subtle bg-surface p-3 sm:col-span-2" aria-label="Resumo do agendamento"><p className="text-xs font-semibold text-ink">{selectedServices.map((service) => service.name).join(" + ")} · {collaborators.find((person) => person.id === personId)?.name ?? ""}</p><div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary"><span className="flex flex-wrap items-center gap-2"><span>{date ? formatDateTimeInTimezone(time || `${date}T12:00:00`, company.timezone, locale) : "Data e horário pendentes"} · {totalDurationMinutes} min</span><button type="button" onClick={() => { setPreservePreselectedSlot(false); setAppointmentError(""); setAppointmentStep(2); }} className="cursor-pointer font-semibold text-accent hover:underline focus-visible:outline-2 focus-visible:outline-accent">{locale === "es" ? "Cambiar fecha/horario" : "Alterar data/horário"}</button></span><strong className="text-ink">{formatPriceFromCents(totalPriceInCents, locale, company.currency)}</strong></div>{!activeClientSubscription && depositEnabled && <p className="mt-1 text-xs text-ink-secondary">Sinal de {depositPercentage}% para confirmar</p>}</section>}
                <div className="relative space-y-1.5 text-xs font-semibold text-ink-secondary" onBlur={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget)) setIsClientDropdownOpen(false);
                }}>
                  <label htmlFor="agenda-client-name" className="block">
                    {copy.clientName}
                  </label>
                  <input
                    id="agenda-client-name"
                    className={field}
                    required
                    minLength={2}
                    maxLength={120}
                    autoComplete="off"
                    value={name}
                    onFocus={() => setIsClientDropdownOpen(true)}
                    onChange={(event) => {
                      setName(event.target.value);
                      setSelectedClientId(null);
                      setIsClientDropdownOpen(true);
                    }}
                  />

                  {/* Sugestões de clientes cadastrados */}
                  {isClientDropdownOpen && matchingClients.length > 0 && (
                    <ul className="absolute left-0 right-0 top-full z-30 mt-1 max-h-48 overflow-y-auto rounded-xl border border-border-strong bg-surface py-1 shadow-xl text-xs">
                      {matchingClients.slice(0, 5).map((c) => (
                        <li key={c.id}>
                          <button type="button" onClick={() => {
                            const nextPhone = splitClientPhone(c.phone, country);
                            setSelectedClientId(c.id);
                            setName(c.name);
                            setCountry(nextPhone.country);
                            setPhone(nextPhone.digits);
                            setPhoneValidationError("");
                            setIsClientDropdownOpen(false);
                          }}
                          className="flex w-full cursor-pointer items-center justify-between px-3 py-2 text-left hover:bg-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent">
                            <div className="min-w-0 pr-2">
                              <p className="font-semibold text-ink truncate">{c.name}</p>
                              <p className="text-xs text-ink-muted">{c.phone}</p>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              {c.isBlocked && (
                                <span className="rounded bg-red-500/20 px-1.5 py-0.5 text-xs text-red-500 font-bold">
                                  Bloqueado
                                </span>
                              )}
                              {c.pendingDebtCents > 0 && (
                                <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-xs text-amber-500 font-bold">
                                  Débito
                                </span>
                              )}
                            </div>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}

                  {/* Cadastro Rápido Inline se não existir na base */}
                  {name.trim().length >= 2 && matchedClients.length === 0 && (
                    <button
                      type="button"
                      onClick={handleQuickCreateClient}
                      className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline cursor-pointer"
                    >
                      <UserPlus size={13} className="shrink-0" />
                      + Cadastrar novo cliente: &quot;{name.trim()}&quot;
                    </button>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="agenda-phone"
                    className="mb-1.5 block text-xs font-semibold text-ink-secondary"
                  >
                    {t.booking.whatsappLabel} <span className="text-rose-500">*</span>
                  </label>
                  <div className="grid grid-cols-[6.1rem_1fr] gap-2">
                    <AgendaSelect
                      label={t.phone.countryLabel}
                      compact
                      value={country}
                      options={[
                        { value: "+55", label: "BR +55" },
                        { value: "+58", label: "VE +58" },
                      ]}
                      onChange={(value) => {
                        if (value === "+55" || value === "+58") {
                          setCountry(value);
                          setPhone("");
                          setPhoneValidationError("");
                        }
                      }}
                      disabled={savingAppointment}
                    />
                    <input
                      ref={phoneInputRef}
                      className={`${field} ${phoneValidationError ? "border-rose-500 focus-visible:border-rose-500" : ""}`}
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      required
                      id="agenda-phone"
                      aria-invalid={Boolean(phoneValidationError)}
                      value={formatNationalPhoneDisplay(country, phone)}
                      placeholder={
                        country === "+55" ? t.phone.placeholderBR : t.phone.placeholderVE
                      }
                      onChange={(event) => {
                        setPhone(stripNonDigits(event.target.value).slice(0, 11));
                        if (phoneValidationError) setPhoneValidationError("");
                      }}
                    />
                  </div>
                  {phoneValidationError && (
                    <p role="alert" className="mt-1 text-xs font-semibold text-rose-500">
                      {phoneValidationError}
                    </p>
                  )}
                </div>
              </div>

              <details
                className="md:col-span-2 border-t border-border-subtle pt-2"
                open={moreOptionsOpen}
                onToggle={(event) => setMoreOptionsOpen(event.currentTarget.open)}
              >
                <summary className="flex min-h-9 cursor-pointer list-none items-center gap-2 text-sm font-semibold text-ink marker:hidden focus-visible:outline-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden">
                  <ChevronDown aria-hidden="true" size={15} className={`text-ink-secondary transition-transform ${moreOptionsOpen ? "rotate-180" : ""}`} />
                  Mais opções
                </summary>
                <div className="grid gap-3 pt-2 sm:grid-cols-2">
                  <label className="block space-y-1 text-xs font-semibold text-ink-secondary sm:col-span-2">
                    {copy.notes}
                    <textarea
                      className={`${field} min-h-16 resize-y`}
                      maxLength={1000}
                      value={notes}
                      placeholder={copy.notesPlaceholder}
                      onChange={(event) => setNotes(event.target.value)}
                    />
                  </label>
                <div className="flex items-center justify-between">
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink">
                    <input
                      type="checkbox"
                      className="size-4 cursor-pointer accent-accent"
                      checked={isRecurring}
                      onChange={(e) => setIsRecurring(e.target.checked)}
                    />
                    Agendamento Recorrente
                  </label>

                  {isRecurring && (
                    <select
                      value={recurrenceInterval}
                      onChange={(e) =>
                        setRecurrenceInterval(
                          e.target.value as "weekly" | "biweekly" | "monthly",
                        )
                      }
                      className="rounded-lg border border-border-subtle bg-surface px-2.5 py-1 text-xs text-ink"
                    >
                      <option value="weekly">Semanal</option>
                      <option value="biweekly">Quinzenal</option>
                      <option value="monthly">Mensal</option>
                    </select>
                  )}
                </div>

                {/* Checkbox de WhatsApp com aviso de 6 horas */}
                <div className="flex flex-col gap-1">
                  <label
                    className={`flex items-center gap-2 text-xs font-semibold ${
                      isLessThanSixHours
                        ? "cursor-not-allowed opacity-60 text-ink-muted"
                        : "cursor-pointer text-ink"
                    }`}
                  >
                    <input
                      type="checkbox"
                      disabled={isLessThanSixHours}
                      className="size-4 accent-accent cursor-pointer disabled:cursor-not-allowed"
                      checked={!isLessThanSixHours && sendWhatsAppReminder}
                      onChange={(e) => setSendWhatsAppReminder(e.target.checked)}
                    />
                    Enviar lembrete via WhatsApp
                  </label>
                  {isLessThanSixHours && (
                    <p className="text-xs font-medium text-amber-500 pl-6 flex items-center gap-1">
                      <Info className="size-3 shrink-0" />
                      Requer 6h de antecedência.
                    </p>
                  )}
                </div>

                </div>
              </details>
            </>
          )}

          {!appointment && (
            <p className="flex items-center gap-1.5 rounded-lg border border-border-subtle bg-subtle/50 px-3 py-2 text-xs text-ink-secondary">
              <Info className="size-3.5 shrink-0 text-[var(--status-info)]" aria-hidden="true" />
              <span>O agendamento será criado como <strong>Aguardando confirmação do cliente</strong>.</span>
            </p>
          )}

          {isStartedAppointment && (
            <div className="md:col-span-2 space-y-1.5 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3">
              <label
                htmlFor="agenda-override-reason"
                className="flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300"
              >
                <ShieldAlert size={15} className="shrink-0" aria-hidden="true" />
                <span>Override de Administrador — Motivo obrigatório (atendimento já iniciado)</span>
              </label>
              <textarea
                id="agenda-override-reason"
                rows={2}
                required
                minLength={5}
                maxLength={500}
                value={overrideReason}
                onChange={(event) => setOverrideReason(event.target.value)}
                placeholder="Ex.: Ajuste excepcional solicitado pelo cliente devido a atraso operacional..."
                className={field}
              />
              <p className="text-xs text-ink-secondary">
                Esta alteração será gravada no log de auditoria com data, responsável e motivo.
              </p>
            </div>
          )}

          {appointmentError && (
            <p
              className="text-xs text-destructive"
              role="alert"
            >
              {appointmentError}
            </p>
          )}
          </div>

        </form>
      )}

      {/* ========================================================= */}
      {/* ABA 2: BLOQUEAR AGENDA */}
      {/* ========================================================= */}
      {!appointment && (
        <div hidden={activeTab !== "block"}>
          <AgendaBlockForm
            company={company}
            collaborators={collaborators}
            initialDate={initialD || focusDate}
            initialTime={initialTime}
            initialEndTime={initialEndTime}
            initialPersonId={initialPersonId}
            onClose={onClose}
            onCancel={requestClose}
            onSavingChange={setSavingBlock}
            onDirtyChange={setIsBlockDirty}
            onCreated={(created, complete) => {
              onBlockSaved?.();
              const conflicts = new Set(created.flatMap((response) => (response.affectedAppointments ?? []).map((row) => row.id)));
              if (conflicts.size) toast.warning(`Agendamentos em conflito com os bloqueios criados: ${conflicts.size}.`);
              else if (complete) toast.success(created.length > 1 ? "Bloqueios criados com sucesso!" : "Bloqueio criado com sucesso!");
            }}
          />
        </div>
      )}

      {/* ========================================================= */}
      {/* ABA 3: FILA DE ESPERA */}
      {/* ========================================================= */}
      {activeTab === "waitlist" && (
        <form onSubmit={submitWaitlist} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1.5 text-xs font-semibold text-ink-secondary">
              {copy.clientName}
              <input
                className={field}
                required
                minLength={2}
                maxLength={120}
                placeholder="Nome do cliente"
                value={waitClientName}
                onChange={(e) => setWaitClientName(e.target.value)}
              />
            </label>

            <div>
              <label
                htmlFor="wait-phone"
                className="mb-1.5 block text-xs font-semibold text-ink-secondary"
              >
                {t.booking.whatsappLabel}
              </label>
              <div className="grid grid-cols-[6.1rem_1fr] gap-2">
                <AgendaSelect
                  label={t.phone.countryLabel}
                  compact
                  value={waitCountry}
                  options={[
                    { value: "+55", label: "BR +55" },
                    { value: "+58", label: "VE +58" },
                  ]}
                  onChange={(value) => {
                    if (value === "+55" || value === "+58") {
                      setWaitCountry(value);
                      setWaitClientPhone("");
                    }
                  }}
                  disabled={savingWaitlist}
                />
                <input
                  className={field}
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  required
                  id="wait-phone"
                  value={formatNationalPhoneDisplay(waitCountry, waitClientPhone)}
                  placeholder={
                    waitCountry === "+55" ? t.phone.placeholderBR : t.phone.placeholderVE
                  }
                  onChange={(e) =>
                    setWaitClientPhone(stripNonDigits(e.target.value).slice(0, 11))
                  }
                />
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink-secondary">
                Serviço Desejado
              </label>
              <select
                className={field}
                required
                value={waitServiceId}
                onChange={(e) => setWaitServiceId(e.target.value)}
              >
                <option value="">Selecione o serviço...</option>
                {services
                  .filter((s) => s.active)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({formatPriceFromCents(s.priceInCents, locale, company.currency)})
                    </option>
                  ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink-secondary">
                Profissional Preferido
              </label>
              <select
                className={field}
                value={waitCollaboratorId}
                onChange={(e) => setWaitCollaboratorId(e.target.value)}
              >
                <option value="">Qualquer profissional (Mais rápido)</option>
                {collaborators
                  .filter((c) => c.isActive)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          {/* Preferência de Horário */}
          <div className="space-y-2 rounded-xl border border-border-subtle bg-canvas/40 p-3">
            <p className="text-xs font-semibold text-ink">Preferência de Horário:</p>
            <div className="flex gap-4">
              <label className="flex items-center gap-2 text-xs text-ink cursor-pointer">
                <input
                  type="radio"
                  name="timingMode"
                  checked={waitTimingMode === "ANY_TIME"}
                  onChange={() => setWaitTimingMode("ANY_TIME")}
                  className="accent-accent cursor-pointer"
                />
                Qualquer horário livre
              </label>
              <label className="flex items-center gap-2 text-xs text-ink cursor-pointer">
                <input
                  type="radio"
                  name="timingMode"
                  checked={waitTimingMode === "SPECIFIC"}
                  onChange={() => setWaitTimingMode("SPECIFIC")}
                  className="accent-accent cursor-pointer"
                />
                Data e horário específico
              </label>
            </div>

            {waitTimingMode === "SPECIFIC" && (
              <div className="grid gap-3 pt-2 sm:grid-cols-2">
                <input
                  type="date"
                  className={field}
                  value={waitPreferredDate}
                  onChange={(e) => setWaitPreferredDate(e.target.value)}
                />
                <input
                  type="time"
                  className={field}
                  value={waitPreferredTime}
                  onChange={(e) => setWaitPreferredTime(e.target.value)}
                />
              </div>
            )}
          </div>

          <label className="block space-y-1.5 text-xs font-semibold text-ink-secondary">
            Observações do Cliente
            <textarea
              className={`${field} min-h-16 resize-y`}
              placeholder="Ex: Pode encaixar se alguém cancelar pela manhã..."
              maxLength={500}
              value={waitNotes}
              onChange={(e) => setWaitNotes(e.target.value)}
            />
          </label>

          {waitlistError && (
            <p
              role="alert"
              className="rounded-xl bg-[var(--status-danger-bg)] p-3 text-xs text-[var(--status-danger-ink)]"
            >
              {waitlistError}
            </p>
          )}

          <button
            disabled={savingWaitlist}
            className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-55 transition-colors"
            type="submit"
          >
            {savingWaitlist && <LoaderCircle size={16} className="animate-spin" />}
            Salvar na Fila de Espera
          </button>
        </form>
      )}
    </AgendaDialog>
    <ConfirmDialog
      open={confirmDiscardOpen}
      title="Descartar agendamento"
      description="Descartar os dados preenchidos deste agendamento?"
      confirmLabel="Descartar"
      cancelLabel="Continuar editando"
      variant="warning"
      onCancel={() => setConfirmDiscardOpen(false)}
      onConfirm={() => {
        setConfirmDiscardOpen(false);
        onClose();
      }}
    />
  </>
  );
}

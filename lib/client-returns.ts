import { apiRequest } from "./api-client";

export type ClientReturnMode = "AUTO_PREBOOK" | "REMINDER_ONLY";
export type ClientReturnStatus =
  | "PENDING"
  | "PREBOOKED"
  | "REMINDED"
  | "COMPLETED"
  | "CANCELED";

export interface ClientReturnSchedule {
  id: string;
  companyId: string;
  clientId: string | null;
  clientName: string;
  clientPhone: string;
  sourceAppointmentId: string | null;
  serviceId: string | null;
  serviceName: string;
  collaboratorId: string | null;
  collaboratorName: string | null;
  targetDate: string; // YYYY-MM-DD
  preferredTime: string | null;
  mode: ClientReturnMode;
  status: ClientReturnStatus;
  prebookedAppointmentId: string | null;
  fallbackReason: string | null;
  reminderSentAt: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ClientReturnsListResponse {
  returns: ClientReturnSchedule[];
  dueSoonCount: number;
  todayLocalDate: string;
}

export interface CreateClientReturnInput {
  clientId?: string | null;
  clientName: string;
  clientPhone: string;
  sourceAppointmentId?: string | null;
  serviceId: string;
  collaboratorId?: string | null;
  targetDate: string;
  preferredTime?: string | null;
  mode: ClientReturnMode;
  notes?: string | null;
}

export interface CreateClientReturnResponse {
  returnSchedule: ClientReturnSchedule;
  fallbackApplied: boolean;
  fallbackMessage: string | null;
}

export function addDaysToIsoDate(baseIsoDate: string, days: number): string {
  const parsed = Date.parse(`${baseIsoDate}T12:00:00Z`);
  if (Number.isNaN(parsed)) return baseIsoDate;
  return new Date(parsed + days * 86_400_000).toISOString().slice(0, 10);
}

export function extractLocalTimeInTimezone(
  isoDateTime: string | null | undefined,
  timezone: string,
): string {
  if (!isoDateTime) return "10:00";
  const parsed = new Date(isoDateTime);
  if (Number.isNaN(parsed.getTime())) return "10:00";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(parsed);
  const hh = parts.find((p) => p.type === "hour")?.value ?? "10";
  const mm = parts.find((p) => p.type === "minute")?.value ?? "00";
  return `${hh}:${mm}`;
}

export function listClientReturns(signal?: AbortSignal) {
  return apiRequest<ClientReturnsListResponse>("/v1/clients/returns", { signal });
}

export function createClientReturn(body: CreateClientReturnInput) {
  return apiRequest<CreateClientReturnResponse>("/v1/clients/returns", {
    method: "POST",
    body,
  });
}

export function sendClientReturnReminder(id: string, message?: string) {
  return apiRequest<{ returnSchedule: ClientReturnSchedule; sent: boolean }>(
    `/v1/clients/returns/${encodeURIComponent(id)}/send-reminder`,
    {
      method: "POST",
      body: message ? { message } : {},
    },
  );
}

export function updateClientReturn(
  id: string,
  body: { status?: ClientReturnStatus; targetDate?: string; notes?: string | null },
) {
  return apiRequest<{ returnSchedule: ClientReturnSchedule }>(
    `/v1/clients/returns/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body,
    },
  );
}

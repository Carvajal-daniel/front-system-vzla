"use client";

import { useCallback, useEffect, useState } from "react";
import {
  BellRing,
  CheckCircle2,
  KeyRound,
  Loader2,
  Mic,
  Moon,
  Send,
  ShieldCheck,
  Sun,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PhoneInput } from "@/components/ui/phone-input";
import { StatusBadge, StatusDot } from "@/components/ui/status-badge";
import { ApiError } from "@/lib/api-client";
import { getAssistantCopy } from "@/lib/i18n/assistant";
import { useLocale } from "@/lib/i18n/locale-context";
import {
  ownerWhatsappApi,
  type OwnerWhatsAppPhoneDTO,
} from "@/lib/owner-whatsapp-api";
import type { PhoneCountryCode } from "@/lib/types/public-booking";

const KNOWN_COUNTRY_CODES: readonly PhoneCountryCode[] = [
  "+55",
  "+58",
  "+1",
  "+34",
  "+351",
];

type OwnerSummaryTime = "dailyBriefingTime" | "nightlySummaryTime";
type OwnerPreferences = Partial<Pick<OwnerWhatsAppPhoneDTO,
  OwnerSummaryTime | "dailyBriefingEnabled" | "nightlySummaryEnabled" | "realtimeAlertsEnabled"
>>;

function parseInitialPhone(rawPhone?: string | null): {
  country: PhoneCountryCode;
  digits: string;
} {
  const raw = rawPhone?.trim() ?? "";
  if (!raw) return { country: "+55", digits: "" };
  const matched =
    KNOWN_COUNTRY_CODES.find((code) => raw.startsWith(code)) ??
    (/^58\d{10}$/.test(raw) ? "+58" : /^55\d{10,11}$/.test(raw) ? "+55" : "+55");
  const allDigits = raw.replace(/\D/g, "");
  const ddiDigits = matched.replace(/\D/g, "");
  const national = allDigits.startsWith(ddiDigits)
    ? allDigits.slice(ddiDigits.length)
    : allDigits;
  return { country: matched, digits: national };
}

// Seção para cadastro e verificação por código de 6 dígitos (até 2 gestores) e toggles proativos.
export function OwnerWhatsappProactiveCard({
  defaultPhone,
}: {
  defaultPhone?: string | null;
} = {}) {
  const { locale } = useLocale();
  const copy = getAssistantCopy(locale).ownerWhatsapp;

  const [ownerPhones, setOwnerPhones] = useState<OwnerWhatsAppPhoneDTO[]>([]);
  const [loading, setLoading] = useState(true);

  const initialParsed = parseInitialPhone(defaultPhone);
  const [countryCode, setCountryCode] = useState<PhoneCountryCode>(
    initialParsed.country,
  );
  // Inicia vazio para não preencher com o telefone do dono enquanto carregamos a lista de gestores.
  const [phoneDigits, setPhoneDigits] = useState("");
  const [label, setLabel] = useState("");
  const [requestingCode, setRequestingCode] = useState(false);

  const [verifyingPhone, setVerifyingPhone] = useState<string | null>(null);
  const [codeInputs, setCodeInputs] = useState<Record<string, string>>({});
  const [verifyingCode, setVerifyingCode] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [draftTimes, setDraftTimes] = useState<Record<string, string>>({});
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  const loadList = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await ownerWhatsappApi.list(signal);
      setOwnerPhones(res.ownerPhones);
    } catch {
      // Mantém estado vazio sem bloquear a página
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void ownerWhatsappApi
      .list(controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) {
          setOwnerPhones(res.ownerPhones);
          // Só sugere o telefone padrão quando não há gestor cadastrado/verificado na lista acima.
          const hasRegisteredManager = res.ownerPhones.length > 0;
          if (!hasRegisteredManager) {
            const parsed = parseInitialPhone(defaultPhone);
            setCountryCode(parsed.country);
            setPhoneDigits((current) => current || parsed.digits);
          } else {
            setPhoneDigits("");
          }
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [defaultPhone]);

  async function handleRequestCode(e: React.FormEvent) {
    e.preventDefault();
    if (requestingCode || !phoneDigits.trim()) return;
    setRequestingCode(true);
    try {
      const fullPhone = `${countryCode}${phoneDigits.replace(/\D/g, "")}`;
      const res = await ownerWhatsappApi.requestCode({
        phone: fullPhone,
        ...(label.trim() ? { label: label.trim() } : {}),
      });
      toast.success(copy.codeSentToast);
      setVerifyingPhone(res.ownerPhone.phone);
      setPhoneDigits("");
      setLabel("");
      await loadList();
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : "Não foi possível enviar o código de verificação.",
      );
    } finally {
      setRequestingCode(false);
    }
  }

  async function handleResendCode(phone: string, currentLabel: string) {
    if (requestingCode) return;
    setRequestingCode(true);
    try {
      await ownerWhatsappApi.requestCode({ phone, label: currentLabel });
      toast.success(copy.codeSentToast);
      setVerifyingPhone(phone);
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : "Não foi possível reenviar o código.",
      );
    } finally {
      setRequestingCode(false);
    }
  }

  async function handleVerifyCode(phone: string) {
    const code = (codeInputs[phone] ?? "").replace(/\D/g, "").trim();
    if (verifyingCode || code.length !== 6) return;
    setVerifyingCode(phone);
    try {
      await ownerWhatsappApi.verifyCode({ phone, code });
      toast.success(copy.verifiedToast);
      setVerifyingPhone(null);
      setCodeInputs((prev) => ({ ...prev, [phone]: "" }));
      setPhoneDigits("");
      setLabel("");
      await loadList();
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : "Código inválido ou expirado.",
      );
    } finally {
      setVerifyingCode(null);
    }
  }

  async function savePreferences(item: OwnerWhatsAppPhoneDTO, changes: OwnerPreferences) {
    if (updatingId) return;
    setUpdatingId(item.id);
    try {
      const { ownerPhone } = await ownerWhatsappApi.updatePreferences({
        id: item.id,
        ...changes,
      });
      if (ownerPhone) {
        setOwnerPhones((prev) => prev.map((row) => row.id === item.id ? ownerPhone : row));
      }
      toast.success(copy.updatedToast);
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : "Não foi possível atualizar a preferência.",
      );
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleRemove(id: string) {
    if (confirmRemoveId !== id) {
      setConfirmRemoveId(id);
      return;
    }
    setUpdatingId(id);
    try {
      await ownerWhatsappApi.updatePreferences({ id, remove: true });
      toast.success(copy.removedToast);
      setConfirmRemoveId(null);
      await loadList();
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : "Não foi possível remover o número.",
      );
    } finally {
      setUpdatingId(null);
    }
  }

  const canAddMore = ownerPhones.length < 2;

  return (
    <section className="space-y-5 rounded-2xl border border-border-subtle bg-surface p-5 sm:p-6 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 className="flex items-center gap-2 text-base font-bold text-ink">
            <ShieldCheck className="size-4 text-accent" aria-hidden="true" />
            <span>{copy.title}</span>
          </h2>
          <p className="max-w-2xl text-xs leading-relaxed text-ink-secondary">
            {copy.subtitle}
          </p>
        </div>
        <StatusBadge tone="neutral" label={`${ownerPhones.length}/2 · ${copy.limitBadge}`} />
      </div>

      {/* Resumo dos 4 fluxos do WhatsApp Proativo do Proprietário */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {[
          {
            icon: Sun,
            title: copy.dailyBriefingTitle,
            desc: copy.dailyBriefingDesc,
          },
          {
            icon: Moon,
            title: copy.nightlySummaryTitle,
            desc: copy.nightlySummaryDesc,
          },
          {
            icon: BellRing,
            title: copy.realtimeAlertsTitle,
            desc: copy.realtimeAlertsDesc,
          },
          {
            icon: Mic,
            title: copy.commandsTitle,
            desc: copy.commandsDesc,
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="flex items-start gap-2.5 rounded-xl border border-border-subtle bg-canvas/40 p-3"
            >
              <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg bg-accent/10 text-accent">
                <Icon className="size-3.5" aria-hidden="true" />
              </span>
              <div className="min-w-0 space-y-0.5">
                <p className="text-xs font-semibold text-ink">{item.title}</p>
                <p className="text-[11px] leading-snug text-ink-secondary">
                  {item.desc}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Lista de números cadastrados */}
      {loading ? (
        <div className="flex items-center gap-2 py-4 text-xs text-ink-muted">
          <Loader2 className="size-4 animate-spin text-accent" aria-hidden="true" />
          <span>Carregando…</span>
        </div>
      ) : ownerPhones.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border-subtle bg-canvas/40 px-4 py-3 text-xs text-ink-muted">
          {copy.emptyList}
        </p>
      ) : (
        <div className="space-y-3">
          {ownerPhones.map((item) => {
            const showVerifyBox = !item.verified || verifyingPhone === item.phone;
            const currentCode = codeInputs[item.phone] ?? "";
            const isConfirmingRemove = confirmRemoveId === item.id;

            return (
              <div
                key={item.id}
                className="space-y-4 rounded-xl border border-border-subtle bg-canvas/40 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-ink">
                        {item.label}
                      </span>
                      <StatusDot
                        tone={item.verified ? "success" : "warning"}
                        label={item.verified ? copy.verifiedBadge : copy.pendingBadge}
                      />
                    </div>
                    <p className="text-xs font-medium text-ink-secondary tabular-nums">
                      {item.phone}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={updatingId === item.id}
                    onClick={() => void handleRemove(item.id)}
                    onBlur={() => {
                      if (isConfirmingRemove) setConfirmRemoveId(null);
                    }}
                    className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-border-subtle bg-surface px-3 text-xs font-semibold text-ink-secondary transition-colors hover:border-border-strong hover:text-ink disabled:opacity-50"
                  >
                    <Trash2
                      className="size-3.5 text-[var(--status-danger)]"
                      aria-hidden="true"
                    />
                    <span>
                      {isConfirmingRemove ? copy.confirmRemove : copy.removeBtn}
                    </span>
                  </button>
                </div>

                {showVerifyBox && (
                  <div className="space-y-2.5 rounded-xl border border-border-strong bg-surface p-3.5">
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                      <KeyRound className="size-3.5 text-accent" aria-hidden="true" />
                      <span>{copy.verifyTitle}</span>
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        aria-label={copy.codeLabel}
                        placeholder={copy.codePlaceholder}
                        value={currentCode}
                        onChange={(e) =>
                          setCodeInputs((prev) => ({
                            ...prev,
                            [item.phone]: e.target.value
                              .replace(/\D/g, "")
                              .slice(0, 6),
                          }))
                        }
                        className="h-10 w-36 rounded-xl border border-border-strong bg-canvas/50 px-3 text-center text-sm font-semibold tracking-widest text-ink tabular-nums focus:border-accent focus:outline-none"
                      />
                      <Button
                        type="button"
                        disabled={
                          verifyingCode === item.phone || currentCode.length !== 6
                        }
                        onClick={() => void handleVerifyCode(item.phone)}
                        className="min-h-10 cursor-pointer bg-accent px-4 text-xs font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-50"
                      >
                        {verifyingCode === item.phone ? (
                          <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <CheckCircle2 className="size-3.5" aria-hidden="true" />
                        )}
                        <span>
                          {verifyingCode === item.phone
                            ? copy.verifying
                            : copy.verifyBtn}
                        </span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={requestingCode}
                        onClick={() =>
                          void handleResendCode(item.phone, item.label)
                        }
                        className="min-h-10 cursor-pointer text-xs font-semibold"
                      >
                        {copy.resendBtn}
                      </Button>
                    </div>
                  </div>
                )}

                {item.verified && (
                  <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
                    {(
                      [
                        {
                          key: "dailyBriefingEnabled",
                          title: copy.dailyBriefingTitle,
                          desc: copy.dailyBriefingDesc,
                          checked: item.dailyBriefingEnabled,
                          timeField: "dailyBriefingTime",
                          defaultTime: "08:00",
                        },
                        {
                          key: "nightlySummaryEnabled",
                          title: copy.nightlySummaryTitle,
                          desc: copy.nightlySummaryDesc,
                          checked: item.nightlySummaryEnabled,
                          timeField: "nightlySummaryTime",
                          defaultTime: "20:30",
                        },
                        {
                          key: "realtimeAlertsEnabled",
                          title: copy.realtimeAlertsTitle,
                          desc: copy.realtimeAlertsDesc,
                          checked: item.realtimeAlertsEnabled,
                        },
                      ] as const
                    ).map((pref) => {
                      const schedule = "timeField" in pref ? pref : null;
                      const timeKey = schedule ? `${item.id}:${schedule.timeField}` : "";
                      const savedTime = schedule ? item[schedule.timeField] ?? schedule.defaultTime : "";
                      const draftTime = draftTimes[timeKey] ?? savedTime;
                      return <div
                        key={pref.key}
                        className="space-y-2.5 rounded-xl border border-border-subtle bg-surface p-3"
                      >
                        <label className="flex cursor-pointer items-start justify-between gap-3">
                        <div className="min-w-0 space-y-0.5">
                          <span className="block text-xs font-semibold text-ink">
                            {pref.title}
                          </span>
                          <span className="block text-[11px] leading-snug text-ink-muted">
                            {pref.desc}
                          </span>
                        </div>
                        <span className="relative mt-0.5 inline-flex shrink-0 items-center">
                          <input
                            type="checkbox"
                            role="switch"
                            aria-checked={pref.checked}
                            className="peer sr-only"
                            disabled={updatingId !== null}
                            checked={pref.checked}
                            onChange={(e) =>
                              void savePreferences(item, { [pref.key]: e.target.checked })
                            }
                          />
                          <span className="h-6 w-11 rounded-full bg-border-strong transition-colors peer-checked:bg-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-surface after:transition-transform peer-checked:after:translate-x-5" />
                        </span>
                        </label>
                        {schedule && (
                          <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => {
                            event.preventDefault();
                            if (draftTime && draftTime !== savedTime) {
                              void savePreferences(item, { [schedule.timeField]: draftTime });
                            }
                          }}>
                            <label className="grid gap-1 text-xs text-ink-muted">
                              {locale === "es" ? "Hora local del negocio" : "Horário local da empresa"}
                              <Input type="time" required value={draftTime}
                                aria-label={`${pref.title} · ${locale === "es" ? "Hora" : "Horário"}`}
                                disabled={updatingId !== null}
                                onChange={(event) => setDraftTimes((previous) => ({ ...previous, [timeKey]: event.target.value }))} />
                            </label>
                            <Button type="submit" size="sm" variant="outline"
                              disabled={updatingId !== null || !draftTime || draftTime === savedTime}>
                              {locale === "es" ? "Guardar" : "Salvar"}
                            </Button>
                          </form>
                        )}
                      </div>;
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Formulário para adicionar número até o limite de 2 gestores */}
      {canAddMore && (
        <form
          onSubmit={(e) => void handleRequestCode(e)}
          className="grid gap-3 rounded-xl border border-border-subtle bg-canvas/40 p-4 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto] sm:items-end"
        >
          <PhoneInput
            id="owner-whatsapp-phone-input"
            label={copy.phoneLabel}
            countryCode={countryCode}
            value={phoneDigits}
            onCountryCodeChange={setCountryCode}
            onChange={setPhoneDigits}
            disabled={requestingCode}
            showFlags
          />

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="owner-whatsapp-label-input"
              className="text-sm font-medium text-ink"
            >
              {copy.nameLabel}
            </label>
            <input
              id="owner-whatsapp-label-input"
              type="text"
              maxLength={60}
              value={label}
              disabled={requestingCode}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={copy.namePlaceholder}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
            />
          </div>

          <Button
            type="submit"
            disabled={requestingCode || phoneDigits.replace(/\D/g, "").length < 8}
            className="min-h-11 cursor-pointer gap-1.5 rounded-xl bg-accent px-4 text-xs font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-50"
          >
            {requestingCode ? (
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="size-3.5" aria-hidden="true" />
            )}
            <span>
              {requestingCode ? copy.requestingCode : copy.requestCodeBtn}
            </span>
          </Button>
        </form>
      )}
    </section>
  );
}

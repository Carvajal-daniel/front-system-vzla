"use client";

import { useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { FormEvent, InputHTMLAttributes, ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Building2, CalendarClock, Users, KeyRound, Palette, Copy, QrCode, Bell, Package, Link2, Check, ChevronDown, Eye, EyeOff, CreditCard } from "lucide-react";
import { ApiError, apiRequest } from "@/lib/api-client";
import { countryDefaults, addressFields, bookingIntervals, formatCompanyAddress, leadTimes, type BrazilianAddress, type VenezuelanAddress, type CompanyAddress, type CompanyCountry, type CompanyDocuments, type CompanySettings, type OwnerAppearance } from "@/lib/company-settings";
import { formatPhoneToE164, isValidInternationalPhone, stripNonDigits } from "@/lib/format";
import { useLocale } from "@/lib/i18n/locale-context";
import { applyDashboardTheme, THEME_PALETTES, useTheme } from "@/lib/theme-context";
import type { ThemePalette } from "@/lib/theme-context";
import { IANA_TIMEZONES } from "@/lib/timezones";
import { saveCompanySettings, useCompanySettings } from "@/lib/use-company-settings";
import type { PhoneCountryCode } from "@/lib/types/public-booking";
import type { Currency } from "@/lib/types/finance";
import { useSession } from "@/components/ui/auth-guard";
import { AvatarPicker } from "@/components/ui/avatar-picker";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { PhoneInput } from "@/components/ui/phone-input";
import { PasswordRecovery, validNewPassword } from "@/components/ui/password-recovery";
import { CompanyRating } from "@/components/ui/company-rating";
import { StatusDot } from "@/components/ui/status-badge";
import { initializeNotificationAudio, NOTIFICATION_SOUND_CHANGE_EVENT, readNotificationSoundEnabled, readNotificationSoundVolume, setNotificationSoundPreferences, testNotificationSound } from "@/lib/notification-sound";
import { OnlinePaymentSettingsPanel } from "./online-payment-settings";
import { SatisfactionSettings } from "./satisfaction-settings";
import { Card, Field, Options, Save, SettingsSaveContext, useSave } from "./settings-primitives";
import type { SaveEntry } from "./settings-primitives";
import { ScheduleSettingsPanel } from "./settings/schedule-panel";
import { ClientFieldsPanel } from "./settings/client-fields-panel";
import { RemindersPanel } from "./settings/reminders-panel";
import { OwnerWhatsappProactiveCard } from "../owner/settings/whatsapp/_components/owner-whatsapp-proactive-card";

const settingsAreas = [
  { id: "company", pt: "Empresa", es: "Empresa", description: "Dados, endereço, fuso horário e moeda", descriptionEs: "Datos, dirección, zona horaria y moneda", Icon: Building2 },
  { id: "hours", pt: "Horários", es: "Horarios", description: "Dias de funcionamento e intervalos", descriptionEs: "Días de atención e intervalos", Icon: CalendarClock },
  { id: "online", pt: "Agendamento online", es: "Reservas en línea", description: "Link, regras e agendamento público", descriptionEs: "Enlace, reglas y reservas públicas", Icon: Link2 },
  { id: "payments", pt: "Pagamentos & Pix Automático", es: "Pagos y Pix Automático", description: "Asaas, Mercado Pago, Sandbox, sinal Pix e Clube VIP na IA", descriptionEs: "Asaas, Mercado Pago, Sandbox, señal Pix y Club VIP en IA", Icon: CreditCard },
  { id: "clients", pt: "Clientes e avaliações", es: "Clientes y evaluaciones", description: "Dados de clientes e pesquisa de satisfação", descriptionEs: "Datos de clientes y encuesta de satisfacción", Icon: Users },
  { id: "communication", pt: "Comunicação", es: "Comunicación", description: "Lembretes enviados aos clientes", descriptionEs: "Recordatorios enviados a clientes", Icon: Bell },
  { id: "packages", pt: "Pacotes", es: "Paquetes", description: "Disponibilidade para vender pacotes", descriptionEs: "Disponibilidad para vender paquetes", Icon: Package },
  { id: "security", pt: "Segurança", es: "Seguridad", description: "Senha e PIN de autorização", descriptionEs: "Contraseña y PIN de autorización", Icon: KeyRound },
  { id: "appearance", pt: "Aparência", es: "Apariencia", description: "Tema, idioma, paleta e notificações", descriptionEs: "Tema, idioma, paleta y notificaciones", Icon: Palette },
] as const;
type SettingsAreaId = (typeof settingsAreas)[number]["id"];
type SettingsTab = "company" | "region" | "link" | "rules" | "payment" | "clients" | "survey";
const legacySettingsTabs: Record<string, { area: SettingsAreaId; tab?: SettingsTab }> = {
  hours: { area: "hours" }, online: { area: "online", tab: "link" }, communication: { area: "communication" },
  packages: { area: "packages" }, security: { area: "security" }, appearance: { area: "appearance" },
  region: { area: "company", tab: "region" },
  agenda: { area: "hours" }, booking: { area: "online", tab: "link" }, link: { area: "online", tab: "link" },
  rules: { area: "online", tab: "rules" }, payment: { area: "payments", tab: "payment" }, payments: { area: "payments", tab: "payment" },
  clients: { area: "clients", tab: "clients" }, survey: { area: "clients", tab: "survey" },
  reminders: { area: "communication" },
};

const ownerCountryCodes = ["+55", "+58", "+1", "+34", "+351"] as const;
const field = "min-h-11 w-full min-w-0 rounded-xl border border-border-strong bg-surface px-3 text-sm text-ink";

export function SettingsPanel() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const requestedTab = searchParams.get("tab");
  const requested = requestedTab ? legacySettingsTabs[requestedTab] : undefined;
  const [storedActiveTab, setStoredActiveTab] = useState<SettingsTab>(requested?.tab ?? "company");
  const activeTab = requested?.tab ?? storedActiveTab;
  const [panelRevision, setPanelRevision] = useState(0);
  const [saveEntries, setSaveEntries] = useState<Map<HTMLFormElement, SaveEntry>>(() => new Map());
  const { locale } = useLocale();
  const es = locale === "es";
  const { session } = useSession();
  const { settings } = useCompanySettings(session.company.id, undefined, true, true);
  const area = requested?.area ?? "company";
  const dirty = [...saveEntries.values()].some((entry) => entry.dirty);

  const registerSave = useCallback((form: HTMLFormElement, entry: SaveEntry | null) => {
    setSaveEntries((current) => {
      const prev = current.get(form);
      if (entry === null) {
        if (!prev) return current;
        const next = new Map(current);
        next.delete(form);
        return next;
      }
      if (prev && prev.dirty === entry.dirty && prev.saving === entry.saving) {
        return current;
      }
      const next = new Map(current);
      next.set(form, entry);
      return next;
    });
  }, []);
  const saveContext = useMemo(() => ({ register: registerSave }), [registerSave]);
  const [pendingLeaveAction, setPendingLeaveAction] = useState<(() => void) | null>(null);
  const resetPanel = useCallback(() => {
    setSaveEntries(new Map());
    setPanelRevision((revision) => revision + 1);
  }, []);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    const protectInternalNavigation = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      const link = target.closest<HTMLAnchorElement>("a[href]");
      if (!link || link.target === "_blank" || link.hasAttribute("download")) return;
      const destination = new URL(link.href, window.location.href);
      if (destination.origin === window.location.origin && destination.pathname !== window.location.pathname) {
        event.preventDefault();
        event.stopImmediatePropagation();
        const targetHref = `${destination.pathname}${destination.search}${destination.hash}`;
        setPendingLeaveAction(() => () => {
          resetPanel();
          router.push(targetHref);
        });
      }
    };
    window.addEventListener("beforeunload", warn);
    window.addEventListener("click", protectInternalNavigation, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      window.removeEventListener("click", protectInternalNavigation, true);
    };
  }, [dirty, resetPanel, router]);

  function selectTab(next: SettingsTab, legacyKey: string) {
    const navigateToTab = () => {
      resetPanel();
      setStoredActiveTab(next);
      router.push(`/owner/settings?tab=${legacyKey}`, { scroll: false });
    };
    if (dirty) {
      setPendingLeaveAction(() => navigateToTab);
      return;
    }
    navigateToTab();
  }

  let areaContent: ReactNode;
  switch (area) {
    case "company": areaContent = <>
      <SettingsTabs active={activeTab === "region" ? "region" : "company"} onSelect={(tab) => selectTab(tab, tab)} labels={es ? ["Empresa", "Zona y moneda"] : ["Dados da empresa", "Fuso e moeda"]} values={["company", "region"]} />
      {activeTab === "region" ? <RegionPanel /> : <CompanyPanel settings={settings} />}
    </>; break;
    case "hours": areaContent = <ScheduleSettingsPanel />; break;
    case "online": areaContent = <>
      <SettingsTabs active={activeTab === "payment" ? "payment" : activeTab === "rules" ? "rules" : "link"} onSelect={(tab) => selectTab(tab, tab === "payment" ? "payments" : tab)} labels={es ? ["Enlace", "Reglas", "Pagos y Pix Automático"] : ["Link", "Regras", "Pagamentos & Pix Automático"]} values={["link", "rules", "payment"]} />
      {activeTab === "payment" ? <PaymentSettingsArea /> : <AgendaPanel publicLink tab={activeTab === "rules" ? "rules" : "link"} />}
    </>; break;
    case "payments": areaContent = <PaymentSettingsArea />; break;
    case "clients": areaContent = <>
      <SettingsTabs active={activeTab === "survey" ? "survey" : "clients"} onSelect={(tab) => selectTab(tab, tab)} labels={es ? ["Datos de clientes", "Encuesta de satisfacción"] : ["Dados de Clientes", "Pesquisa de Satisfação"]} values={["clients", "survey"]} />
      {activeTab === "survey" ? <SurveySettingsArea /> : <ClientFieldsPanel />}
    </>; break;
    case "communication": areaContent = <RemindersPanel />; break;
    case "packages": areaContent = <PackagesPanel />; break;
    case "security": areaContent = <SecurityPanel />; break;
    case "appearance": areaContent = <AppearancePanel />; break;
  }
  const activeAreaInfo = settingsAreas.find((item) => item.id === area)!;
  const ActiveAreaIcon = activeAreaInfo.Icon;

  return (
    <SettingsSaveContext.Provider value={saveContext}>
      <div className="w-full min-w-0 space-y-6 px-4 pb-24 sm:px-6 lg:px-8">
          <main id="settings-content" className="min-w-0">
            <div className="space-y-5 [&_a]:cursor-pointer [&_button:not(:disabled)]:cursor-pointer [&_input[type='checkbox']:not(:disabled)]:cursor-pointer [&_input[type='radio']:not(:disabled)]:cursor-pointer [&_input[type='range']:not(:disabled)]:cursor-pointer [&_select:not(:disabled)]:cursor-pointer [&_input:not([type='checkbox']):not([type='radio']):not([type='range']):not(:disabled)]:cursor-text [&_textarea:not(:disabled)]:cursor-text">
              <header className="flex items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent/10 text-accent"><ActiveAreaIcon className="size-5" aria-hidden="true" /></span>
                <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h1 className="text-xl font-semibold tracking-tight text-ink">{es ? activeAreaInfo.es : activeAreaInfo.pt}</h1>
                  <p className="text-sm text-ink-secondary">{es ? activeAreaInfo.descriptionEs : activeAreaInfo.description}</p>
                  {area === "company" && <div className="flex items-center gap-2 text-sm text-ink-muted">{session.company.companyName}<CompanyRating rating={settings.rating} /></div>}
                </div>
              </header>
              <div key={panelRevision} className="space-y-4">{areaContent}</div>
            </div>
          </main>
        <SaveBar entries={saveEntries} dirty={dirty} onDiscard={resetPanel} es={es} />
        <ConfirmDialog
          open={Boolean(pendingLeaveAction)}
          title={es ? "Descartar cambios sin guardar" : "Descartar alterações não salvas"}
          description={es ? "Tienes cambios sin guardar en esta sección. ¿Quieres descartarlos y continuar?" : "Há alterações não salvas nesta seção. Deseja descartá-las e continuar?"}
          confirmLabel={es ? "Descartar" : "Descartar"}
          cancelLabel={es ? "Seguir editando" : "Continuar editando"}
          variant="warning"
          onCancel={() => setPendingLeaveAction(null)}
          onConfirm={() => {
            const action = pendingLeaveAction;
            setPendingLeaveAction(null);
            action?.();
          }}
        />
      </div>
    </SettingsSaveContext.Provider>
  );
}

function PaymentSettingsArea() {
  const context = useContext(SettingsSaveContext);
  return <OnlinePaymentSettingsPanel registerSave={context?.register} />;
}

function SurveySettingsArea() {
  const context = useContext(SettingsSaveContext);
  return <SatisfactionSettings registerSave={context?.register} />;
}

function SettingsTabs<T extends string>({ active, onSelect, labels, values }: { active: T; onSelect: (tab: T) => void; labels: string[]; values: readonly T[] }) {
  return <div role="tablist" className="flex flex-wrap gap-1 border-b border-border-subtle">
    {values.map((value, index) => <button key={value} type="button" role="tab" aria-selected={active === value} onClick={() => onSelect(value)} className="min-h-11 cursor-pointer border-b-2 px-3 text-sm font-medium text-ink-secondary aria-selected:border-accent aria-selected:text-ink focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent">{labels[index]}</button>)}
  </div>;
}

function SaveBar({ entries, dirty, onDiscard, es }: { entries: Map<HTMLFormElement, SaveEntry>; dirty: boolean; onDiscard: () => void; es: boolean }) {
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);
  if (!dirty) return null;
  const pending = [...entries.entries()].filter(([, entry]) => entry.dirty);
  const saving = pending.some(([, entry]) => entry.saving);
  return <>
    <div className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-50 border-t border-border-subtle bg-surface/95 px-3 py-3 shadow-lg backdrop-blur-md lg:bottom-0">
      <div className="mx-auto flex max-w-[760px] flex-wrap items-center justify-between gap-3">
        <span className="text-sm font-medium text-ink-secondary">{es ? "Cambios sin guardar" : "Alterações não salvas"}</span>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setConfirmDiscardOpen(true)} className="min-h-11 cursor-pointer px-3 text-sm font-medium text-ink-secondary hover:text-ink focus-visible:outline-2 focus-visible:outline-accent">{es ? "Descartar" : "Descartar"}</button>
          <button type="button" disabled={saving || pending.length === 0} onClick={() => pending.forEach(([form]) => form.requestSubmit())} className="min-h-11 cursor-pointer rounded-lg bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50">{saving ? (es ? "Guardando…" : "Salvando…") : es ? "Guardar" : "Salvar"}</button>
        </div>
      </div>
    </div>
    <ConfirmDialog
      open={confirmDiscardOpen}
      title={es ? "¿Descartar los cambios?" : "Descartar as alterações?"}
      description={es ? "Las modificaciones no guardadas se perderán." : "As modificações não salvas serão perdidas."}
      confirmLabel={es ? "Descartar" : "Descartar"}
      cancelLabel={es ? "Cancelar" : "Cancelar"}
      variant="warning"
      onCancel={() => setConfirmDiscardOpen(false)}
      onConfirm={() => {
        setConfirmDiscardOpen(false);
        onDiscard();
      }}
    />
  </>;
}

function SettingRow({ label, description, children }: { label: string; description?: string; children: ReactNode }) {
  return <div className="flex flex-col gap-2 border-b border-border-subtle py-3 last:border-b-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
    <div className="min-w-0"><p className="text-sm font-medium text-ink">{label}</p>{description && <p className="mt-0.5 text-sm text-ink-secondary">{description}</p>}</div>
    <div className="flex shrink-0 items-center gap-2">{children}</div>
  </div>;
}

function SecretInput({ es, ...props }: InputHTMLAttributes<HTMLInputElement> & { es: boolean }) {
  const [visible, setVisible] = useState(false);
  const { className, ...inputProps } = props;
  return <div className="relative">
    <input {...inputProps} type={visible ? "text" : "password"} className={`${className ?? field} pr-12`} />
    <button type="button" aria-label={visible ? (es ? "Ocultar" : "Ocultar") : (es ? "Mostrar" : "Mostrar")}
      title={visible ? (es ? "Ocultar" : "Ocultar") : (es ? "Mostrar" : "Mostrar")}
      onClick={() => setVisible((value) => !value)}
      className="absolute inset-y-0 right-1 grid min-h-11 min-w-11 cursor-pointer place-items-center rounded-lg text-ink-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-accent">
      {visible ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
    </button>
  </div>;
}

const venezuelanStates = [
  "Amazonas", "Anzoátegui", "Apure", "Aragua", "Barinas", "Bolívar", "Carabobo", "Cojedes", "Delta Amacuro",
  "Dependencias Federales", "Distrito Capital", "Falcón", "Guárico", "La Guaira", "Lara", "Mérida", "Miranda",
  "Monagas", "Nueva Esparta", "Portuguesa", "Sucre", "Táchira", "Trujillo", "Yaracuy", "Zulia",
];
const venezuelaAddressFields = [
  ["city", "Ciudad / Municipio"], ["sector", "Urbanización / Sector"], ["addressLine", "Dirección"], ["referencePoint", "Punto de referencia"],
] as const;
const emptyBrazilianAddress: BrazilianAddress = { postalCode: "", street: "", number: "", district: "", city: "", state: "" };
const emptyVenezuelanAddress: VenezuelanAddress = { state: "", city: "", sector: "", addressLine: "", referencePoint: "" };

const subscribeBrowserCountry = () => () => undefined;
function detectBrowserCountry(): CompanyCountry | undefined {
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const languages = navigator.languages?.length ? navigator.languages : [navigator.language];
  if (timezone === "America/Caracas" || languages.some((language) => /^es-VE$/i.test(language))) return "VE";
  if (languages.some((language) => /^pt(?:-|$)/i.test(language))
    || IANA_TIMEZONES.some((zone) => zone.value === timezone && zone.region === "BR")) return "BR";
  if (languages.some((language) => /^es(?:-|$)/i.test(language))) return "VE";
}

function maskBrazilianDocument(value: string, pattern: string) {
  const digits = stripNonDigits(value);
  let result = "";
  let index = 0;
  for (const character of pattern) {
    if (index === digits.length) break;
    result += character === "0" ? digits[index++] : character;
  }
  return result;
}

function CompanyPanel({ settings }: { settings: CompanySettings }) {
  const { session, refreshSession } = useSession();
  const { t, locale, setLocale } = useLocale();
  const es = locale === "es";
  const save = useSave();
  const detectedCountry = useSyncExternalStore(subscribeBrowserCountry, detectBrowserCountry, () => undefined);
  const savedCountry = settings.countryCodeConfigured ? settings.countryCode
    : detectedCountry ?? (session.company.timezone === "America/Caracas" ? "VE" : "BR");
  const [countryDraft, setCountryDraft] = useState<CompanyCountry>();
  const countryCode = countryDraft ?? savedCountry;
  const countryChanged = countryDraft !== undefined && countryDraft !== savedCountry;
  const [companyName, setCompanyName] = useState(session.company.companyName);
  const [ownerName, setOwnerName] = useState(session.name);
  const [avatarUrl, setAvatarUrl] = useState(session.company.avatarUrl ?? session.avatarUrl ?? null);
  const rawSessionPhone = session.phone ?? "";
  const storedPhoneCountry = ownerCountryCodes.find((code) => rawSessionPhone.startsWith(code))
    ?? (/^58\d{10}$/.test(rawSessionPhone) ? "+58" : /^55\d{10,11}$/.test(rawSessionPhone) ? "+55" : undefined);
  const [phoneCountryDraft, setPhoneCountry] = useState<PhoneCountryCode>();
  const phoneCountry = phoneCountryDraft ?? storedPhoneCountry ?? countryDefaults[countryCode].ddi;
  const [phoneDraft, setPhone] = useState<string>();
  const storedNationalPhone = stripNonDigits(rawSessionPhone).slice(storedPhoneCountry ? storedPhoneCountry.length - 1 : 0);
  const phone = phoneDraft ?? storedNationalPhone;
  const [documentDraft, setDocumentDraft] = useState<Partial<Record<CompanyCountry, CompanyDocuments>>>({});
  const storedDocumentsCountry = settings.documents?.countryCode ?? savedCountry;
  const documents = documentDraft[countryCode] ?? (countryCode === storedDocumentsCountry ? settings.documents ?? {} : {});
  const avatarChanged = avatarUrl !== (session.company.avatarUrl ?? session.avatarUrl ?? null);
  const phoneChanged = phone !== storedNationalPhone || phoneCountry !== (storedPhoneCountry ?? countryDefaults[savedCountry].ddi);
  const profileChanged = companyName !== session.company.companyName || ownerName !== session.name ||
    avatarChanged || phoneChanged;
  const [descriptionDraft, setDescriptionDraft] = useState<string>();
  const hasCompanyChanges = profileChanged || countryChanged || Boolean(documentDraft[countryCode]) || descriptionDraft !== undefined;

  function submitProfile(event: FormEvent) {
    event.preventDefault();
    void save.run(async () => {
      if (profileChanged && !isValidInternationalPhone(phoneCountry, phone)) throw new Error(t.errors.invalidPhone);
      const { timezone, currency, locale: nextLocale } = countryDefaults[countryCode];
      if (!settings.countryCodeConfigured || countryChanged || documentDraft[countryCode] || descriptionDraft !== undefined) {
        await saveCompanySettings(session.company.id, {
          countryCode,
          ...(countryChanged ? { region: { timezone, currency }, appearance: { locale: nextLocale } } : {}),
          ...(documentDraft[countryCode] ? { documents: { ...documents, countryCode } } : {}),
          ...(descriptionDraft !== undefined ? { description: descriptionDraft.trim() } : {}),
        });
        if (countryChanged) setLocale(nextLocale);
        setCountryDraft(undefined);
        setDocumentDraft({});
        setDescriptionDraft(undefined);
      }
      if (profileChanged) {
        await apiRequest("/me/profile", {
          method: "PATCH",
          body: {
            companyName: companyName.trim(),
            name: ownerName.trim(),
            phone: formatPhoneToE164(phoneCountry, phone),
            ...(avatarChanged ? { avatarUrl } : {}),
          },
        });
        setPhone(undefined);
        setPhoneCountry(undefined);
        await refreshSession();
      }
    });
  }

  return <>
    <Card title={es ? "Información de la empresa" : "Informações da empresa"}>
      <form onSubmit={submitProfile} className="space-y-5">
        <div className="sm:max-w-xs">
          <Field label="País">
            <select className={field} value={countryCode} onChange={(event) => {
              const next = event.target.value as CompanyCountry;
              setCountryDraft(next);
              setPhoneCountry(next === savedCountry ? undefined : countryDefaults[next].ddi);
            }}><option value="BR">Brasil</option><option value="VE">Venezuela</option></select>
          </Field>
        </div>
        <AvatarPicker id="settings-logo" value={avatarUrl} onChange={setAvatarUrl} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t.auth.companyNameLabel}><input className={field} required minLength={3} maxLength={100} value={companyName} onChange={(event) => setCompanyName(event.target.value)} /></Field>
          <Field label={es ? "Nombre completo del responsable" : "Nome completo do responsável"}><input className={field} required minLength={2} maxLength={80} value={ownerName} onChange={(event) => setOwnerName(event.target.value)} /></Field>
          <PhoneInput id="settings-owner-phone" label={es ? "WhatsApp del responsable" : "Celular / WhatsApp do responsável"} countries={ownerCountryCodes} countryCode={phoneCountry} value={phone} onCountryCodeChange={setPhoneCountry} onChange={setPhone} />
        </div>
        <fieldset className="space-y-3">
          <legend className="text-base font-bold text-ink">Documentos</legend>
          <p className="text-sm text-ink-secondary">{es ? "Opcionales. Se quedan aquí: el cliente no los ve." : "Opcionais. Ficam só aqui: o cliente não vê."}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            {(["personalDoc", "businessDoc"] as const).map((key) => {
              const personal = key === "personalDoc";
              const brazil = countryCode === "BR";
              const label = brazil ? (personal ? "CPF (opcional)" : "CNPJ (opcional)")
                : (personal ? "Cédula de Identidad / C.I. (opcional)" : "RIF (opcional)");
              const placeholder = brazil ? (personal ? "000.000.000-00" : "00.000.000/0000-00")
                : (personal ? "V-12.345.678" : "J-12345678-9");
              const mask = (value: string) => brazil ? maskBrazilianDocument(value, placeholder) : value;
              const currentValue = mask(documents[key] ?? "");
              return <Field key={key} label={label}>
                <input className={field} inputMode={brazil ? "numeric" : undefined} maxLength={brazil ? placeholder.length : 32}
                  value={currentValue} placeholder={placeholder}
                  onChange={(event) => {
                    const nextRaw = event.target.value;
                    if (!brazil) {
                      setDocumentDraft({ ...documentDraft, [countryCode]: { ...documents, [key]: nextRaw } });
                      return;
                    }
                    // Permite apagar com Backspace mesmo quando o cursor está sobre um separador da máscara (., -, /).
                    const currentDigits = stripNonDigits(currentValue);
                    let nextDigits = stripNonDigits(nextRaw);
                    if (nextRaw.length < currentValue.length && nextDigits === currentDigits && currentDigits.length > 0) {
                      const cursor = event.target.selectionStart ?? nextRaw.length;
                      const digitsBeforeCursor = stripNonDigits(nextRaw.slice(0, cursor)).length;
                      const removeIndex = Math.max(0, digitsBeforeCursor - 1);
                      nextDigits = currentDigits.slice(0, removeIndex) + currentDigits.slice(removeIndex + 1);
                    }
                    setDocumentDraft({ ...documentDraft, [countryCode]: { ...documents, [key]: mask(nextDigits) } });
                  }} />
              </Field>;
            })}
          </div>
        </fieldset>
        <Field label={es ? "Descripción de la barbería" : "Descrição da barbearia"}>
          <textarea aria-describedby="booking-description-help" className={field + " resize-y py-3"} rows={4} maxLength={1000}
            value={descriptionDraft ?? settings.description ?? ""} onChange={(event) => setDescriptionDraft(event.target.value)} />
        </Field>
        <p id="booking-description-help" className="-mt-3 text-sm text-ink-secondary">
          {es ? "Aparece en el enlace de reservas." : "Aparece no link de agendamento."}
        </p>
        <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
          <Button
            type="submit"
            disabled={!hasCompanyChanges || save.saving}
            className="min-h-11 bg-accent px-5 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-50"
          >
            {save.saving
              ? es ? "Guardando…" : "Salvando…"
              : es ? "Guardar cambios" : "Salvar alterações"}
          </Button>
        </div>
        <Save state={save} dirty={hasCompanyChanges} ready={settings.countryCodeConfigured !== undefined} />
      </form>
    </Card>
    <OwnerWhatsappProactiveCard defaultPhone={session.phone} />
    <CompanyAddressCard key={countryCode} countryCode={countryCode} settings={settings} disabled={countryChanged || save.saving} />
  </>;
}

function CompanyAddressCard({ countryCode, settings, disabled }: {
  countryCode: CompanyCountry; settings: CompanySettings; disabled: boolean;
}) {
  const { session } = useSession();
  const { locale, t } = useLocale();
  const es = locale === "es";
  const addressSave = useSave();
  const [address, setAddress] = useState<CompanyAddress | null>(null);
  const [editingAddress, setEditingAddress] = useState(false);
  const [postalNotice, setPostalNotice] = useState("");
  const [postalLoading, setPostalLoading] = useState(false);
  const postalRequest = useRef<AbortController | null>(null);
  const numberField = useRef<HTMLInputElement>(null);

  useEffect(() => () => postalRequest.current?.abort(), []);

  async function lookUpPostalCode(value: string) {
    postalRequest.current?.abort();
    setPostalNotice("");
    const cep = value.replace(/\D/g, "").slice(0, 8);
    setAddress((current) => current && "postalCode" in current ? { ...current, postalCode: cep } : current);
    setPostalLoading(cep.length === 8);
    if (cep.length !== 8) return;
    const request = new AbortController();
    postalRequest.current = request;
    setPostalNotice(es ? "Buscando dirección…" : "Buscando endereço…");
    try {
      const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`, { signal: AbortSignal.any([request.signal, AbortSignal.timeout(8000)]) });
      if (!response.ok) throw new Error();
      const data = await response.json() as { erro?: boolean | string; logradouro?: string; bairro?: string; localidade?: string; uf?: string };
      if (request.signal.aborted) return;
      if (data.erro === true || data.erro === "true") {
        setPostalNotice(es ? "Código postal no encontrado." : "CEP não encontrado.");
        return;
      }
      setAddress((current) => current && "postalCode" in current && current.postalCode === cep ? {
        ...current, street: data.logradouro || current.street, district: data.bairro || current.district,
        city: data.localidade || current.city, state: data.uf || current.state,
      } : current);
      setPostalNotice("");
      numberField.current?.focus();
    } catch {
      if (!request.signal.aborted) setPostalNotice(es ? "No fue posible consultar el código postal." : "Não foi possível consultar o CEP.");
    } finally {
      if (!request.signal.aborted) setPostalLoading(false);
    }
  }
  const addressLabels = es ? ["Código postal", "Calle", "Número", "Barrio", "Ciudad", "Estado"] : ["CEP", "Rua", "Número", "Bairro", "Cidade", "Estado"];

  return <Card title={es ? "Dirección" : "Endereço"}>
    <p className="text-sm text-ink-secondary">{formatCompanyAddress(settings.address) || (es ? "Sin dirección registrada" : "Sem endereço cadastrado")}</p>
    {editingAddress && address ? <form className="space-y-4" onSubmit={(event) => {
      event.preventDefault();
      void addressSave.run(async () => {
        await saveCompanySettings(session.company.id, { address });
        setEditingAddress(false);
      });
    }}>
      <div data-motion="fade" className="grid gap-3 sm:grid-cols-2">
        {"postalCode" in address ? addressFields.map((key, index) => <Field key={key} label={addressLabels[index]}>
          <input className={field} value={address[key]} maxLength={key === "postalCode" ? 9 : 120} required={key === "street" || key === "city"}
            ref={key === "number" ? numberField : undefined} inputMode={key === "postalCode" ? "numeric" : undefined}
            onChange={(event) => key === "postalCode" ? void lookUpPostalCode(event.target.value) :
              setAddress({ ...address, [key]: event.target.value })} />
        </Field>) : <>
          <Field label="Estado"><select className={field} required value={address.state}
            onChange={(event) => setAddress({ ...address, state: event.target.value })}>
            <option value="">{es ? "Selecciona el estado" : "Selecione o estado"}</option>
            {address.state && !venezuelanStates.includes(address.state) && <option>{address.state}</option>}
            {venezuelanStates.map((state) => <option key={state}>{state}</option>)}
          </select></Field>
          {venezuelaAddressFields.map(([key, label]) => <Field key={key} label={label}>
            <input className={field} value={address[key]} maxLength={120} required={key === "city" || key === "addressLine"}
              onChange={(event) => setAddress({ ...address, [key]: event.target.value })} />
          </Field>)}
        </>}
      </div>
      {disabled && <p className="text-sm text-ink-secondary">{es ? "Guarda el país antes de guardar la dirección." : "Salve o país antes de salvar o endereço."}</p>}
      {postalNotice && <p role="status" className="text-sm text-ink-secondary">{postalNotice}</p>}
      <div className="flex flex-wrap gap-3"><Save state={addressSave} disabled={postalLoading || disabled} /><Button type="button" variant="outline" onClick={() => { postalRequest.current?.abort(); setPostalLoading(false); setPostalNotice(""); setEditingAddress(false); }}>{t.common.cancel}</Button></div>
    </form> : <Button variant="outline" onClick={() => {
      const saved = settings.address;
      setAddress(countryCode === "VE"
        ? saved && "addressLine" in saved ? saved : emptyVenezuelanAddress
        : saved && "postalCode" in saved ? saved : emptyBrazilianAddress);
      setEditingAddress(true);
    }}>{es ? "Editar dirección" : "Editar endereço"}</Button>}
  </Card>;
}

interface RulesSelectOption {
  value: string;
  label: string;
}

// Seletor customizado controlado para substituir os <select> nativos problemáticos
// na aba Agendamento online > Regras, com suporte completo a Light Mode e Dark Mode.
function RulesSelect({
  value,
  options,
  disabled = false,
  onChange,
  ariaLabel,
}: {
  value: string;
  options: RulesSelectOption[];
  disabled?: boolean;
  onChange: (nextValue: string) => void;
  ariaLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const selectedOption = options.find((option) => option.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => {
          if (!disabled) setOpen((current) => !current);
        }}
        className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-border-strong bg-surface px-3.5 py-2 text-left text-sm font-medium text-ink shadow-xs transition-colors hover:border-accent/60 focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:bg-subtle disabled:opacity-50 dark:bg-slate-900/80 ${
          open ? "border-accent ring-2 ring-accent/20" : ""
        }`}
      >
        <span className="truncate">{selectedOption?.label ?? ""}</span>
        <ChevronDown className={`size-4 shrink-0 text-ink-muted transition-transform ${open ? "rotate-180 text-accent" : ""}`} aria-hidden="true" />
      </button>

      {open && !disabled && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          className="absolute left-0 right-0 top-[calc(100%+6px)] z-40 max-h-60 overflow-y-auto rounded-xl border border-border-strong bg-surface p-1 shadow-xl dark:border-slate-700 dark:bg-slate-900"
        >
          {options.map((option) => {
            const isSelected = option.value === value;
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onChange(option.value);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                  isSelected
                    ? "bg-accent/12 font-semibold text-accent dark:bg-accent/20"
                    : "text-ink hover:bg-subtle dark:hover:bg-slate-800"
                }`}
              >
                <span className="truncate">{option.label}</span>
                {isSelected && <Check className="size-4 shrink-0 text-accent" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function AgendaPanel({ publicLink = false, tab = "link" }: { publicLink?: boolean; tab?: "link" | "rules" }) {
  const { session } = useSession();
  const { settings } = useCompanySettings(session.company.id, undefined, true, true);
  const { locale, t } = useLocale();
  const es = locale === "es";
  const linkTab = publicLink && tab === "link";
  const save = useSave();
  const [draft, setDraft] = useState<Partial<Pick<CompanySettings,
    "slug" | "agendaInterval" | "bookingInterval" | "leadTime" | "maxAdvanceBookingDays" | "allowClientCancel" |
    "cancelLeadTime" | "allowClientConfirm" | "allowClientReschedule" | "maxActiveBookingsPerClient" |
    "newBookingCancelsPrevious">>>({});
  const [linkStatus, setLinkStatus] = useState("");
  const [qr, setQr] = useState("");
  // Usa o slug amigável do Portal Público com fallback seguro para a rota legada /book/[companyId] caso ainda não carregado.
  const activeSlug = settings.slug?.trim();
  const path = activeSlug ? `/${encodeURIComponent(activeSlug)}` : `/book/${session.company.id}`;
  const url = typeof window === "undefined" ? path : new URL(path, window.location.origin).href;
  const originPrefix = typeof window === "undefined" ? "/" : `${window.location.origin}/`;
  const minutes = (value: number) => `${value} min`;
  const [prevQrUrl, setPrevQrUrl] = useState(url);
  if (url !== prevQrUrl) {
    setPrevQrUrl(url);
    if (qr) setQr("");
  }

  const values = { ...settings, ...draft };
  const selectClass = field + " cursor-pointer disabled:cursor-not-allowed disabled:bg-subtle disabled:opacity-50";
  const duration = (value: number) => value >= 60 && value % 60 === 0 ? `${value / 60} h` : minutes(value);
  const noRestriction = es ? "Sin restricción" : "Sem restrição";
  const cancelLeadTime = values.cancelLeadTime ?? values.leadTime;
  const cancelOptions = [...new Set([...leadTimes, cancelLeadTime])].sort((a, b) => a - b);

  function toggle(key: "allowClientCancel" | "allowClientConfirm" | "allowClientReschedule" | "newBookingCancelsPrevious", label: string) {
    return <SettingRow label={label}>
      <input type="checkbox" role="switch" aria-label={label} className="settings-switch shrink-0"
        checked={values[key]} onChange={(event) => setDraft((previous) => ({ ...previous, [key]: event.target.checked }))} />
    </SettingRow>;
  }

  function limit(key: "maxAdvanceBookingDays" | "maxActiveBookingsPerClient", label: string, options: number[]) {
    const current = values[key];
    const choices = current === null || options.includes(current) ? options : [...options, current].sort((a, b) => a - b);
    const selectOptions: RulesSelectOption[] = [
      { value: "", label: es ? "Sin límite" : "Sem limite" },
      ...choices.map((value) => ({ value: String(value), label: String(value) })),
    ];
    return <Field label={label}>
      <RulesSelect
        ariaLabel={label}
        value={current === null ? "" : String(current)}
        options={selectOptions}
        onChange={(next) => setDraft((previous) => ({ ...previous, [key]: next ? Number(next) : null }))}
      />
    </Field>;
  }

  return <><form className="space-y-4" onSubmit={(event) => {
    event.preventDefault();
    const payload = { ...draft };
    if (typeof payload.slug === "string") {
      payload.slug = payload.slug.trim();
    }
    void save.run(async () => { await saveCompanySettings(session.company.id, payload); setDraft({}); });
  }}>
    {linkTab && <>
      <Card title={es ? "Dirección del Portal Público" : "Endereço do Portal Público"}>
        <Field label={es ? "Slug personalizado" : "Slug personalizado"}>
          <div className="flex items-center overflow-hidden rounded-xl border border-border-strong bg-surface focus-within:border-accent">
            <span className="shrink-0 bg-subtle px-3 py-2.5 text-xs font-mono text-ink-muted select-none">{originPrefix}</span>
            <input
              type="text"
              value={values.slug ?? ""}
              minLength={2}
              maxLength={100}
              placeholder={es ? "mi-barberia" : "minha-barbearia"}
              className="min-h-11 w-full min-w-0 bg-transparent px-3 text-sm font-mono text-ink outline-none"
              onChange={(event) => setDraft({ ...draft, slug: event.target.value })}
            />
          </div>
          <p className="text-xs text-ink-muted">
            {es ? "Usa letras minúsculas, números y guiones. Se normaliza automáticamente al guardar." : "Use letras minúsculas, números e hífens. O endereço é normalizado automaticamente ao salvar."}
          </p>
        </Field>
        <section aria-label={es ? "Enlace público y código QR" : "Link público e QR Code"} className="space-y-3 border-t border-border-subtle pt-4">
          <Link href={path} target="_blank" rel="noopener noreferrer" className="block break-all text-sm text-accent underline">{url}</Link>
          <div className="flex flex-wrap gap-2">
            <Button type="button" className="cursor-pointer" variant="outline" onClick={async () => {
              try { await navigator.clipboard.writeText(url); setLinkStatus(t.common.copied); }
              catch { setLinkStatus(es ? "Selecciona y copia el enlace." : "Selecione e copie o link."); }
            }}><Copy className="size-4" />{es ? "Copiar enlace" : "Copiar link"}</Button>
            <Button type="button" className="cursor-pointer" variant="outline" onClick={async () => {
              if (qr) { setQr(""); return; }
              try { const { toDataURL } = await import("qrcode"); setQr(await toDataURL(url, { width: 320, margin: 4, errorCorrectionLevel: "M" })); }
              catch { setLinkStatus(es ? "No se pudo generar el código QR." : "Não foi possível gerar o QR Code."); }
            }}><QrCode className="size-4" />{qr ? (es ? "Ocultar código QR" : "Ocultar QR Code") : (es ? "Ver código QR" : "Visualizar QR Code")}</Button>
          </div>
          {linkStatus && <p role="status" className="text-sm text-ink-secondary">{linkStatus}</p>}
          {qr && <div className="space-y-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qr} alt={es ? "Código QR del enlace de reservas" : "QR Code do link de agendamento"} width={200} height={200} className="rounded-xl" />
            <a className="text-sm font-semibold text-accent underline" download="atelier-agenda-agendamento.png" href={qr}>{es ? "Descargar PNG" : "Baixar PNG"}</a>
          </div>}
        </section>
        <Save state={save} dirty={Object.keys(draft).length > 0} />
      </Card>
    </>}
    {publicLink && tab === "rules" && <>
      <Card title={es ? "Disponibilidad de reservas" : "Disponibilidade do agendamento"}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={es ? "Intervalo entre horarios" : "Intervalo entre horários"}>
            <RulesSelect
              ariaLabel={es ? "Intervalo entre horarios" : "Intervalo entre horários"}
              value={String(values.bookingInterval)}
              options={bookingIntervals.map((value) => ({
                value: String(value),
                label: value ? minutes(value) : es ? "Seguir la agenda" : "Seguir a Agenda",
              }))}
              onChange={(next) => setDraft((previous) => ({ ...previous, bookingInterval: Number(next) as CompanySettings["bookingInterval"] }))}
            />
          </Field>
          {limit("maxAdvanceBookingDays", es ? "Días de antelación máximos" : "Dias de antecedência máxima", [7, 14, 30, 60, 90, 180, 365])}
          <Field label={es ? "Anticipación mínima para reservar" : "Antecedência mínima para agendar"}>
            <RulesSelect
              ariaLabel={es ? "Anticipación mínima para reservar" : "Antecedência mínima para agendar"}
              value={String(values.leadTime)}
              options={leadTimes.map((value) => ({
                value: String(value),
                label: value ? duration(value) : noRestriction,
              }))}
              onChange={(next) => setDraft((previous) => ({ ...previous, leadTime: Number(next) as CompanySettings["leadTime"] }))}
            />
          </Field>
        </div>
      </Card>
      <Card title={es ? "Acciones del cliente" : "Ações do cliente"}>
        {toggle("allowClientCancel", es ? "Permitir cancelar la reserva" : "Permitir cancelar agendamento")}
        <div className="sm:max-w-sm">
          <Field label={es ? "Plazo para cancelar" : "Prazo para cancelar"}>
            <RulesSelect
              ariaLabel={es ? "Plazo para cancelar" : "Prazo para cancelar"}
              value={String(cancelLeadTime)}
              disabled={!values.allowClientCancel}
              options={cancelOptions.map((value) => ({
                value: String(value),
                label: value ? duration(value) : noRestriction,
              }))}
              onChange={(next) => setDraft((previous) => ({ ...previous, cancelLeadTime: Number(next) }))}
            />
          </Field>
        </div>
        {toggle("allowClientConfirm", es ? "Permitir confirmar la reserva" : "Permitir confirmar agendamento")}
        {toggle("allowClientReschedule", es ? "Permitir reprogramar la reserva" : "Permitir reagendar")}
      </Card>
      <Card title={es ? "Límites de reserva" : "Limites de agendamento"}>
        <div className="sm:max-w-sm">{limit("maxActiveBookingsPerClient", es ? "Máximo de reservas activas por cliente" : "Máximo de agendamentos ativos por cliente", [1, 2, 3, 4, 5, 10])}</div>
        {toggle("newBookingCancelsPrevious", es ? "Una nueva reserva cancela la anterior" : "Novo agendamento cancela o anterior")}
      </Card>
      <Save state={save} dirty={Object.keys(draft).length > 0} />
    </>}
  </form>
  </>;
}

function PackagesPanel() {
  const { session } = useSession();
  const { settings } = useCompanySettings(session.company.id, undefined, true, true);
  const { locale } = useLocale();
  const es = locale === "es";
  const save = useSave();
  const [draft, setDraft] = useState<Partial<NonNullable<CompanySettings["packageSales"]>>>({});
  const current = { ...(settings.packageSales ?? { enabled: true, notes: "" }), ...draft };
  return <Card title={es ? "Venta de paquetes" : "Venda de Pacotes"}>
    <form className="space-y-4" onSubmit={(event) => {
      event.preventDefault();
      void save.run(async () => { await saveCompanySettings(session.company.id, { packageSales: current }); setDraft({}); });
    }}>
      <SettingRow label={es ? "Permitir nuevas ventas de paquetes" : "Permitir novas vendas de pacotes"}>
        <input className="settings-switch" type="checkbox" role="switch" aria-label={es ? "Permitir nuevas ventas de paquetes" : "Permitir novas vendas de pacotes"} checked={current.enabled}
          onChange={(event) => setDraft({ ...draft, enabled: event.target.checked })} />
      </SettingRow>
      <Field label={es ? "Observaciones internas" : "Observações internas"}>
        <textarea className={field + " py-2"} rows={3} maxLength={1000} value={current.notes}
          onChange={(event) => setDraft({ ...draft, notes: event.target.value })} />
      </Field>
      <Save state={save} dirty={Object.keys(draft).length > 0} />
    </form>
    <Link className="inline-block text-sm font-semibold text-ink underline" href="/owner/services/packages">
      {es ? "Gestionar paquetes de servicios" : "Gerenciar pacotes de serviços"}
    </Link>
  </Card>;
}

function RegionPanel() {
  const { session, refreshSession } = useSession();
  const { t } = useLocale();
  const timezoneSave = useSave();
  const currencySave = useSave();
  const [timezone, setTimezone] = useState(session.company.timezone);
  const [currency, setCurrency] = useState<Currency>(session.company.currency);
  return <>
    <Card title={t.auth.timezoneLabel}>
      <form className="space-y-4" onSubmit={(event) => {
        event.preventDefault();
        void timezoneSave.run(async () => {
          await apiRequest("/companies/me/timezone", { method: "PATCH", body: { timezone } });
          await refreshSession();
        });
      }}>
        <Field label={t.common.timezone}><select className={field} value={timezone} onChange={(event) => setTimezone(event.target.value)}>
          {!IANA_TIMEZONES.some((zone) => zone.value === timezone) && <option value={timezone}>{timezone}</option>}
          {IANA_TIMEZONES.map((zone) => <option key={zone.value} value={zone.value}>{zone.label}</option>)}
        </select></Field>
        <Save state={timezoneSave} dirty={timezone !== session.company.timezone} />
      </form>
    </Card>
    <Card title={t.finance.baseCurrency}>
      <p className="text-sm text-ink-secondary">{t.finance.baseCurrencyHelp}</p>
      <form className="space-y-4" onSubmit={(event) => {
        event.preventDefault();
        void currencySave.run(async () => {
          await apiRequest("/companies/me/currency", { method: "PATCH", body: { currency } });
          await refreshSession();
        });
      }}>
        <Field label={t.dashboard.currency}><select className={field} value={currency} onChange={(event) => setCurrency(event.target.value as Currency)}>
          <option value="BRL">BRL · R$</option><option value="USD">USD · $</option><option value="VES">VES · Bs.</option>
        </select></Field>
        <Save state={currencySave} dirty={currency !== session.company.currency} />
      </form>
    </Card>
  </>;
}

function SecurityPanel() {
  const { t, locale } = useLocale();
  const es = locale === "es";
  const save = useSave();
  const pinSave = useSave();
  const [hasPin, setHasPin] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    void apiRequest<{ hasPin: boolean }>("/companies/me/security/pin")
      .then((res) => {
        if (active) setHasPin(Boolean(res?.hasPin));
      })
      .catch(() => {
        if (active) setHasPin(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return <div className="space-y-6">
    <Card title={t.collaborator.securityTitle}>
      <p id="settings-password-hint" className="text-sm text-ink-secondary">{t.auth.passwordHint}</p>
      <form className="space-y-4" onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const fields = new FormData(form);
        const currentPassword = String(fields.get("currentPassword"));
        const newPassword = String(fields.get("newPassword"));
        void save.run(async () => {
          if (!validNewPassword(newPassword)) throw new Error(t.auth.passwordHint);
          if (newPassword !== fields.get("confirmation")) throw new Error(es ? "Las contraseñas no coinciden." : "As senhas não coincidem.");
          await apiRequest("/me/password", { method: "PATCH", body: { currentPassword, newPassword } });
          form.reset();
        });
      }}>
        <Field label={t.common.currentPassword}><SecretInput es={es} name="currentPassword" autoComplete="current-password" required /></Field>
        <Field label={t.common.newPassword}><SecretInput es={es} name="newPassword" aria-describedby="settings-password-hint" autoComplete="new-password" minLength={6} maxLength={15} required /></Field>
        <Field label={es ? "Confirmar nueva contraseña" : "Confirmar nova senha"}><SecretInput es={es} name="confirmation" autoComplete="new-password" minLength={6} maxLength={15} required /></Field>
        <Save state={save} />
      </form>
      <PasswordRecovery />
    </Card>

    {/* PIN numérico (4 a 6 dígitos) do Dono para reabertura controlada de comandas finalizadas */}
    <Card title={es ? "PIN de Autorización del Dueño" : "PIN de Autorização do Dono"}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p id="settings-pin-hint" className="text-sm text-ink-secondary">
          {es
            ? "Define un PIN numérico de 4 a 6 dígitos para autorizar la reapertura y edición de comandas cerradas/pagadas."
            : "Defina um PIN numérico de 4 a 6 dígitos para autorizar a reabertura e edição de comandas fechadas/pagas."}
        </p>
        {hasPin !== null && (
          <StatusDot tone={hasPin ? "success" : "neutral"} label={hasPin ? "PIN configurado" : es ? "PIN no configurado" : "PIN não configurado"} />
        )}
      </div>

      <form
        className="space-y-4"
        autoComplete="off"
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const fields = new FormData(form);
          const currentPassword = String(fields.get("pinCurrentPassword") ?? "");
          const pin = String(fields.get("ownerPin") ?? "").trim();
          const pinConfirmation = String(fields.get("ownerPinConfirmation") ?? "").trim();

          void pinSave.run(async () => {
            if (!/^\d{4,6}$/.test(pin)) {
              throw new Error(
                es
                  ? "El PIN debe contener entre 4 y 6 dígitos numéricos."
                  : "O PIN deve conter entre 4 e 6 dígitos numéricos.",
              );
            }
            if (pin !== pinConfirmation) {
              throw new Error(es ? "Los PIN no coinciden." : "Os PINs não coincidem.");
            }
            try {
              await apiRequest("/companies/me/security/pin", {
                method: "PATCH",
                body: { currentPassword, pin },
              });
              setHasPin(true);
              form.reset();
            } catch (err) {
              if (err instanceof ApiError && err.message === "INVALID_CURRENT_PASSWORD") {
                throw new Error(es ? "Contraseña actual incorrecta." : "Senha atual incorreta.");
              }
              throw err;
            }
          });
        }}
      >
        <Field label={t.common.currentPassword}>
          <SecretInput
            es={es}
            name="pinCurrentPassword"
            autoComplete="current-password"
            required
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={hasPin ? (es ? "Nuevo PIN (4 a 6 dígitos)" : "Novo PIN (4 a 6 dígitos)") : (es ? "PIN del Dueño (4 a 6 dígitos)" : "PIN do Dono (4 a 6 dígitos)")}>
            <SecretInput
              es={es}
              name="ownerPin"
              inputMode="numeric"
              pattern="\d{4,6}"
              minLength={4}
              maxLength={6}
              autoComplete="off"
              aria-describedby="settings-pin-hint"
              required
            />
          </Field>
          <Field label={es ? "Confirmar PIN" : "Confirmar PIN"}>
            <SecretInput
              es={es}
              name="ownerPinConfirmation"
              inputMode="numeric"
              pattern="\d{4,6}"
              minLength={4}
              maxLength={6}
              autoComplete="off"
              required
            />
          </Field>
        </div>
        <Save state={pinSave} />
      </form>
    </Card>
  </div>;
}

const appearanceQueue = new Map<string, Promise<void>>();

function persistAppearance(companyId: string, appearance: OwnerAppearance) {
  const previous = appearanceQueue.get(companyId) ?? Promise.resolve();
  const task = previous.catch(() => undefined).then(async () => {
    await apiRequest("/companies/me/settings/appearance", { method: "PATCH", body: appearance });
  });
  appearanceQueue.set(companyId, task);
  void task.finally(() => {
    if (appearanceQueue.get(companyId) === task) appearanceQueue.delete(companyId);
  }).catch(() => undefined);
  return task;
}

function AppearancePanel() {
  const { t, locale, setLocale } = useLocale();
  const { mode, palette, setMode, setPalette } = useTheme();
  const es = locale === "es";
  const { session } = useSession();
  const appearanceRef = useRef<OwnerAppearance | null>(null);
  const sequence = useRef(0);
  const [status, setStatus] = useState<"saving" | "saved" | "error">();

  function update(patch: Partial<OwnerAppearance>) {
    const appearance = { ...(appearanceRef.current ?? { mode, locale, palette }), ...patch };
    appearanceRef.current = appearance;
    setMode(appearance.mode);
    setPalette(appearance.palette);
    setLocale(appearance.locale);
    applyDashboardTheme(appearance.mode, appearance.palette);
    setStatus("saving");
    const current = ++sequence.current;
    void persistAppearance(session.company.id, appearance).then(() => {
      if (current === sequence.current) setStatus("saved");
    }).catch(() => {
      if (current === sequence.current) setStatus("error");
    });
  }

  return <Card title={es ? "Tema y apariencia" : "Tema & Aparência"}>
    <div className="space-y-5">
      <Options label={es ? "Modo del sistema" : "Modo do sistema"} values={["light", "dark"] as const} value={mode} onChange={(mode) => update({ mode })}
        render={(value) => value === "light" ? "Claro" : es ? "Oscuro" : "Escuro"} />
      <Options label={t.common.languageLabel} values={["pt-BR", "es"] as const} value={locale} onChange={(locale) => update({ locale })}
        render={(value) => value === "pt-BR" ? "Português (PT-BR)" : "Español (ES)"} />
      <PaletteSelector mode={mode} palette={palette} onChange={(palette) => update({ palette })} label={t.theme.paletteLabel} es={es} />
      <NotificationSoundSettings es={es} />
      <div aria-live="polite" className="text-sm text-ink-secondary">
        {status === "saving" && t.common.saving}
        {status === "saved" && (es ? "Cambios guardados." : "Alterações salvas.")}
        {status === "error" && <>
          <p>{es ? "Tema aplicado en este dispositivo. La sincronización falló." : "Tema aplicado neste dispositivo. A sincronização falhou."}</p>
          <Button type="button" variant="outline" className="mt-2 min-h-11" onClick={() => update({})}>{es ? "Reintentar" : "Tentar novamente"}</Button>
        </>}
      </div>
    </div>
  </Card>;
}

function NotificationSoundSettings({ es }: { es: boolean }) {
  const subscribe = useCallback((callback: () => void) => {
    window.addEventListener("storage", callback);
    window.addEventListener(NOTIFICATION_SOUND_CHANGE_EVENT, callback);
    return () => {
      window.removeEventListener("storage", callback);
      window.removeEventListener(NOTIFICATION_SOUND_CHANGE_EVENT, callback);
    };
  }, []);
  const enabled = useSyncExternalStore(subscribe, readNotificationSoundEnabled, () => true);
  const volume = useSyncExternalStore(subscribe, readNotificationSoundVolume, () => 60);
  const update = (nextEnabled: boolean, nextVolume: number) => setNotificationSoundPreferences(nextEnabled, nextVolume);

  return <section className="space-y-3 border-t border-border-subtle pt-4">
    <h3 className="text-base font-semibold text-ink">{es ? "Notificaciones" : "Notificações"}</h3>
    <label className="flex min-h-12 cursor-pointer items-center justify-between gap-4">
      <span className="text-sm font-medium text-ink">{es ? "Sonido de notificaciones" : "Som de notificações"}</span>
      <span className="flex items-center gap-2 text-xs text-ink-secondary">
        <span>{enabled ? (es ? "Activado" : "Ativado") : (es ? "Desactivado" : "Desligado")}</span>
        <input type="checkbox" role="switch" checked={enabled} onChange={(event) => update(event.target.checked, volume)} className="settings-switch" />
      </span>
    </label>
    <label className="flex flex-wrap items-center gap-3 text-sm text-ink">
      <span className="min-w-24">{es ? "Volumen" : "Volume"}</span>
      <input aria-label={es ? "Volumen del sonido" : "Volume do som"} type="range" min={0} max={100} value={volume} onChange={(event) => update(enabled, Number(event.target.value))} className="min-w-32 flex-1 accent-accent" />
      <output className="w-10 text-right text-sm tabular-nums text-ink-secondary">{volume}%</output>
    </label>
    <button type="button" onClick={() => { initializeNotificationAudio(); testNotificationSound(volume); }} className="min-h-11 cursor-pointer rounded-xl border border-border-subtle px-4 text-sm font-medium text-ink hover:bg-subtle focus-visible:outline-2 focus-visible:outline-accent">{es ? "Probar sonido" : "Testar som"}</button>
    <p className="text-xs text-ink-muted">{es ? "El sonido solo se reproduce después de interactuar con la página (regla del navegador)." : "O som só toca depois que você interage com a página (regra do navegador)."}</p>
  </section>;
}

const paletteLabels: Record<ThemePalette, { pt: string; es: string }> = {
  indigo: { pt: "Índigo", es: "Índigo" },
  royal: { pt: "Azul Royal", es: "Azul Royal" },
  ocean: { pt: "Oceano", es: "Océano" },
  emerald: { pt: "Esmeralda", es: "Esmeralda" },
  amber: { pt: "Âmbar", es: "Ámbar" },
  ruby: { pt: "Rubi", es: "Rubí" },
  violet: { pt: "Violeta", es: "Violeta" },
  graphite: { pt: "Grafite", es: "Grafito" },
};

function PaletteSelector({ mode, palette, onChange, label, es }: {
  mode: "light" | "dark";
  palette: ThemePalette;
  onChange: (palette: ThemePalette) => void;
  label: string;
  es: boolean;
}) {
  const [hovered, setHovered] = useState<ThemePalette | null>(null);
  const previewId = hovered ?? palette;
  const preview = THEME_PALETTES.find((option) => option.id === previewId) ?? THEME_PALETTES[0];
  const previewColor = mode === "dark" ? preview.swatchDark : preview.swatchLight;

  return <div className="space-y-3">
    <p className="text-sm font-medium text-ink">{label}</p>
    <div className="grid grid-cols-4 gap-x-3 gap-y-4 sm:grid-cols-8" role="group" aria-label={label}>
      {THEME_PALETTES.map((option) => {
        const selected = palette === option.id;
        const color = mode === "dark" ? option.swatchDark : option.swatchLight;
        return <button key={option.id} type="button" aria-pressed={selected}
          onMouseEnter={() => setHovered(option.id)} onMouseLeave={() => setHovered(null)}
          onFocus={() => setHovered(option.id)} onBlur={() => setHovered(null)} onClick={() => onChange(option.id)}
          className="group flex min-h-11 cursor-pointer flex-col items-center gap-1.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
          <span className={`relative grid size-8 place-items-center rounded-full border-2 ${selected ? "border-accent ring-2 ring-accent/20 ring-offset-2 ring-offset-surface" : "border-transparent"}`} style={{ backgroundColor: color }}>
            {selected && <Check className="size-4 text-white drop-shadow" aria-hidden="true" />}
          </span>
          <span className="text-xs font-medium text-ink-secondary">{es ? paletteLabels[option.id].es : paletteLabels[option.id].pt}</span>
        </button>;
      })}
    </div>
    <div className="rounded-xl border border-border-subtle bg-surface p-3" aria-label={es ? "Vista previa del tema" : "Prévia do tema"}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex min-h-9 items-center rounded-lg px-3 text-xs font-semibold" style={{ backgroundColor: previewColor, color: mode === "dark" ? "#09090B" : "#FFFFFF" }}>{es ? "Primario" : "Primário"}</span>
        <span className="rounded-full border border-border-subtle px-2.5 py-1 text-xs text-ink-secondary">{es ? "Etiqueta" : "Chip"}</span>
        <span className="flex min-w-32 flex-1 items-center gap-2 rounded-lg bg-canvas px-2.5 py-2 text-xs text-ink-secondary"><span className="size-2 rounded-full" style={{ backgroundColor: previewColor }} />{es ? "Elemento de lista" : "Linha da lista"}</span>
      </div>
      <div className="mt-3 flex h-8 items-end gap-1.5 border-b border-border-subtle px-1">
        {[40, 66, 50, 85, 61, 100, 73].map((height, index) => <span key={index} className="w-4 rounded-t-sm" style={{ height: `${height}%`, backgroundColor: previewColor, opacity: 0.4 + index * 0.08 }} />)}
      </div>
    </div>
  </div>;
}

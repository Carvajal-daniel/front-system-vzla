"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { FormEvent, InputHTMLAttributes, ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Building2, CalendarClock, Users, KeyRound, Palette, Copy, QrCode, Bell, Package, Link2, Check, Eye, EyeOff, Bot, Crown } from "lucide-react";
import { toast } from "sonner";
import { ApiError, apiRequest } from "@/lib/api-client";
import { companyWeekday } from "@/lib/agenda";
import { clientFieldOptions, countryDefaults, selectedClientFields, addressFields, agendaIntervals, bookingIntervals, formatCompanyAddress, leadTimes, type BrazilianAddress, type VenezuelanAddress, type CompanyAddress, type CompanyCountry, type CompanyDocuments, type CompanySettings, type OwnerAppearance, type ReminderSettings } from "@/lib/company-settings";
import { DEFAULT_CUSTOM_REMINDER_MESSAGES, REMINDER_VARIABLES, renderReminderMessage } from "@/lib/reminder-templates";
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
import { PhoneInput } from "@/components/ui/phone-input";
import { PasswordRecovery, validNewPassword } from "@/components/ui/password-recovery";
import { CompanyRating } from "@/components/ui/company-rating";
import { StatusDot } from "@/components/ui/status-badge";
import { initializeNotificationAudio, NOTIFICATION_SOUND_CHANGE_EVENT, readNotificationSoundEnabled, readNotificationSoundVolume, setNotificationSoundPreferences, testNotificationSound } from "@/lib/notification-sound";
import { OnlinePaymentSettingsPanel } from "./online-payment-settings";
import { SatisfactionSettings } from "./satisfaction-settings";

const settingsAreas = [
  { id: "company", pt: "Empresa", es: "Empresa", description: "Dados, endereço, fuso horário e moeda", descriptionEs: "Datos, dirección, zona horaria y moneda", Icon: Building2 },
  { id: "hours", pt: "Horários", es: "Horarios", description: "Dias de funcionamento e intervalos", descriptionEs: "Días de atención e intervalos", Icon: CalendarClock },
  { id: "online", pt: "Agendamento online", es: "Reservas en línea", description: "Link, regras e pagamento online", descriptionEs: "Enlace, reglas y pago en línea", Icon: Link2 },
  { id: "clients", pt: "Clientes e avaliações", es: "Clientes y evaluaciones", description: "Dados de clientes e pesquisa de satisfação", descriptionEs: "Datos de clientes y encuesta de satisfacción", Icon: Users },
  { id: "communication", pt: "Comunicação", es: "Comunicación", description: "Lembretes enviados aos clientes", descriptionEs: "Recordatorios enviados a clientes", Icon: Bell },
  { id: "packages", pt: "Pacotes", es: "Paquetes", description: "Disponibilidade para vender pacotes", descriptionEs: "Disponibilidad para vender paquetes", Icon: Package },
  { id: "security", pt: "Segurança", es: "Seguridad", description: "Senha e PIN de autorização", descriptionEs: "Contraseña y PIN de autorización", Icon: KeyRound },
  { id: "appearance", pt: "Aparência", es: "Apariencia", description: "Tema, idioma, paleta e notificações", descriptionEs: "Tema, idioma, paleta y notificaciones", Icon: Palette },
] as const;
type SettingsAreaId = (typeof settingsAreas)[number]["id"];
const settingsNavigationGroups = [
  { pt: "Negócio", es: "Negocio", areaIds: ["company", "hours", "online"], links: [] },
  { pt: "Relacionamento", es: "Relación", areaIds: ["clients", "communication", "packages"], links: [
    { pt: "WhatsApp & IA", es: "WhatsApp e IA", href: "/owner/settings/whatsapp", Icon: Bot },
  ] },
  { pt: "Conta", es: "Cuenta", areaIds: ["security", "appearance"], links: [
    { pt: "Meu plano", es: "Mi plan", href: "/owner/meu-plano", Icon: Crown },
  ] },
] as const;
type SettingsTab = "company" | "region" | "link" | "rules" | "payment" | "clients" | "survey";
const legacySettingsTabs: Record<string, { area: SettingsAreaId; tab?: SettingsTab }> = {
  company: { area: "company", tab: "company" }, region: { area: "company", tab: "region" },
  agenda: { area: "hours" }, booking: { area: "online", tab: "link" }, link: { area: "online", tab: "link" },
  rules: { area: "online", tab: "rules" }, payment: { area: "online", tab: "payment" }, payments: { area: "online", tab: "payment" },
  clients: { area: "clients", tab: "clients" }, survey: { area: "clients", tab: "survey" },
  reminders: { area: "communication" }, packages: { area: "packages" }, security: { area: "security" }, appearance: { area: "appearance" },
};

type SaveEntry = { dirty: boolean; saving: boolean; submit: () => void };
type SettingsSaveContextValue = { register: (form: HTMLFormElement, entry: SaveEntry | null) => void };
const SettingsSaveContext = createContext<SettingsSaveContextValue | null>(null);

const ownerCountryCodes = ["+55", "+58", "+1", "+34", "+351"] as const;
const field = "min-h-11 w-full min-w-0 rounded-xl border border-border-strong bg-surface px-3 text-sm text-ink";

export function SettingsPanel() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const requestedTab = searchParams.get("tab");
  const requested = requestedTab ? legacySettingsTabs[requestedTab] : undefined;
  const [activeArea, setActiveArea] = useState<SettingsAreaId | null>(requested?.area ?? null);
  const [activeTab, setActiveTab] = useState<SettingsTab>(requested?.tab ?? "company");
  const [panelRevision, setPanelRevision] = useState(0);
  const [saveEntries, setSaveEntries] = useState<Map<HTMLFormElement, SaveEntry>>(() => new Map());
  const { locale, t } = useLocale();
  const es = locale === "es";
  const { session } = useSession();
  const { settings } = useCompanySettings(session.company.id, undefined, true, true);
  const area = activeArea ?? "company";
  const dirty = [...saveEntries.values()].some((entry) => entry.dirty);

  const registerSave = useCallback((form: HTMLFormElement, entry: SaveEntry | null) => {
    setSaveEntries((current) => {
      const next = new Map(current);
      if (entry) next.set(form, entry);
      else next.delete(form);
      return next;
    });
  }, []);
  const saveContext = useMemo(() => ({ register: registerSave }), [registerSave]);
  const resetPanel = useCallback(() => {
    setSaveEntries(new Map());
    setPanelRevision((revision) => revision + 1);
  }, []);
  const leaveWithPrompt = () => !dirty || window.confirm(es
    ? "Tienes cambios sin guardar. ¿Quieres descartarlos?"
    : "Há alterações não salvas. Deseja descartá-las?");

  useEffect(() => {
    const mapping = requestedTab ? legacySettingsTabs[requestedTab] : undefined;
    if (mapping) {
      setActiveArea(mapping.area);
      if (mapping.tab) setActiveTab(mapping.tab);
    }
  }, [requestedTab]);

  useEffect(() => {
    const mapping = legacySettingsTabs[window.location.hash.replace(/^#/, "")];
    if (mapping) {
      setActiveArea(mapping.area);
      if (mapping.tab) setActiveTab(mapping.tab);
    }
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
      if (destination.origin === window.location.origin && destination.pathname !== window.location.pathname && !leaveWithPrompt()) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };
    window.addEventListener("beforeunload", warn);
    window.addEventListener("click", protectInternalNavigation, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      window.removeEventListener("click", protectInternalNavigation, true);
    };
  }, [dirty, es]);

  function selectArea(next: SettingsAreaId) {
    if (!leaveWithPrompt()) return;
    resetPanel();
    setActiveArea(next);
    const defaults: Partial<Record<SettingsAreaId, SettingsTab>> = { company: "company", online: "link", clients: "clients" };
    const nextTab = defaults[next];
    if (nextTab) setActiveTab(nextTab);
    router.replace("/owner/settings", { scroll: false });
  }

  function selectTab(next: SettingsTab, legacyKey: string) {
    if (!leaveWithPrompt()) return;
    resetPanel();
    setActiveTab(next);
    router.replace(`/owner/settings?tab=${legacyKey}`, { scroll: false });
  }

  let areaContent: ReactNode;
  switch (area) {
    case "company": areaContent = <>
      <SettingsTabs active={activeTab === "region" ? "region" : "company"} onSelect={(tab) => selectTab(tab, tab)} labels={es ? ["Empresa", "Zona y moneda"] : ["Dados da empresa", "Fuso e moeda"]} values={["company", "region"]} />
      {activeTab === "region" ? <RegionPanel /> : <CompanyPanel settings={settings} />}
    </>; break;
    case "hours": areaContent = <AgendaPanel />; break;
    case "online": areaContent = <>
      <SettingsTabs active={activeTab === "payment" ? "payment" : activeTab === "rules" ? "rules" : "link"} onSelect={(tab) => selectTab(tab, tab === "payment" ? "payments" : tab)} labels={es ? ["Enlace", "Reglas", "Pago en línea"] : ["Link", "Regras", "Pagamento online"]} values={["link", "rules", "payment"]} />
      {activeTab === "payment" ? <PaymentSettingsArea /> : <AgendaPanel publicLink tab={activeTab === "rules" ? "rules" : "link"} />}
    </>; break;
    case "clients": areaContent = <>
      <SettingsTabs active={activeTab === "survey" ? "survey" : "clients"} onSelect={(tab) => selectTab(tab, tab)} labels={es ? ["Datos de clientes", "Encuesta de satisfacción"] : ["Dados de Clientes", "Pesquisa de Satisfação"]} values={["clients", "survey"]} />
      {activeTab === "survey" ? <SurveySettingsArea /> : <ClientsPanel />}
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
      <div className="mx-auto min-w-0 max-w-5xl space-y-6 pb-24">
        <header className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-ink">{t.owner.settingsTitle}</h1>
          <p className="text-sm text-ink-secondary">{es ? "Administra los datos, la rutina y las preferencias de tu empresa." : "Gerencie os dados, a rotina e as preferências da sua empresa."}</p>
        </header>
        <div className="grid min-w-0 gap-8 lg:grid-cols-[216px_minmax(0,1fr)]">
          <nav aria-label={t.owner.settingsTitle} className="min-w-0 self-start overflow-x-auto rounded-2xl border border-border-subtle bg-surface p-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:sticky lg:top-20 lg:overflow-visible">
            <div className="flex min-w-max gap-2 lg:min-w-0 lg:flex-col lg:gap-4">
              {settingsNavigationGroups.map((group) => (
                <section key={group.pt} aria-label={es ? group.es : group.pt} className="min-w-0 shrink-0 lg:w-full">
                  <h2 className="mb-1 px-2 text-[9px] font-semibold uppercase tracking-wider text-ink-muted lg:px-3 lg:text-[11px]">{es ? group.es : group.pt}</h2>
                  <ul className="flex gap-1 lg:flex-col">
                    {group.areaIds.map((id) => {
                      const item = settingsAreas.find((candidate) => candidate.id === id)!;
                      const selected = area === item.id;
                      const Icon = item.Icon;
                      return <li key={item.id} className="shrink-0 lg:w-full"><button type="button" aria-current={selected ? "page" : undefined} aria-controls="settings-content" onClick={() => selectArea(item.id)}
                        className={`relative flex min-h-10 w-full cursor-pointer items-center gap-2 rounded-full border border-transparent px-3 text-left text-sm font-medium transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent lg:min-h-11 lg:gap-3 lg:rounded-xl ${selected ? "bg-accent/10 text-accent before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-accent" : "text-ink-secondary"}`}>
                        <Icon className="size-4 shrink-0" aria-hidden="true" /><span className="whitespace-nowrap">{es ? item.es : item.pt}</span>
                      </button></li>;
                    })}
                    {group.links?.map(({ pt, es: esName, href, Icon }) => (
                      <li key={href} className="shrink-0 lg:w-full"><Link href={href}
                        className="flex min-h-10 w-full cursor-pointer items-center gap-2 rounded-xl border border-transparent px-3 text-left text-sm font-medium text-ink-secondary transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent lg:min-h-11 lg:gap-3">
                        <Icon className="size-4 shrink-0" aria-hidden="true" /><span className="whitespace-nowrap">{es ? esName : pt}</span>
                      </Link></li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </nav>
          <main id="settings-content" className="min-w-0">
            <div className="space-y-5 [&_a]:cursor-pointer [&_button:not(:disabled)]:cursor-pointer [&_input:not(:disabled)]:cursor-pointer [&_select:not(:disabled)]:cursor-pointer [&_textarea:not(:disabled)]:cursor-pointer">
              <header className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent/10 text-accent"><ActiveAreaIcon className="size-5" aria-hidden="true" /></span>
                <div className="min-w-0 space-y-1">
                  <h2 className="text-xl font-semibold tracking-tight text-ink">{es ? activeAreaInfo.es : activeAreaInfo.pt}</h2>
                  <p className="text-sm text-ink-secondary">{es ? activeAreaInfo.descriptionEs : activeAreaInfo.description}</p>
                  {area === "company" && <div className="flex items-center gap-2 text-sm text-ink-muted">{session.company.companyName}<CompanyRating rating={settings.rating} /></div>}
                </div>
              </header>
              <div key={panelRevision} className="space-y-4">{areaContent}</div>
            </div>
          </main>
        </div>
        <SaveBar entries={saveEntries} dirty={dirty} onDiscard={resetPanel} es={es} />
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
  if (!dirty) return null;
  const pending = [...entries.entries()].filter(([, entry]) => entry.dirty);
  const saving = pending.some(([, entry]) => entry.saving);
  return <div className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-50 border-t border-border-subtle bg-surface/95 px-3 py-3 shadow-lg backdrop-blur-md lg:bottom-0">
    <div className="mx-auto flex max-w-[760px] flex-wrap items-center justify-between gap-3">
      <span className="text-sm font-medium text-ink-secondary">{es ? "Cambios sin guardar" : "Alterações não salvas"}</span>
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => { if (window.confirm(es ? "¿Descartar los cambios?" : "Descartar as alterações?")) onDiscard(); }} className="min-h-11 cursor-pointer px-3 text-sm font-medium text-ink-secondary hover:text-ink focus-visible:outline-2 focus-visible:outline-accent">{es ? "Descartar" : "Descartar"}</button>
        <button type="button" disabled={saving || pending.length === 0} onClick={() => pending.forEach(([form]) => form.requestSubmit())} className="min-h-11 cursor-pointer rounded-lg bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50">{saving ? (es ? "Guardando…" : "Salvando…") : es ? "Guardar" : "Salvar"}</button>
      </div>
    </div>
  </div>;
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return <section className="min-w-0 space-y-4 rounded-2xl border border-border-subtle bg-surface p-5 sm:p-6">
    <h2 className="text-title-sm font-bold text-ink">{title}</h2>
    {children}
  </section>;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="grid min-w-0 gap-1.5 text-sm font-medium text-ink">{label}{children}</label>;
}

function useSave() {
  const { t, locale } = useLocale();
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  async function run(action: () => Promise<unknown>) {
    setSaving(true);
    setSaved(false);
    setError("");
    try {
      await action();
      setSaved(true);
      toast.success(locale === "es" ? "Cambios guardados." : "Alterações salvas.");
    } catch (err) {
      const message = err instanceof ApiError && (err.code === "FINANCE_CURRENCY_LOCKED" || err.message === "FINANCE_CURRENCY_LOCKED")
        ? t.finance.FINANCE_CURRENCY_LOCKED : err instanceof Error ? err.message : t.errors.unexpectedDescription;
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }
  return { saving, saved, error, run };
}

function Save({ state, disabled }: { state: ReturnType<typeof useSave>; disabled?: boolean }) {
  const saveContext = useContext(SettingsSaveContext);
  const anchor = useRef<HTMLSpanElement>(null);
  const baseline = useRef<string | null>(null);
  useEffect(() => {
    const form = anchor.current?.closest("form");
    if (!form || !saveContext) return;
    const signature = () => JSON.stringify(Array.from(form.elements).filter((element): element is HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement =>
      element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement,
    ).map((element) => [element.name, element.type, element.value, element instanceof HTMLInputElement ? element.checked : null]));
    if (baseline.current === null || state.saved) baseline.current = signature();
    const update = () => {
      const dirty = !disabled && baseline.current !== signature();
      saveContext.register(form, { dirty, saving: state.saving, submit: () => form.requestSubmit() });
    };
    const updateAfterAction = () => window.setTimeout(update, 0);
    form.addEventListener("input", update);
    form.addEventListener("change", update);
    form.addEventListener("click", updateAfterAction);
    update();
    return () => {
      form.removeEventListener("input", update);
      form.removeEventListener("change", update);
      form.removeEventListener("click", updateAfterAction);
      saveContext.register(form, null);
    };
  }, [disabled, saveContext, state.saved, state.saving]);
  return <span ref={anchor} hidden aria-hidden="true" />;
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
  const storedPhoneCountry = ownerCountryCodes.find((code) => session.phone.startsWith(code))
    ?? (/^58\d{10}$/.test(session.phone) ? "+58" : /^55\d{10,11}$/.test(session.phone) ? "+55" : undefined);
  const [phoneCountryDraft, setPhoneCountry] = useState<PhoneCountryCode>();
  const phoneCountry = phoneCountryDraft ?? storedPhoneCountry ?? countryDefaults[countryCode].ddi;
  const [phoneDraft, setPhone] = useState<string>();
  const phone = phoneDraft ?? stripNonDigits(session.phone).slice(storedPhoneCountry ? storedPhoneCountry.length - 1 : 0);
  const [documentDraft, setDocumentDraft] = useState<Partial<Record<CompanyCountry, CompanyDocuments>>>({});
  const storedDocumentsCountry = settings.documents?.countryCode ?? savedCountry;
  const documents = documentDraft[countryCode] ?? (countryCode === storedDocumentsCountry ? settings.documents ?? {} : {});
  const profileChanged = companyName !== session.company.companyName || ownerName !== session.name ||
    avatarUrl !== (session.company.avatarUrl ?? session.avatarUrl ?? null) ||
    phoneDraft !== undefined || phoneCountryDraft !== undefined;
  const [descriptionDraft, setDescriptionDraft] = useState<string>();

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
      try {
        if (profileChanged) await apiRequest("/me/profile", { method: "PATCH", body: {
          companyName: companyName.trim(), name: ownerName.trim(), avatarUrl, phone: formatPhoneToE164(phoneCountry, phone),
        } });
      } finally {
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
              return <Field key={key} label={label}>
                <input className={field} inputMode={brazil ? "numeric" : undefined} maxLength={brazil ? placeholder.length : 32}
                  value={mask(documents[key] ?? "")} placeholder={placeholder}
                  onChange={(event) => setDocumentDraft({ ...documentDraft, [countryCode]: { ...documents, [key]: mask(event.target.value) } })} />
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
        <Save state={save} disabled={settings.countryCodeConfigured === undefined} />
      </form>
    </Card>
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

function SchedulePanel() {
  const { session, refreshSession } = useSession();
  const { locale, t } = useLocale();
  const es = locale === "es";
  const save = useSave();
  const [schedule, setSchedule] = useState(() => [1, 2, 3, 4, 5, 6, 0].map((dayOfWeek) => {
    const { isOpen, hours } = companyWeekday(session.company, dayOfWeek);
    const shifts = hours?.shifts?.map(({ start, end }) => ({ start: start.slice(0, 5), end: end.slice(0, 5) }));
    return { dayOfWeek, isOpen, shifts: shifts?.length ? shifts : [{
      start: hours?.openTime?.slice(0, 5) || "08:00", end: hours?.closeTime?.slice(0, 5) || "19:00",
    }] };
  }));
  const firstOpenDay = schedule.find((day) => day.isOpen);

  function submitSchedule(event: FormEvent) {
    event.preventDefault();
    void save.run(async () => {
      if (schedule.some((day) => day.isOpen && day.shifts.some(({ start, end }, index) =>
        start >= end || (index > 0 && day.shifts[index - 1].end > start)))) {
        throw new Error(es ? "Revisa el orden de los turnos y evita horarios superpuestos." : "Confira a ordem dos turnos e evite horários sobrepostos.");
      }
      await apiRequest("/me/profile", { method: "PATCH", body: {
        operatingDays: schedule.filter((day) => day.isOpen).map((day) => day.dayOfWeek).sort().join(","),
        operatingSchedule: schedule.map(({ dayOfWeek, isOpen, shifts }) => ({
          dayOfWeek, isOpen,
          openTime: isOpen ? shifts[0].start : null,
          closeTime: isOpen ? shifts[shifts.length - 1].end : null,
          ...(isOpen && shifts.length > 1 ? { shifts } : {}),
        })),
      } });
      await refreshSession();
    });
  }

  return <Card title={es ? "Días y horarios de atención" : "Dias e horários de funcionamento"}>
    <form className="space-y-4" onSubmit={submitSchedule}>
      <div className="divide-y divide-border-subtle">
        <Button type="button" variant="outline" className="min-h-10 cursor-pointer" disabled={!firstOpenDay}
          onClick={() => firstOpenDay && setSchedule((rows) => rows.map((day) => day.isOpen ? { ...day, shifts: firstOpenDay.shifts } : day))}>
          {es ? "Aplicar a todos los días abiertos" : "Aplicar para todos os dias ativos"}
        </Button>
        {schedule.map((day) => {
          const label = t.days[day.dayOfWeek as 0 | 1 | 2 | 3 | 4 | 5 | 6];
          function update(patch: Partial<typeof day>) {
            setSchedule((current) => current.map((row) => row.dayOfWeek === day.dayOfWeek ? { ...row, ...patch } : row));
          }
          const [first] = day.shifts;
          const toMinutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
          const opening = toMinutes(first.start);
          const closing = toMinutes(first.end);
          const canSplit = !!first.start && !!first.end && closing - opening >= 3;
          function addBreak() {
            const length = closing - opening;
            const spansLunch = first.start < "12:00" && first.end > "13:00";
            const pause = spansLunch ? 60 : Math.min(60, Math.floor(length / 3));
            const breakStart = spansLunch ? 12 * 60 : opening + Math.floor((length - pause) / 2);
            const time = (minute: number) => `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
            update({ shifts: [{ start: first.start, end: time(breakStart) }, { start: time(breakStart + pause), end: first.end }] });
          }
          return <div key={day.dayOfWeek} className="grid min-h-14 grid-cols-[8.25rem_minmax(0,1fr)] items-center gap-2 py-1">
            <label className="flex min-h-11 min-w-0 cursor-pointer items-center gap-2 text-sm font-medium">
              <input type="checkbox" role="switch" className="settings-switch" checked={day.isOpen} onChange={(event) => update({ isOpen: event.target.checked })} />{label}
            </label>
            <div className="space-y-2">
              {day.shifts.map((shift, index) => <div key={index} className="flex flex-wrap items-center gap-1.5">
                {(["start", "end"] as const).map((edge) => <input key={edge} className={field.replace("w-full", "w-[4.25rem] sm:w-24").replace("px-3", "px-1.5") + " disabled:opacity-50"}
                  aria-label={`${label}, turno ${index + 1}, ${edge === "start" ? (es ? "inicio" : "início") : (es ? "fin" : "fim")}`}
                  type="time" step={60} required={day.isOpen} disabled={!day.isOpen} value={shift[edge]}
                  onChange={(event) => update({ shifts: day.shifts.map((part, partIndex) => partIndex === index ? { ...part, [edge]: event.target.value } : part) })} />)}
                {day.isOpen && index > 0 && <Button type="button" variant="ghost" className="min-h-10 cursor-pointer"
                  onClick={() => update({ shifts: day.shifts.flatMap((part, partIndex) => partIndex === index ? []
                    : [partIndex === index - 1 ? { ...part, end: shift.end } : part]) })}>
                  {es ? "Quitar pausa" : "Remover intervalo"}
                </Button>}
              </div>)}
              {day.isOpen && day.shifts.length === 1 && <Button type="button" variant="ghost" className="min-h-10 cursor-pointer" disabled={!canSplit} onClick={addBreak}>
                {es ? "+ Pausa" : "+ Intervalo"}
              </Button>}
              {!day.isOpen && <span className="text-sm text-ink-muted">{es ? "Cerrado" : "Fechado"}</span>}
            </div>
          </div>;
        })}
      </div>
      <Save state={save} />
    </form>
  </Card>;
}

function Options<T extends string | number>({ label, values, value, onChange, render }: {
  label: string; values: readonly T[]; value: T; onChange: (value: T) => void; render: (value: T) => ReactNode;
}) {
  return <fieldset className="space-y-2">
    <legend className="mb-2 text-sm font-semibold text-ink">{label}</legend>
    <div className="flex flex-wrap gap-2">
      {values.map((option) => <label key={option} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-border-subtle px-3 py-2 text-sm text-ink has-checked:border-accent has-checked:bg-accent-soft has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent">
        <input type="radio" className="sr-only" name={label} checked={option === value} onChange={() => onChange(option)} />{render(option)}
      </label>)}
    </div>
  </fieldset>;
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

  useEffect(() => {
    setQr("");
  }, [url]);

  const values = { ...settings, ...draft };
  const selectClass = field + " cursor-pointer disabled:cursor-not-allowed disabled:bg-subtle disabled:opacity-50";
  const duration = (value: number) => value >= 60 && value % 60 === 0 ? `${value / 60} h` : minutes(value);
  const noRestriction = es ? "Sin restricción" : "Sem restrição";
  const cancelLeadTime = values.cancelLeadTime ?? values.leadTime;
  const cancelOptions = [...new Set([...leadTimes, cancelLeadTime])].sort((a, b) => a - b);

  function toggle(key: "allowClientCancel" | "allowClientConfirm" | "allowClientReschedule" | "newBookingCancelsPrevious", label: string) {
    return <SettingRow label={label}>
      <input type="checkbox" role="switch" aria-label={label} className="settings-switch shrink-0"
        checked={values[key]} onChange={(event) => setDraft({ ...draft, [key]: event.target.checked })} />
    </SettingRow>;
  }

  function limit(key: "maxAdvanceBookingDays" | "maxActiveBookingsPerClient", label: string, options: number[]) {
    const current = values[key];
    const choices = current === null || options.includes(current) ? options : [...options, current].sort((a, b) => a - b);
    return <Field label={label}>
      <select className={selectClass} value={current ?? ""} onChange={(event) => setDraft({ ...draft, [key]: event.target.value ? Number(event.target.value) : null })}>
        <option value="">{es ? "Sin límite" : "Sem limite"}</option>
        {choices.map((value) => <option key={value} value={value}>{value}</option>)}
      </select>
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
    {!publicLink && <Card title={es ? "Horarios e intervalos" : "Horários e Intervalos"}>
      <Options label={es ? "Intervalo de la cuadrícula interna" : "Intervalo da grade interna"} values={agendaIntervals} value={values.agendaInterval} render={minutes} onChange={(agendaInterval) => setDraft({ ...draft, agendaInterval })} />
      <Save state={save} disabled={!Object.keys(draft).length} />
    </Card>}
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
        <Save state={save} disabled={!Object.keys(draft).length} />
      </Card>
    </>}
    {publicLink && tab === "rules" && <>
      <Card title={es ? "Disponibilidad de reservas" : "Disponibilidade do agendamento"}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={es ? "Intervalo entre horarios" : "Intervalo entre horários"}>
            <select value={values.bookingInterval} className={selectClass} onChange={(event) => setDraft({ ...draft, bookingInterval: Number(event.target.value) as CompanySettings["bookingInterval"] })}>
              {bookingIntervals.map((value) => <option key={value} value={value}>{value ? minutes(value) : es ? "Seguir la agenda" : "Seguir a Agenda"}</option>)}
            </select>
          </Field>
          {limit("maxAdvanceBookingDays", es ? "Días de antelación máximos" : "Dias de antecedência máxima", [7, 14, 30, 60, 90, 180, 365])}
          <Field label={es ? "Anticipación mínima para reservar" : "Antecedência mínima para agendar"}>
            <select value={values.leadTime} className={selectClass} onChange={(event) => setDraft({ ...draft, leadTime: Number(event.target.value) as CompanySettings["leadTime"] })}>
              {leadTimes.map((value) => <option key={value} value={value}>{value ? duration(value) : noRestriction}</option>)}
            </select>
          </Field>
        </div>
      </Card>
      <Card title={es ? "Acciones del cliente" : "Ações do cliente"}>
        {toggle("allowClientCancel", es ? "Permitir cancelar la reserva" : "Permitir cancelar agendamento")}
        <div className="sm:max-w-sm">
          <Field label={es ? "Plazo para cancelar" : "Prazo para cancelar"}>
            <select value={cancelLeadTime} className={selectClass} disabled={!values.allowClientCancel}
              onChange={(event) => setDraft({ ...draft, cancelLeadTime: Number(event.target.value) })}>
              {cancelOptions.map((value) => <option key={value} value={value}>{value ? duration(value) : noRestriction}</option>)}
            </select>
          </Field>
        </div>
        {toggle("allowClientConfirm", es ? "Permitir confirmar la reserva" : "Permitir confirmar agendamento")}
        {toggle("allowClientReschedule", es ? "Permitir reprogramar la reserva" : "Permitir reagendar")}
      </Card>
      <Card title={es ? "Límites de reserva" : "Limites de agendamento"}>
        <div className="sm:max-w-sm">{limit("maxActiveBookingsPerClient", es ? "Máximo de reservas activas por cliente" : "Máximo de agendamentos ativos por cliente", [1, 2, 3, 4, 5, 10])}</div>
        {toggle("newBookingCancelsPrevious", es ? "Una nueva reserva cancela la anterior" : "Novo agendamento cancela o anterior")}
      </Card>
      <Save state={save} disabled={!Object.keys(draft).length} />
    </>}
  </form>
  {!publicLink && <SchedulePanel />}
  </>;
}

function ClientsPanel() {
  const { session } = useSession();
  const { settings } = useCompanySettings(session.company.id, undefined, true, true);
  const { locale } = useLocale();
  const es = locale === "es";
  const save = useSave();
  const [draft, setDraft] = useState<(string | null)[]>();
  const [radar, setRadar] = useState<boolean>();
  const previous = settings.clientFieldSlots ?? selectedClientFields(settings).map(({ id }) => id);
  const slots = draft ?? [...previous, ...Array.from<null>({ length: Math.max(0, 4 - previous.length) }).fill(null)];
  const options = clientFieldOptions(settings, es);
  const groups = [
    ["registration", es ? "Datos de registro" : "Dados Cadastrais"],
    ["technical", es ? "Ficha técnica y salud" : "Ficha Técnica & Saúde (Salão / Barbearia)"],
    ["custom", es ? "Campos personalizados" : "Campos personalizados"],
  ];

  return <Card title={es ? "Datos de clientes" : "Dados de Clientes"}>
    <form className="space-y-4" onSubmit={(event) => {
      event.preventDefault();
      void save.run(async () => {
        await saveCompanySettings(session.company.id, { clientFieldSlots: slots, birthdayRadar: radar ?? settings.birthdayRadar });
        setDraft(undefined);
        setRadar(undefined);
      });
    }}>
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-3 font-semibold text-ink">{es ? "Campos adicionales" : "Campos adicionais"}</legend>
        {slots.map((selected, index) => <Field key={index} label={`Campo ${index + 1}`}>
          <select className={field} value={selected ?? ""} onChange={(event) => {
            const value = event.target.value || null;
            setDraft(slots.map((slot, position) => position === index ? value : slot));
          }}>
            <option value="">{es ? "- Ninguno (Opcional) -" : "- Nenhum (Opcional) -"}</option>
            {groups.map(([group, label]) => {
              const items = options.filter((option) => option.group === group);
              return items.length ? <optgroup key={group} label={label}>
                {items.map(({ id, label }) => <option key={id} value={id} disabled={slots.includes(id) && selected !== id}>{label}</option>)}
              </optgroup> : null;
            })}
          </select>
        </Field>)}
      </fieldset>
      {slots.length < 32 && slots.length < Math.max(4, options.length) && <Button type="button" variant="ghost" className="min-h-10" onClick={() => setDraft([...slots, null])}>
        {es ? "+ Añadir otro campo" : "+ Adicionar outro campo"}
      </Button>}
      <SettingRow label={es ? "Activar recordatorio de cumpleaños en el CRM" : "Ativar radar de aniversariantes no CRM"}>
        <input type="checkbox" role="switch" aria-label={es ? "Activar recordatorio de cumpleaños en el CRM" : "Ativar radar de aniversariantes no CRM"} checked={radar ?? settings.birthdayRadar} className="settings-switch" onChange={(event) => setRadar(event.target.checked)} />
      </SettingRow>
      <Save state={save} disabled={!draft && radar === undefined} />
    </form>
  </Card>;
}

const reminderDefaults: ReminderSettings = { enabled: false, hours: 2, template: "buttons", message: DEFAULT_CUSTOM_REMINDER_MESSAGES["pt-BR"], externalUrl: "", servicePhone: "" };
const reminderTemplates = ["buttons", "plain", "whatsapp", "external", "custom"] as const;

function RemindersPanel() {
  const { session } = useSession();
  const { settings } = useCompanySettings(session.company.id, undefined, true, true);
  const { locale } = useLocale();
  const es = locale === "es";
  const reminderLocale = es ? "es" : "pt-BR";
  const save = useSave();
  const [draft, setDraft] = useState<Partial<ReminderSettings>>({});
  const [countryDraft, setCountryDraft] = useState<PhoneCountryCode>();
  const editor = useRef<HTMLTextAreaElement>(null);
  const current = { ...(settings.reminders ?? reminderDefaults), ...draft };
  const apply = (patch: Partial<ReminderSettings>) => setDraft((previous) => ({ ...previous, ...patch }));
  const defaultCustomMessage = DEFAULT_CUSTOM_REMINDER_MESSAGES[reminderLocale];
  const customMessage = draft.message ?? (settings.reminders?.message || defaultCustomMessage);
  const phone = current.servicePhone ?? "";
  const country = countryDraft ?? ownerCountryCodes.find((code) => phone.startsWith(code)) ?? "+55";
  const digits = phone.startsWith(country) ? phone.slice(country.length) : "";
  const names = es ? ["Estándar con botones", "Texto simple", "Atención por WhatsApp", "Enlace externo", "Personalizado"]
    : ["Padrão com Botões", "Texto Simples", "Atendimento via WhatsApp", "Link Externo", "Personalizado"];
  const reminderPath = settings.slug?.trim() ? `/${encodeURIComponent(settings.slug.trim())}` : `/book/${session.company.id}`;
  const appUrl = typeof window === "undefined" ? reminderPath : new URL(reminderPath, window.location.origin).href;
  const preview = renderReminderMessage(
    current.template,
    {
      clientName: "Ana",
      companyName: session.company.companyName,
      professionalName: "Rafa",
      serviceName: es ? "Corte de cabello" : "Corte de cabelo",
      date: "25/06",
      time: "14:00",
      appUrl,
    },
    { locale: reminderLocale, customMessage },
  );
  const actions: Record<ReminderSettings["template"], string[]> = {
    buttons: [es ? "Confirmar" : "Confirmar", es ? "Cancelar" : "Cancelar"],
    plain: [],
    whatsapp: [es ? "Hablar con un agente…" : "Falar com atendente..."],
    external: [es ? "Más información…" : "Saiba mais..."],
    custom: [],
  };

  function insertVariable(token: string) {
    const input = editor.current;
    if (!input) return;
    const start = input.selectionStart;
    const end = input.selectionEnd;
    apply({ message: customMessage.slice(0, start) + token + customMessage.slice(end) });
    requestAnimationFrame(() => {
      input.focus();
      input.setSelectionRange(start + token.length, start + token.length);
    });
  }

  return <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(15rem,0.72fr)]">
    <Card title={es ? "Recordatorios de citas" : "Lembretes de agendamento"}>
      <form className="space-y-4" onSubmit={(event) => {
        event.preventDefault();
        void save.run(async () => {
          if (current.template === "whatsapp" && !isValidInternationalPhone(country, digits)) {
            throw new Error(es ? "Ingresa un teléfono de atención válido." : "Informe um telefone de atendimento válido.");
          }
          const reminders = {
            ...current, message: current.template === "custom" ? customMessage : current.message,
            servicePhone: current.template === "whatsapp" ? formatPhoneToE164(country, digits) : "",
          };
          await saveCompanySettings(session.company.id, { reminders });
          setDraft({});
        });
      }}>
        <SettingRow label={es ? "Activar recordatorios de citas" : "Ativar lembretes de agendamento"}>
          <input type="checkbox" role="switch" aria-label={es ? "Activar recordatorios de citas" : "Ativar lembretes de agendamento"} className="settings-switch" checked={current.enabled} onChange={(event) => apply({ enabled: event.target.checked })} />
        </SettingRow>
        <Options label={es ? "Anticipación" : "Antecedência"} values={[1, 2, 4, 24] as const} value={current.hours}
          onChange={(hours) => apply({ hours })} render={(hours) => `${hours}h`} />
        <Field label={es ? "Plantilla de mensaje" : "Modelo de mensagem"}>
          <select className={field} value={current.template} onChange={(event) => apply({ template: event.target.value as ReminderSettings["template"] })}>
            {reminderTemplates.map((id, index) => <option key={id} value={id}>{names[index]}</option>)}
          </select>
        </Field>
        {current.template === "whatsapp" && <PhoneInput id="reminder-phone" required showFlags
          label={es ? "Teléfono de atención" : "Telefone de Atendimento"} countryCode={country} countries={ownerCountryCodes} value={digits}
          onCountryCodeChange={(next) => { setCountryDraft(next); apply({ servicePhone: digits ? next + digits : "" }); }}
          onChange={(value) => apply({ servicePhone: value ? country + value : "" })} />}
        {current.template === "external" && <Field label="Link (URL)">
          <input className={field} type="url" required maxLength={2048} placeholder="https://" pattern="https://.*"
            value={current.externalUrl} onChange={(event) => apply({ externalUrl: event.target.value })} />
        </Field>}
        {current.template === "custom" && <>
          <Field label={es ? "Mensaje personalizado" : "Mensagem personalizada"}>
            <textarea ref={editor} className={field + " py-2"} rows={10} required maxLength={1500} value={customMessage}
              onChange={(event) => apply({ message: event.target.value })} />
          </Field>
          <div className="flex flex-wrap gap-2" role="group" aria-label={es ? "Insertar variable" : "Inserir variável"}>
            {REMINDER_VARIABLES.map((variable) => <Button key={variable} type="button" variant="outline" className="min-h-9"
              onClick={() => insertVariable(`{${variable}}`)}>{`{${variable}}`}</Button>)}
          </div>
        </>}
        <Save state={save} disabled={!Object.keys(draft).length} />
      </form>
    </Card>
    <Card title={es ? "Vista previa en WhatsApp" : "Prévia no WhatsApp"}>
      <div className="rounded-xl bg-emerald-100 p-3 text-sm text-emerald-950 dark:bg-emerald-950 dark:text-emerald-50">
        <p className="min-h-10 whitespace-pre-wrap break-words">{preview.split(/(\*[^*\n]+\*)/).map((part, index) =>
          index % 2 ? <strong key={index}>{part.slice(1, -1)}</strong> : part)}</p>
        {actions[current.template].length > 0 && <div className="mt-3 grid gap-1 border-t border-emerald-700/40 pt-2">
          {actions[current.template].map((label) => <span key={label}
            title={current.template === "external" ? current.externalUrl : current.template === "whatsapp" ? phone : undefined}
            className="rounded-lg bg-emerald-50 px-3 py-2 text-center text-xs font-semibold dark:bg-emerald-900">{label}</span>)}
        </div>}
      </div>
      <p className="text-xs text-ink-secondary">{es ? `Ejemplo de mensaje · ${current.hours} h antes` : `Exemplo de mensagem · ${current.hours}h antes`}</p>
    </Card>
  </div>;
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
      <Save state={save} disabled={!Object.keys(draft).length} />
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
        <Save state={timezoneSave} disabled={timezone === session.company.timezone} />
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
        <Save state={currencySave} disabled={currency === session.company.currency} />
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

"use client";

import { useRef, useState } from "react";
import type { KeyboardEvent, FormEvent } from "react";
import { Check, MessageCircle, MessageSquareText, PencilLine, Sparkles, Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PhoneInput } from "@/components/ui/phone-input";
import { useSession } from "@/components/ui/auth-guard";
import { useLocale } from "@/lib/i18n/locale-context";
import { formatPhoneToE164, isValidInternationalPhone } from "@/lib/format";
import { DEFAULT_CUSTOM_REMINDER_MESSAGES, renderReminderMessage } from "@/lib/reminder-templates";
import type { ReminderSettings } from "@/lib/company-settings";
import type { PhoneCountryCode } from "@/lib/types/public-booking";
import { saveCompanySettings, useCompanySettings } from "@/lib/use-company-settings";
import { Card, Field, Options, Save, Toggle, useSave } from "../settings-primitives";

const reminderDefaults: ReminderSettings = { enabled: false, hours: 2, template: "buttons", message: DEFAULT_CUSTOM_REMINDER_MESSAGES["pt-BR"], externalUrl: "", servicePhone: "" };
const reminderTemplates = ["buttons", "plain", "whatsapp", "external", "custom"] as const;
const reminderVariables = ["cliente", "empresa", "data", "hora", "profissional", "servico"] as const;
const ownerCountryCodes = ["+55", "+58", "+1", "+34", "+351"] as const;
const inputClass = "min-h-11 w-full min-w-0 rounded-xl border border-border-strong bg-surface px-3 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/25";

const modelCards = [
  { id: "buttons", pt: "Padrão com Botões", es: "Estándar con botones", description: "Confirmação e cancelamento em botões na mensagem.", Icon: Sparkles },
  { id: "plain", pt: "Texto Simples", es: "Texto simple", description: "O cliente responde 1 para confirmar ou 2 para cancelar.", Icon: MessageSquareText },
  { id: "whatsapp", pt: "Atendimento via WhatsApp", es: "Atención por WhatsApp", description: "Direciona o cliente para falar com a barbearia.", Icon: MessageCircle },
  { id: "external", pt: "Link Externo", es: "Enlace externo", description: "Inclui um link para confirmação fora do WhatsApp.", Icon: Link2 },
  { id: "custom", pt: "Personalizado", es: "Personalizado", description: "Escreva uma mensagem e use variáveis da agenda.", Icon: PencilLine },
] as const;

function PreviewText({ text }: { text: string }) {
  return <p className="whitespace-pre-wrap break-words">{text.split(/(\*[^*\n]+\*)/).map((part, index) => index % 2
    ? <strong key={index}>{part.slice(1, -1)}</strong>
    : part)}</p>;
}

export function RemindersPanel() {
  const { session } = useSession();
  const { settings } = useCompanySettings(session.company.id, undefined, true, true);
  const { locale } = useLocale();
  const es = locale === "es";
  const reminderLocale = es ? "es" : "pt-BR";
  const save = useSave();
  const [draft, setDraft] = useState<Partial<Omit<ReminderSettings, "template">>>({});
  const [templateDraft, setTemplateDraft] = useState<ReminderSettings["template"]>();
  const [countryDraft, setCountryDraft] = useState<PhoneCountryCode>();
  const editor = useRef<HTMLTextAreaElement>(null);
  const selectedTemplate = templateDraft ?? settings.reminders?.template ?? "buttons";
  const current: ReminderSettings = { ...(settings.reminders ?? reminderDefaults), ...draft, template: selectedTemplate };
  const apply = (patch: Partial<Omit<ReminderSettings, "template">>) => setDraft((previous) => ({ ...previous, ...patch }));
  const customMessage = draft.message ?? (settings.reminders?.message || DEFAULT_CUSTOM_REMINDER_MESSAGES[reminderLocale]);
  const phone = current.servicePhone ?? "";
  const country = countryDraft ?? ownerCountryCodes.find((code) => phone.startsWith(code)) ?? "+55";
  const digits = phone.startsWith(country) ? phone.slice(country.length) : phone.replace(/^\+\d+/, "");
  const reminderPath = settings.slug?.trim() ? `/${encodeURIComponent(settings.slug.trim())}` : `/book/${session.company.id}`;
  const appUrl = typeof window === "undefined" ? reminderPath : new URL(reminderPath, window.location.origin).href;
  const message = renderReminderMessage(selectedTemplate, {
    clientName: "Ana",
    companyName: session.company.companyName,
    professionalName: "Rafa",
    serviceName: es ? "Corte de cabello" : "Corte de cabelo",
    date: "25/06",
    time: "14:00",
    appUrl,
  }, { locale: reminderLocale, customMessage });
  const preview = selectedTemplate === "plain"
    ? `${message}\n\n${es ? "Responde 1 para confirmar o 2 para cancelar." : "Responda 1 para confirmar ou 2 para cancelar."}`
    : selectedTemplate === "whatsapp"
      ? `${message}\n\n${es ? "¿Tienes alguna duda? Habla con nuestro equipo." : "Ficou com alguma dúvida? Fale com a nossa equipe."}`
      : selectedTemplate === "external"
        ? `${message}\n\n${es ? "Confirma tu cita en el enlace:" : "Confirme seu agendamento pelo link:"}\n${current.externalUrl || appUrl}`
        : message;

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

  function selectTemplate(index: number) {
    const next = reminderTemplates[(index + reminderTemplates.length) % reminderTemplates.length];
    setTemplateDraft(next);
  }

  function handleTemplateKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (!["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"].includes(event.key)) return;
    event.preventDefault();
    const offset = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : -1;
    const nextIndex = (index + offset + reminderTemplates.length) % reminderTemplates.length;
    selectTemplate(nextIndex);
    document.getElementById(`reminder-template-${reminderTemplates[nextIndex]}`)?.focus();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void save.run(async () => {
      if (current.enabled && selectedTemplate === "whatsapp" && !isValidInternationalPhone(country, digits)) {
        throw new Error(es ? "Ingresa un teléfono de atención válido." : "Informe um telefone de atendimento válido.");
      }
      const reminders: ReminderSettings = {
        ...current,
        template: selectedTemplate,
        message: selectedTemplate === "custom" ? customMessage : current.message,
        servicePhone: selectedTemplate === "whatsapp" ? formatPhoneToE164(country, digits) : "",
      };
      await saveCompanySettings(session.company.id, { reminders });
      setDraft({});
      setTemplateDraft(undefined);
    });
  }

  return <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,0.72fr)]">
    <form className="min-w-0" onSubmit={submit}>
      <Card title={es ? "Recordatorios de citas" : "Lembretes de agendamento"} aside={<label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium text-ink"><Toggle label={es ? "Activar recordatorios de citas" : "Ativar lembretes de agendamento"} checked={current.enabled} onChange={(enabled) => apply({ enabled })} /><span className="hidden sm:inline">{es ? "Activados" : "Ativos"}</span></label>}>
        <input type="hidden" name="reminders.template" value={selectedTemplate} />
        <fieldset disabled={!current.enabled} className={`min-w-0 space-y-5 transition-opacity ${current.enabled ? "" : "opacity-50"}`}>
          <Options label={es ? "Anticipación" : "Antecedência"} values={[1, 2, 4, 24] as const} value={current.hours} onChange={(hours) => apply({ hours })} render={(hours) => `${hours}h`} />

          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold text-ink">{es ? "Modelo de mensaje" : "Modelo de mensagem"}</legend>
            <div role="radiogroup" aria-label={es ? "Modelo de mensaje" : "Modelo de mensagem"} className="grid gap-2 sm:grid-cols-2">
              {modelCards.map((model, index) => {
                const Icon = model.Icon;
                const selected = selectedTemplate === model.id;
                return <button key={model.id} id={`reminder-template-${model.id}`} type="button" role="radio" aria-checked={selected} tabIndex={selected ? 0 : -1} onClick={() => setTemplateDraft(model.id)} onKeyDown={(event) => handleTemplateKeyDown(event, index)} className={`relative flex min-h-[6.25rem] items-start gap-3 rounded-xl border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${selected ? "border-accent bg-accent/10 text-ink" : "border-border-subtle bg-surface text-ink-secondary hover:bg-subtle"}`}>
                  <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${selected ? "bg-accent text-accent-ink" : "bg-subtle text-ink-secondary"}`}><Icon className="size-4" aria-hidden="true" /></span>
                  <span className="min-w-0 space-y-1"><span className="block pr-5 text-sm font-semibold">{es ? model.es : model.pt}</span><span className="block text-xs leading-relaxed text-ink-secondary">{es ? ({ buttons: "Confirmación y cancelación con botones.", plain: "El cliente responde 1 para confirmar o 2 para cancelar.", whatsapp: "Dirige al cliente a hablar con la barbería.", external: "Incluye un enlace externo para confirmar.", custom: "Escribe el mensaje y usa variables de la cita." } as const)[model.id] : model.description}</span></span>
                  {selected && <Check className="absolute right-3 top-3 size-4 text-accent" aria-hidden="true" />}
                </button>;
              })}
            </div>
          </fieldset>

          {selectedTemplate === "whatsapp" && <PhoneInput id="reminder-phone" required showFlags label={es ? "Teléfono de atención" : "Telefone de Atendimento"} countries={ownerCountryCodes} countryCode={country} value={digits} onCountryCodeChange={(next) => { setCountryDraft(next); apply({ servicePhone: digits ? next + digits : "" }); }} onChange={(value) => apply({ servicePhone: value ? country + value : "" })} />}
          {selectedTemplate === "external" && <Field label="Link (URL)"><input className={inputClass} type="url" required maxLength={2048} placeholder="https://" pattern="https://.*" value={current.externalUrl} onChange={(event) => apply({ externalUrl: event.target.value })} /></Field>}
          {selectedTemplate === "custom" && <div className="space-y-3">
            <Field label={es ? "Mensaje personalizado" : "Mensagem personalizada"}><textarea ref={editor} className={`${inputClass} min-h-40 py-2`} rows={7} required maxLength={1500} value={customMessage} onChange={(event) => apply({ message: event.target.value })} /></Field>
            <div className="flex flex-wrap gap-2" role="group" aria-label={es ? "Insertar variable" : "Inserir variável"}>
              {reminderVariables.map((variable) => <Button key={variable} type="button" variant="outline" className="min-h-9" onClick={() => insertVariable(`{${variable}}`)}>{`{${variable}}`}</Button>)}
            </div>
          </div>}
        </fieldset>
        <div className={`mt-5 flex justify-end transition-opacity ${current.enabled ? "" : "opacity-70"}`}><Save state={save} disabled={!Object.keys(draft).length && templateDraft === undefined} /></div>
      </Card>
    </form>

    <div className="lg:sticky lg:top-20">
    <Card title={es ? "Vista previa en WhatsApp" : "Prévia no WhatsApp"}>
      <div className="rounded-xl bg-emerald-100 p-3 text-sm text-emerald-950 dark:bg-emerald-950 dark:text-emerald-50">
        <PreviewText text={preview} />
        {selectedTemplate === "buttons" && <div className="mt-3 grid gap-1 border-t border-emerald-700/40 pt-2"><span className="rounded-lg bg-emerald-50 px-3 py-2 text-center text-xs font-semibold dark:bg-emerald-900">Confirmar</span><span className="rounded-lg bg-emerald-50 px-3 py-2 text-center text-xs font-semibold dark:bg-emerald-900">Cancelar</span></div>}
        {selectedTemplate === "whatsapp" && <div className="mt-3 border-t border-emerald-700/40 pt-2"><span className="block rounded-lg bg-emerald-50 px-3 py-2 text-center text-xs font-semibold dark:bg-emerald-900">{es ? "Hablar con la barbería" : "Falar com a barbearia"}</span></div>}
        {selectedTemplate === "external" && <div className="mt-3 border-t border-emerald-700/40 pt-2"><a className="block break-all text-xs font-semibold underline" href={current.externalUrl || appUrl}>{current.externalUrl || appUrl}</a></div>}
      </div>
      <p className="text-xs text-ink-secondary">{es ? `Ejemplo de mensaje · ${current.hours} h antes` : `Exemplo de mensagem · ${current.hours}h antes`}</p>
      {!current.enabled && <p className="text-sm text-ink-muted">{es ? "Los recordatorios están desactivados." : "Os lembretes estão desativados."}</p>}
    </Card>
    </div>
  </div>;
}


"use client";

import { useMemo, useState } from "react";
import { CalendarDays, FileText, HeartPulse, IdCard, Mail, MapPin, Plus, Trash2, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSession } from "@/components/ui/auth-guard";
import { clientFieldOptions, selectedClientFields, type CustomClientField } from "@/lib/company-settings";
import { useLocale } from "@/lib/i18n/locale-context";
import { saveCompanySettings, useCompanySettings } from "@/lib/use-company-settings";
import { Card, Save, useSave } from "../settings-primitives";

const fieldIcon = (id: string) => id === "birthDate" ? CalendarDays
  : id === "email" ? Mail
    : id === "document" ? IdCard
      : ["clientAddress", "clientNumber", "clientComplement", "clientDistrict", "clientCity", "clientState", "clientPostalCode"].includes(id) ? MapPin
        : ["allergies", "allergyNotes", "medication", "soughtDoctor", "diagnosis", "pathology", "pathologyNotes", "currentTreatments"].includes(id) ? HeartPulse
          : id.startsWith("custom_") ? FileText : UserRound;

function normalizeLabel(value: string) {
  return value.trim().toLocaleLowerCase().replace(/\s+/g, " ");
}

export function ClientFieldsPanel() {
  const { session } = useSession();
  const { settings } = useCompanySettings(session.company.id, undefined, true, true);
  const { locale } = useLocale();
  const es = locale === "es";
  const save = useSave();
  const initialIds = settings.clientFieldSlots?.filter((id): id is string => Boolean(id)) ?? selectedClientFields(settings).map(({ id }) => id);
  const [draft, setDraft] = useState<string[]>();
  const [customDraft, setCustomDraft] = useState<CustomClientField[]>();
  const [radarDraft, setRadarDraft] = useState<boolean>();
  const [customName, setCustomName] = useState("");
  const [customError, setCustomError] = useState("");
  const slots = draft ?? initialIds;
  const customFields = customDraft ?? settings.customClientFields;
  const options = useMemo(() => clientFieldOptions({ ...settings, customClientFields: customFields }, es), [settings, customFields, es]);
  const activeFields = slots.flatMap((id) => {
    const field = options.find((option) => option.id === id);
    return field ? [field] : [];
  });
  const availableFields = options.filter(({ id }) => !slots.includes(id));
  const hasBirthDate = slots.includes("birthDate");
  const birthdayRadar = hasBirthDate && (radarDraft ?? settings.birthdayRadar);
  const dirty = draft !== undefined || customDraft !== undefined || radarDraft !== undefined;
  const groups = [
    ["registration", es ? "Datos de registro" : "Dados cadastrais"],
    ["technical", es ? "Ficha técnica y salud" : "Ficha técnica e saúde"],
    ["custom", es ? "Campos personalizados" : "Campos personalizados"],
  ];

  function addField(id: string) {
    setDraft((current) => [...(current ?? initialIds), id]);
    if (id === "birthDate") setRadarDraft(settings.birthdayRadar);
  }

  function removeField(id: string) {
    setDraft(slots.filter((fieldId) => fieldId !== id));
    if (id === "birthDate") setRadarDraft(false);
  }

  function createCustomField() {
    const label = customName.trim().replace(/\s+/g, " ");
    if (!label) return;
    if (options.some((option) => normalizeLabel(option.label) === normalizeLabel(label))) {
      setCustomError(es ? "Ya existe un campo con ese nombre." : "Já existe um campo com esse nome.");
      return;
    }
    const customField: CustomClientField = { id: `custom_${crypto.randomUUID()}`, label, mode: "optional" };
    setCustomDraft((current) => [...(current ?? settings.customClientFields), customField]);
    setDraft((current) => [...(current ?? initialIds), customField.id]);
    setCustomName("");
    setCustomError("");
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void save.run(async () => {
      const hasBirthDateAfterSave = slots.includes("birthDate");
      await saveCompanySettings(session.company.id, {
        clientFieldSlots: slots,
        customClientFields: customFields,
        birthdayRadar: hasBirthDateAfterSave ? (radarDraft ?? settings.birthdayRadar) : false,
      });
      setDraft(undefined);
      setCustomDraft(undefined);
      setRadarDraft(undefined);
    });
  }

  return <Card title={es ? "Datos de clientes" : "Dados de Clientes"}>
    <form className="space-y-6" onSubmit={submit}>
      <section className="space-y-3" aria-labelledby="active-client-fields-title">
        <div>
          <h3 id="active-client-fields-title" className="text-sm font-semibold text-ink">{es ? "Campos activos" : "Campos ativos"}</h3>
          <p className="mt-1 text-sm text-ink-secondary">{es ? "Estos campos aparecen en la ficha de cada cliente." : "Estes campos aparecem na ficha de cada cliente."}</p>
        </div>
        {activeFields.length ? <ul className="space-y-2">
          {activeFields.map(({ id, label }) => {
            const Icon = fieldIcon(id);
            return <li key={id} className="flex min-h-14 items-center gap-3 rounded-xl border border-border-subtle bg-subtle/40 px-3 py-2">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-surface text-ink-secondary"><Icon className="size-4" aria-hidden="true" /></span>
              <span className="min-w-0 flex-1 text-sm font-medium text-ink">{label}</span>
              <Button type="button" variant="ghost" className="size-10 min-h-10 min-w-10 p-0 text-ink-muted hover:text-rose-600 dark:hover:text-rose-400" aria-label={`${es ? "Eliminar campo" : "Remover campo"}: ${label}`} onClick={() => removeField(id)}><Trash2 className="size-4" aria-hidden="true" /></Button>
            </li>;
          })}
        </ul> : <div className="rounded-xl border border-dashed border-border-strong p-4 text-sm text-ink-secondary">{es ? "Aún no hay campos adicionales. Añade los que necesitas para tu equipo." : "Nenhum campo adicional ativo. Adicione os campos que sua equipe precisa."}</div>}
      </section>

      <section className="space-y-4 border-t border-border-subtle pt-5" aria-labelledby="add-client-field-title">
        <div>
          <h3 id="add-client-field-title" className="text-sm font-semibold text-ink">{es ? "Añadir campo" : "Adicionar campo"}</h3>
          <p className="mt-1 text-sm text-ink-secondary">{es ? "Elige un campo del catálogo o crea uno personalizado." : "Escolha um campo do catálogo ou crie um personalizado."}</p>
        </div>
        {groups.map(([groupId, groupLabel]) => {
          const groupOptions = availableFields.filter((field) => field.group === groupId);
          if (!groupOptions.length) return null;
          return <div key={groupId} className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{groupLabel}</h4>
            <div className="flex flex-wrap gap-2">
              {groupOptions.map(({ id, label }) => {
                const Icon = fieldIcon(id);
                return <button key={id} type="button" onClick={() => addField(id)} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-dashed border-border-strong px-3 text-sm text-ink-secondary transition-colors hover:border-accent hover:bg-accent/5 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
                  <Icon className="size-4" aria-hidden="true" /><span>{label}</span>
                </button>;
              })}
            </div>
          </div>;
        })}
        {!availableFields.length && <p className="text-sm text-ink-muted">{es ? "Todos los campos del catálogo ya están activos." : "Todos os campos do catálogo já estão ativos."}</p>}
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
          <input value={customName} maxLength={80} className="min-h-11 min-w-0 rounded-xl border border-border-strong bg-surface px-3 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/25" aria-label={es ? "Nombre del campo personalizado" : "Nome do campo personalizado"} placeholder={es ? "Nombre del campo personalizado" : "Nome do campo personalizado"} onChange={(event) => { setCustomName(event.target.value); setCustomError(""); }} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); createCustomField(); } }} />
          <Button type="button" variant="outline" className="min-h-11" disabled={!customName.trim()} onClick={createCustomField}><Plus className="size-4" aria-hidden="true" />{es ? "Crear" : "Criar"}</Button>
        </div>
        {customError && <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">{customError}</p>}
      </section>

      <section className="border-t border-border-subtle pt-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-medium text-ink">{es ? "Activar recordatorio de cumpleaños en el CRM" : "Ativar radar de aniversariantes no CRM"}</p>
            {!hasBirthDate && <p className="mt-1 text-sm text-ink-secondary">{es ? "Añade el campo Fecha de nacimiento para usar el radar." : "Adicione o campo Data de Nascimento para usar o radar."}</p>}
          </div>
          <input type="checkbox" role="switch" aria-label={es ? "Activar recordatorio de cumpleaños en el CRM" : "Ativar radar de aniversariantes no CRM"} checked={birthdayRadar} disabled={!hasBirthDate} className="settings-switch shrink-0 disabled:cursor-not-allowed disabled:opacity-50" onChange={(event) => setRadarDraft(event.target.checked)} />
        </div>
      </section>
      <div className="flex justify-end"><Save state={save} disabled={!dirty} /></div>
    </form>
  </Card>;
}


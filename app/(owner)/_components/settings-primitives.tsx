"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { ApiError } from "@/lib/api-client";
import { useLocale } from "@/lib/i18n/locale-context";

export type SaveEntry = { dirty: boolean; saving: boolean; submit: () => void };
export type SettingsSaveContextValue = { register: (form: HTMLFormElement, entry: SaveEntry | null) => void };
export const SettingsSaveContext = createContext<SettingsSaveContextValue | null>(null);

export function Card({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  return <section className="min-w-0 space-y-4 rounded-2xl border border-indigo-500/20 bg-gradient-to-br from-surface via-surface to-indigo-500/[0.04] p-5 shadow-xs dark:border-indigo-400/25 dark:from-surface dark:via-surface dark:to-indigo-500/[0.10] sm:p-6">
    <header className="flex items-center justify-between gap-3">
      <h2 className="text-title-sm font-bold text-ink">{title}</h2>
      {aside}
    </header>
    {children}
  </section>;
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="grid min-w-0 gap-1.5 text-sm font-medium text-ink">{label}{children}</label>;
}

export function Toggle({
  label,
  checked,
  onChange,
  disabled = false,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return <input type="checkbox" role="switch" aria-label={label} checked={checked} disabled={disabled} className="settings-switch shrink-0 disabled:cursor-not-allowed disabled:opacity-50" onChange={(event) => onChange(event.target.checked)} />;
}

export function Options<T extends string | number>({ label, values, value, onChange, render }: {
  label: string;
  values: readonly T[];
  value: T;
  onChange: (value: T) => void;
  render: (value: T) => ReactNode;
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

export function useSave() {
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

export function Save({ state, disabled }: { state: ReturnType<typeof useSave>; disabled?: boolean }) {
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

export type SaveState = ReturnType<typeof useSave>;


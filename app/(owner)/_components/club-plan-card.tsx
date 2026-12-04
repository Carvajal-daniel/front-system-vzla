"use client";

import { useId, useState } from "react";
import { Menu } from "@base-ui/react/menu";
import {
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  CirclePause,
  Clock3,
  Crown,
  MoreHorizontal,
  Pencil,
  Power,
  Repeat,
  Scissors,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatPriceFromCents } from "@/lib/format";
import type { Locale } from "@/lib/i18n";
import { clubLabel } from "@/lib/i18n/club";
import { resolveClubPlanCoverUrl, type ClubPlan } from "@/lib/online-payments";
import type { Service } from "@/lib/types/service";
import { summarizeClubDays } from "./club-plan-dialog";

export interface ClubPlanCardProps {
  plan: ClubPlan;
  services: Service[];
  locale: Locale;
  currency: string;
  viewMode: "grid" | "list";
  toggling?: boolean;
  onEdit: (plan: ClubPlan) => void;
  onRequestToggle: (plan: ClubPlan) => void;
}

export function ClubPlanCard({
  plan,
  services,
  locale,
  currency,
  viewMode,
  toggling = false,
  onEdit,
  onRequestToggle,
}: ClubPlanCardProps) {
  const text = clubLabel(locale);
  const resolvedCover = resolveClubPlanCoverUrl(plan.coverImageUrl);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  // Controle independente de revelação progressiva no modo grade.
  const [expanded, setExpanded] = useState(false);
  const detailsId = useId();
  const showImage = Boolean(resolvedCover && failedSrc !== resolvedCover);

  const includedServiceNames = plan.includedServiceIds.map(
    (id) => services.find((service) => service.id === id)?.name ?? text("Serviço indisponível"),
  );

  const daysSummary = summarizeClubDays(plan.allowedDaysOfWeek, locale);
  const servicesCountLabel =
    includedServiceNames.length === 0
      ? text("Nenhum serviço incluso")
      : `${includedServiceNames.length} ${includedServiceNames.length === 1 ? text("serviço") : text("serviços")}`;
  const graceLabel = `${plan.gracePeriodDays} ${plan.gracePeriodDays === 1 ? text("dia") : text("dias")}`;
  const monthlyLimitLabel =
    plan.maxMonthlyUses === null
      ? text("Ilimitado")
      : `${plan.maxMonthlyUses} ${plan.maxMonthlyUses === 1 ? text("uso") : text("usos")}`;

  const statusPill = (
    <span
      className={[
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-md shadow-xs",
        plan.active
          ? "border-[var(--status-success-border)] bg-[var(--status-success-bg)]/95 text-[var(--status-success-ink)]"
          : "border-[var(--status-neutral-border)] bg-[var(--status-neutral-bg)]/95 text-[var(--status-neutral-ink)]",
      ].join(" ")}
    >
      {plan.active ? (
        <CheckCircle2 className="size-3 shrink-0" aria-hidden="true" />
      ) : (
        <CirclePause className="size-3 shrink-0" aria-hidden="true" />
      )}
      {plan.active ? text("Ativo") : text("Inativo")}
    </span>
  );

  const contextMenu = (
    <Menu.Root>
      <Menu.Trigger
        aria-label={text("Mais ações")}
        disabled={toggling}
        className="inline-flex size-7 cursor-pointer items-center justify-center rounded-full border border-border-subtle/80 bg-surface/90 text-ink shadow-xs backdrop-blur-md transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50"
      >
        <MoreHorizontal className="size-4" aria-hidden="true" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner side="bottom" align="end" sideOffset={6} className="z-50">
          <Menu.Popup className="min-w-44 rounded-xl border border-border-subtle bg-surface p-1 text-ink shadow-lg outline-none">
            <Menu.Item
              onClick={() => onEdit(plan)}
              className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-ink outline-none transition-colors data-[highlighted]:bg-subtle"
            >
              <Pencil className="size-3.5 text-accent" aria-hidden="true" />
              {text("Editar plano")}
            </Menu.Item>
            <Menu.Item
              onClick={() => onRequestToggle(plan)}
              className={[
                "flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium outline-none transition-colors data-[highlighted]:bg-subtle",
                plan.active ? "text-[var(--status-danger-ink)]" : "text-[var(--status-success-ink)]",
              ].join(" ")}
            >
              <Power className="size-3.5" aria-hidden="true" />
              {plan.active ? text("Desativar plano") : text("Reativar plano")}
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );

  const coverBlock = (
    <div
      className={[
        "relative overflow-hidden bg-subtle",
        viewMode === "list"
          ? "h-40 w-full rounded-t-2xl @2xl:h-full @2xl:min-h-44 @2xl:rounded-l-2xl @2xl:rounded-tr-none"
          : "h-24 w-full rounded-t-2xl",
      ].join(" ")}
    >
      {showImage && resolvedCover ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={resolvedCover}
            alt={plan.name}
            onError={() => setFailedSrc(resolvedCover)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
          {/* Gradiente sutil no topo para garantir contraste da badge e menu sobre qualquer foto */}
          <div
            aria-hidden="true"
            className={[
              "pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-black/45 via-black/15 to-transparent",
              viewMode === "list" ? "h-16" : "h-12",
            ].join(" ")}
          />
        </>
      ) : (
        <div
          aria-hidden="true"
          className="relative flex h-full w-full items-center justify-center"
          style={{
            background:
              "linear-gradient(135deg, color-mix(in srgb, var(--accent-soft) 80%, var(--surface-subtle)) 0%, color-mix(in srgb, var(--accent-primary) 12%, var(--surface-subtle)) 100%)",
          }}
        >
          <div
            className="pointer-events-none absolute inset-0 opacity-35"
            style={{
              backgroundImage:
                "radial-gradient(circle at 1px 1px, color-mix(in srgb, var(--accent-primary) 35%, var(--border-strong)) 1px, transparent 0)",
              backgroundSize: "16px 16px",
            }}
          />
          <span
            className={[
              "relative flex items-center justify-center border border-[var(--accent-primary)]/25 bg-surface/92 text-[var(--accent-primary)] shadow-xs transition-transform duration-200 group-hover:scale-105 motion-reduce:group-hover:scale-100",
              viewMode === "list" ? "size-12 rounded-2xl" : "size-10 rounded-xl",
            ].join(" ")}
          >
            <Crown className={viewMode === "list" ? "size-6" : "size-5"} />
          </span>
        </div>
      )}

      {/* Ícone discreto do plano integrado no canto inferior esquerdo da capa */}
      {showImage && (
        <span
          aria-hidden="true"
          className={[
            "absolute flex size-7 items-center justify-center rounded-lg border border-border-subtle/60 bg-surface/88 text-accent shadow-xs backdrop-blur-md",
            viewMode === "list" ? "bottom-2.5 left-3" : "bottom-2 left-2.5",
          ].join(" ")}
        >
          <Crown className="size-3.5" />
        </span>
      )}

      {/* Estado + menu contextual no canto superior direito */}
      <div
        className={[
          "absolute flex items-center gap-1.5",
          viewMode === "list" ? "top-2.5 right-2.5" : "top-2 right-2",
        ].join(" ")}
      >
        {statusPill}
        {contextMenu}
      </div>
    </div>
  );

  const conditionsBlock = (
    <dl className="space-y-2 rounded-xl border border-border-subtle/70 bg-subtle/55 px-3 py-2.5 text-xs">
      <div className="flex items-center justify-between gap-3">
        <dt className="flex shrink-0 items-center gap-1.5 text-ink-secondary">
          <CalendarDays className="size-3.5 text-ink-muted" aria-hidden="true" />
          <span>{text("Dias permitidos")}</span>
        </dt>
        <dd className="min-w-0 truncate text-right font-medium text-ink">
          {daysSummary}
        </dd>
      </div>
      <div className="flex items-center justify-between gap-3">
        <dt className="flex shrink-0 items-center gap-1.5 text-ink-secondary">
          <Clock3 className="size-3.5 text-ink-muted" aria-hidden="true" />
          <span>{text("Tolerância de atraso")}</span>
        </dt>
        <dd className="text-right font-medium tabular-nums text-ink">{graceLabel}</dd>
      </div>
      <div className="flex items-center justify-between gap-3">
        <dt className="flex shrink-0 items-center gap-1.5 text-ink-secondary">
          <Repeat className="size-3.5 text-ink-muted" aria-hidden="true" />
          <span>{text("Limite mensal de usos")}</span>
        </dt>
        <dd className="text-right font-medium tabular-nums text-ink">{monthlyLimitLabel}</dd>
      </div>
    </dl>
  );

  const servicesBlock = (
    <div className="space-y-2">
      <h3 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
        <Scissors className="size-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
        <span>{text("Serviços inclusos")}</span>
      </h3>
      {includedServiceNames.length > 0 ? (
        <ul className="space-y-1.5">
          {includedServiceNames.map((serviceName, index) => (
            <li
              key={`${plan.id}-svc-${index}`}
              className="flex items-start gap-2 text-xs leading-snug text-ink-secondary"
            >
              <Check
                className="mt-0.5 size-3.5 shrink-0 text-[var(--accent-primary)]"
                aria-hidden="true"
              />
              <span className="min-w-0 break-words text-ink">{serviceName}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-ink-muted">{text("Nenhum serviço incluso")}</p>
      )}
    </div>
  );

  const actionsBlock = (
    <div className="mt-auto flex items-center gap-2 border-t border-border-subtle pt-3">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => onEdit(plan)}
        className="flex-1 cursor-pointer border-accent/40 text-accent hover:border-accent hover:bg-accent-soft hover:text-accent"
      >
        <Pencil className="size-3.5" aria-hidden="true" />
        {text("Editar plano")}
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={toggling}
        onClick={() => onRequestToggle(plan)}
        className={[
          "cursor-pointer px-2.5 text-xs font-medium",
          plan.active
            ? "text-ink-secondary hover:bg-[var(--status-danger-bg)] hover:text-[var(--status-danger-ink)]"
            : "text-[var(--status-success-ink)] hover:bg-[var(--status-success-bg)]",
        ].join(" ")}
      >
        {plan.active ? text("Desativar") : text("Reativar")}
      </Button>
    </div>
  );

  if (viewMode === "list") {
    return (
      <article
        className={[
          "group grid overflow-hidden rounded-2xl border border-border-subtle bg-surface transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--accent-primary)]/40 hover:shadow-md motion-reduce:hover:translate-y-0 @2xl:grid-cols-[240px_minmax(0,1fr)]",
          !plan.active ? "opacity-85" : "",
        ].join(" ")}
      >
        {coverBlock}

        <div className="flex min-w-0 flex-col gap-3.5 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-1">
              <h2 className="break-words text-base font-semibold tracking-tight text-ink">
                {plan.name}
              </h2>
              {plan.description && (
                <p className="line-clamp-2 break-words text-xs leading-relaxed text-ink-secondary">
                  {plan.description}
                </p>
              )}
            </div>
            <div className="shrink-0 text-right">
              <p className="text-xl font-bold tracking-tight tabular-nums text-ink sm:text-2xl">
                {formatPriceFromCents(plan.priceCents, locale, currency)}
                <span className="ml-1 text-xs font-medium text-ink-muted">{text("/mês")}</span>
              </p>
            </div>
          </div>

          <div className="grid gap-3 border-t border-border-subtle pt-3 @xl:grid-cols-2">
            {servicesBlock}
            {conditionsBlock}
          </div>

          {actionsBlock}
        </div>
      </article>
    );
  }

  return (
    <article
      className={[
        "group flex flex-col overflow-hidden rounded-2xl border border-border-subtle bg-surface transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--accent-primary)]/40 hover:shadow-md motion-reduce:hover:translate-y-0",
        !plan.active ? "opacity-85" : "",
      ].join(" ")}
    >
      {coverBlock}

      <div className="flex flex-col gap-3 p-3.5">
        {/* Cabeçalho compacto: título, resumo de 1 linha e preço mensal */}
        <div className="space-y-1.5">
          <div className="space-y-0.5">
            <h2 className="break-words text-base font-semibold tracking-tight text-ink">
              {plan.name}
            </h2>
            {plan.description && !expanded && (
              <p className="line-clamp-1 break-words text-xs leading-relaxed text-ink-secondary">
                {plan.description}
              </p>
            )}
          </div>
          <p className="text-xl font-bold tracking-tight tabular-nums text-ink">
            {formatPriceFromCents(plan.priceCents, locale, currency)}
            <span className="ml-1 text-xs font-medium text-ink-muted">{text("/mês")}</span>
          </p>
        </div>

        {/* Resumo compacto em pills + gatilho de revelação progressiva */}
        <div className="space-y-2 border-t border-border-subtle pt-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex max-w-full items-center gap-1 rounded-full border border-border-subtle bg-subtle/60 px-2 py-0.5 text-[11px] font-medium text-ink-secondary transition-colors group-hover:border-[var(--accent-primary)]/25">
              <Scissors className="size-3 shrink-0 text-[var(--accent-primary)]" aria-hidden="true" />
              <span className="truncate">{servicesCountLabel}</span>
            </span>
            <span className="inline-flex max-w-full items-center gap-1 rounded-full border border-border-subtle bg-subtle/60 px-2 py-0.5 text-[11px] font-medium text-ink-secondary transition-colors group-hover:border-[var(--accent-primary)]/25">
              <CalendarDays className="size-3 shrink-0 text-ink-muted" aria-hidden="true" />
              <span className="truncate">{daysSummary}</span>
            </span>
            <span className="inline-flex max-w-full items-center gap-1 rounded-full border border-border-subtle bg-subtle/60 px-2 py-0.5 text-[11px] font-medium tabular-nums text-ink-secondary transition-colors group-hover:border-[var(--accent-primary)]/25">
              <Repeat className="size-3 shrink-0 text-ink-muted" aria-hidden="true" />
              <span className="truncate">{monthlyLimitLabel}</span>
            </span>
          </div>

          <button
            type="button"
            aria-expanded={expanded}
            aria-controls={detailsId}
            onClick={() => setExpanded((prev) => !prev)}
            className="flex w-full cursor-pointer items-center justify-between rounded-lg px-2 py-1.5 text-xs font-medium text-ink-secondary transition-colors hover:bg-subtle hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
          >
            <span>{expanded ? text("Ocultar detalhes") : text("Ver detalhes")}</span>
            <ChevronDown
              className={[
                "size-3.5 shrink-0 transition-transform duration-200 motion-reduce:transition-none",
                expanded ? "rotate-180" : "",
              ].join(" ")}
              aria-hidden="true"
            />
          </button>
        </div>

        {/* Conteúdo expandido com animação fluida de altura via CSS grid */}
        <div
          id={detailsId}
          aria-hidden={!expanded}
          className={[
            "grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none",
            expanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
          ].join(" ")}
        >
          <div className="overflow-hidden">
            <div className="space-y-3 border-t border-border-subtle pt-3">
              {plan.description && (
                <p className="break-words text-xs leading-relaxed text-ink-secondary">
                  {plan.description}
                </p>
              )}
              {servicesBlock}
              {conditionsBlock}
            </div>
          </div>
        </div>

        {/* Ações alinhadas na base do card */}
        {actionsBlock}
      </div>
    </article>
  );
}

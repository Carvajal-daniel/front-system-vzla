"use client";

import type { CSSProperties, ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";

export type KpiCardVariant = "accent" | "success" | "warning" | "danger" | "neutral";
export type KpiCardValueTone = "default" | "accent" | "success" | "warning" | "danger";
export type KpiCardSize = "default" | "compact";

interface VariantTokens {
  cssVar: string;
  iconBoxClass: string;
  activeBorderClass: string;
}

const VARIANT_TOKENS: Record<KpiCardVariant, VariantTokens> = {
  accent: {
    cssVar: "var(--accent-primary)",
    iconBoxClass: "bg-accent-soft text-[var(--accent-primary)]",
    activeBorderClass: "border-[var(--accent-primary)]/50 ring-2 ring-[var(--accent-primary)]/20",
  },
  success: {
    cssVar: "var(--status-success)",
    iconBoxClass: "bg-[var(--status-success-bg)] text-[var(--status-success-ink)]",
    activeBorderClass:
      "border-[var(--status-success-border)] ring-2 ring-[var(--status-success)]/20",
  },
  warning: {
    cssVar: "var(--status-warning)",
    iconBoxClass: "bg-[var(--status-warning-bg)] text-[var(--status-warning-ink)]",
    activeBorderClass:
      "border-[var(--status-warning-border)] ring-2 ring-[var(--status-warning)]/20",
  },
  danger: {
    cssVar: "var(--status-danger)",
    iconBoxClass: "bg-[var(--status-danger-bg)] text-[var(--status-danger-ink)]",
    activeBorderClass:
      "border-[var(--status-danger-border)] ring-2 ring-[var(--status-danger)]/20",
  },
  neutral: {
    cssVar: "var(--border-strong)",
    iconBoxClass: "bg-subtle text-ink-secondary",
    activeBorderClass: "border-[var(--border-strong)] ring-2 ring-[var(--border-strong)]/25",
  },
};

const VALUE_TONE_CLASSES: Record<KpiCardValueTone, string> = {
  default: "text-ink",
  accent: "text-[var(--accent-primary)]",
  success: "text-[var(--status-success-ink)]",
  warning: "text-[var(--status-warning-ink)]",
  danger: "text-[var(--status-danger-ink)]",
};

export interface KpiCardProps {
  label: ReactNode;
  value: ReactNode;
  subtitle?: ReactNode;
  icon?: ReactNode;
  badge?: ReactNode;
  variant?: KpiCardVariant;
  valueTone?: KpiCardValueTone;
  size?: KpiCardSize;
  onClick?: () => void;
  active?: boolean;
  className?: string;
  valueClassName?: string;
  iconClassName?: string;
  "data-motion"?: string;
  children?: ReactNode;
}

/**
 * Card padrão de KPI / indicador do Design System.
 * Usa exclusivamente tokens semânticos via color-mix para suportar as 11 paletas e Light/Dark Mode.
 */
export function KpiCard({
  label,
  value,
  subtitle,
  icon,
  badge,
  variant = "accent",
  valueTone = "default",
  size = "default",
  onClick,
  active = false,
  className = "",
  valueClassName = "",
  iconClassName = "",
  "data-motion": dataMotion,
  children,
}: KpiCardProps) {
  const tokens = VARIANT_TOKENS[variant];
  const isCompact = size === "compact";

  const surfaceStyle: CSSProperties = {
    background: `linear-gradient(180deg, color-mix(in srgb, ${tokens.cssVar} 5%, var(--surface-elevated)) 0%, var(--surface-elevated) 100%)`,
  };

  const hairlineStyle: CSSProperties = {
    background: `color-mix(in srgb, ${tokens.cssVar} 65%, transparent)`,
  };

  const containerClasses = [
    "relative flex flex-col justify-between overflow-hidden rounded-2xl border text-left transition-all duration-200",
    "hover:-translate-y-0.5 hover:border-[var(--border-strong)] hover:shadow-sm motion-reduce:hover:translate-y-0",
    isCompact ? "gap-1.5 p-3" : "gap-2 p-4",
    active ? tokens.activeBorderClass : "border-border-subtle",
    onClick
      ? "w-full cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  const content = (
    <>
      {/* Filete superior semântico de 2px */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-0.5"
        style={hairlineStyle}
      />

      <div className="flex items-start justify-between gap-2">
        <span
          className={[
            "min-w-0 font-medium text-ink-secondary",
            isCompact ? "text-[11px] leading-snug" : "text-xs leading-snug",
          ].join(" ")}
        >
          {label}
        </span>

        {icon ? (
          <span
            className={[
              "flex shrink-0 items-center justify-center rounded-lg",
              isCompact ? "size-7" : "size-8",
              tokens.iconBoxClass,
              iconClassName,
            ]
              .filter(Boolean)
              .join(" ")}
          >
            {icon}
          </span>
        ) : badge ? (
          <div className="shrink-0">{badge}</div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
        <div
          className={[
            "min-w-0 font-bold tracking-tight tabular-nums",
            isCompact ? "text-lg sm:text-xl" : "text-2xl",
            VALUE_TONE_CLASSES[valueTone],
            valueClassName,
          ]
            .filter(Boolean)
            .join(" ")}
        >
          {value}
        </div>
        {icon && badge ? <div className="shrink-0">{badge}</div> : null}
      </div>

      {subtitle ? (
        <div
          className={[
            "text-ink-muted",
            isCompact ? "text-[11px] leading-snug" : "text-xs leading-snug",
          ].join(" ")}
        >
          {subtitle}
        </div>
      ) : null}

      {children}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        data-motion={dataMotion}
        className={containerClasses}
        style={surfaceStyle}
      >
        {content}
      </button>
    );
  }

  return (
    <div data-motion={dataMotion} className={containerClasses} style={surfaceStyle}>
      {content}
    </div>
  );
}

export interface KpiCardSkeletonProps {
  size?: KpiCardSize;
  className?: string;
}

export function KpiCardSkeleton({ size = "default", className = "" }: KpiCardSkeletonProps) {
  const isCompact = size === "compact";
  return (
    <div
      className={[
        "rounded-2xl border border-border-subtle bg-surface",
        isCompact ? "space-y-2 p-3" : "space-y-2.5 p-4",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="flex items-center justify-between gap-2">
        <Skeleton className={isCompact ? "h-3 w-20" : "h-3.5 w-28"} />
        <Skeleton className={isCompact ? "size-7 rounded-lg" : "size-8 rounded-lg"} />
      </div>
      <Skeleton className={isCompact ? "h-6 w-20" : "h-7 w-24"} />
      <Skeleton className={isCompact ? "h-2.5 w-28" : "h-3 w-36"} />
    </div>
  );
}

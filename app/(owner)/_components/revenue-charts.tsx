"use client";

import { useId, useState, type PointerEvent } from "react";
import { getCurrencyFormatter } from "@/lib/format";
import type { Locale } from "@/lib/i18n";
import { THEME_PALETTES, type ThemeMode, type ThemePalette } from "@/lib/theme-context";
import type { Currency } from "@/lib/types/finance";

// Mantido para compatibilidade de exportação; o medidor usa apenas o acento da paleta e trilho neutro (Etapa D2)
export const goalStageColors = [
  "var(--ink-muted)",
  "var(--ink-secondary)",
  "var(--ink-primary)",
  "var(--accent-primary)",
] as const;

const goalTrackColors = { light: "#E2E8F0", dark: "#27272A" };

export function revenueComparisonColors(palette: ThemePalette, mode: ThemeMode) {
  const swatch = THEME_PALETTES.find((item) => item.id === palette) ?? THEME_PALETTES[0];
  return {
    current: mode === "dark" ? swatch.swatchDark : swatch.swatchLight,
    // Regra D2: mês passado em cinza neutro (não roxo)
    previous: mode === "dark" ? "#71717A" : "#94A3B8",
  };
}

export function smoothPath(points: readonly (readonly [number, number])[]) {
  return points
    .map(([x, y], index) => {
      if (index === 0) return `M ${x} ${y}`;
      const [previousX, previousY] = points[index - 1];
      const offset = (x - previousX) / 3;
      return `C ${previousX + offset} ${previousY}, ${x - offset} ${y}, ${x} ${y}`;
    })
    .join(" ");
}

function revenueAxis(highest: number, lowest = 0) {
  const maximum = Math.max(highest, 0);
  const approximateStep = ((maximum - Math.min(lowest, 0)) || 10000) / 4;
  const magnitude = 10 ** Math.floor(Math.log10(approximateStep));
  const factor =
    [1, 2, 2.5, 5, 10].find((candidate) => candidate * magnitude >= approximateStep) ?? 10;
  const step = Math.max(1, factor * magnitude);
  const top = Math.ceil(maximum / step);
  const bottom = Math.floor(lowest / step);
  const intervals = Math.max(1, top - bottom);
  return {
    ceiling: (bottom + intervals) * step,
    floor: bottom * step,
    ticks: Array.from(
      { length: intervals + 1 },
      (_, index) => (bottom + intervals - index) * step,
    ),
  };
}

export function RevenueComparisonChart({
  points,
  locale,
  currency,
  labels,
  period,
  today,
  colors: comparisonColors,
}: {
  points: { date: string; previousDate: string; current: number; previous: number }[];
  locale: Locale;
  currency: Currency;
  labels: { chart: string; current: string; previous: string; today: string; dayOne: string };
  period: "week" | "month" | "30days";
  colors: { current: string; previous: string };
  today: string;
}) {
  const id = useId();
  const [pointerIndex, setPointerIndex] = useState<number | null>(null);
  const [keyboardIndex, setKeyboardIndex] = useState<number | null>(null);
  const lastIndex = points.length - 1;
  const activeIndex = pointerIndex ?? keyboardIndex;
  const active = activeIndex === null ? undefined : points[activeIndex];
  const values = points.flatMap(({ current, previous }) => [current, previous]);
  const { ceiling, floor, ticks } = revenueAxis(Math.max(0, ...values), Math.min(0, ...values));
  const x = (index: number) => (lastIndex > 0 ? (index / lastIndex) * 100 : 50);
  const y = (value: number) => ((ceiling - value) / (ceiling - floor)) * 100;
  const formatAxis = getCurrencyFormatter(locale, currency, 0);
  const formatValue = getCurrencyFormatter(locale, currency);
  const formatDate = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" });
  const formatShortDate = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
  const formatWeekday = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" });
  const series = (["previous", "current"] as const).map((key) => ({
    key,
    color: comparisonColors[key],
    path:
      lastIndex === 0
        ? `M 0 ${y(points[0][key])} H 100`
        : smoothPath(points.map((point, index) => [x(index), y(point[key])] as const)),
  }));
  const xTicks = points
    .map(({ date }, index) => ({ date, index }))
    .filter(
      ({ date, index }) =>
        period === "week" ||
        index === 0 ||
        index === lastIndex ||
        (lastIndex - index >= 4 &&
          (period === "30days" ? index % 5 === 0 : Number(date.slice(-2)) % 5 === 0)),
    );

  function selectPointer(event: PointerEvent<HTMLDivElement>) {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    if (width > 0) {
      setPointerIndex(
        Math.min(lastIndex, Math.max(0, Math.round(((event.clientX - left) / width) * lastIndex))),
      );
    }
  }

  return (
    <div className="mt-5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2">
      <div
        data-motion="fade"
        aria-hidden="true"
        className="flex h-52 flex-col items-end justify-between text-xs whitespace-nowrap text-ink-muted tabular-nums sm:h-60"
      >
        {ticks.map((tick) => (
          <span key={tick} className="flex h-0 items-center">
            {formatAxis.format(tick / 100)}
          </span>
        ))}
      </div>
      <div
        role="group"
        aria-label={labels.chart}
        aria-keyshortcuts="ArrowLeft ArrowRight Home End Escape"
        tabIndex={0}
        className="relative h-52 rounded-sm sm:h-60"
        onPointerMove={selectPointer}
        onPointerDown={selectPointer}
        onPointerLeave={() => setPointerIndex(null)}
        onPointerCancel={() => setPointerIndex(null)}
        onFocus={(event) => {
          if (event.currentTarget.matches(":focus-visible")) setKeyboardIndex(pointerIndex ?? 0);
        }}
        onBlur={() => setKeyboardIndex(null)}
        onKeyDown={(event) => {
          const index = activeIndex ?? 0;
          const shortcuts = new Map([
            ["ArrowLeft", Math.max(0, index - 1)],
            ["ArrowRight", Math.min(lastIndex, index + 1)],
            ["Home", 0],
            ["End", lastIndex],
            ["Escape", null],
          ]);
          const nextIndex = shortcuts.get(event.key);
          if (nextIndex === undefined) return;
          event.preventDefault();
          setPointerIndex(null);
          setKeyboardIndex(nextIndex);
        }}
      >
        <div
          data-motion="fade"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex flex-col justify-between"
        >
          {ticks.map((tick) => (
            <span key={tick} className="h-0 border-t border-dashed border-border-strong/60" />
          ))}
        </div>

        {/* Série do período anterior: cinza neutro, revelada primeiro via clip-path */}
        <svg
          data-motion="area-reveal-prev"
          aria-hidden="true"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
        >
          <defs>
            <linearGradient id={`${id}-previous`} x2="0" y2="1">
              <stop stopColor={series[0].color} stopOpacity=".16" />
              <stop offset="100%" stopColor={series[0].color} stopOpacity=".01" />
            </linearGradient>
          </defs>
          <path d={`${series[0].path} V ${y(0)} H 0 Z`} fill={`url(#${id}-previous)`} />
          <path
            d={series[0].path}
            fill="none"
            stroke={series[0].color}
            strokeWidth={2}
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>

        {/* Série do período atual: acento, revelada 150ms após a anterior via clip-path */}
        <svg
          data-motion="area-reveal-curr"
          aria-hidden="true"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
        >
          <defs>
            <linearGradient id={`${id}-current`} x2="0" y2="1">
              <stop stopColor={series[1].color} stopOpacity=".22" />
              <stop offset="100%" stopColor={series[1].color} stopOpacity=".02" />
            </linearGradient>
          </defs>
          <path d={`${series[1].path} V ${y(0)} H 0 Z`} fill={`url(#${id}-current)`} />
          <path
            d={series[1].path}
            fill="none"
            stroke={series[1].color}
            strokeWidth={2.5}
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>

        {active && activeIndex !== null && (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 border-l border-dashed border-border-strong"
              style={{ left: `${x(activeIndex)}%` }}
            />
            {series.map(({ key, color }) => (
              <span
                key={key}
                aria-hidden="true"
                className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border border-surface ${key === "current" ? "size-3" : "size-2.5"}`}
                style={{ backgroundColor: color, left: `${x(activeIndex)}%`, top: `${y(active[key])}%` }}
              />
            ))}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute z-10 w-64 max-w-full rounded-xl border border-border-subtle bg-surface p-3 text-xs shadow-lg transition-opacity duration-120"
              style={{
                left: `clamp(0px, calc(${x(activeIndex)}% - 8rem), calc(100% - min(16rem, 100%)))`,
                top: `${Math.max(3, Math.min(46, Math.min(y(active.current), y(active.previous)) - 38))}%`,
              }}
            >
              <p className="mb-2 font-semibold text-ink">{formatDate.format(new Date(active.date))}</p>
              <div className="grid grid-cols-2 gap-2">
                {(["current", "previous"] as const).map((key) => (
                  <div key={key}>
                    <p className="flex items-center gap-1.5 text-ink-secondary">
                      <span
                        className="size-2 shrink-0 rounded-full"
                        style={{ backgroundColor: comparisonColors[key] }}
                      />
                      {labels[key]}
                    </p>
                    <p className="mt-1 font-semibold text-ink tabular-nums">
                      {formatValue.format(active[key] / 100)}
                    </p>
                    {key === "previous" && active.previousDate !== active.date && (
                      <p className="text-ink-secondary">{formatDate.format(new Date(active.previousDate))}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
        <span className="sr-only" aria-live="polite">
          {keyboardIndex !== null && active
            ? `${formatDate.format(new Date(active.date))}. ${labels.current}: ${formatValue.format(active.current / 100)}. ${labels.previous}, ${formatDate.format(new Date(active.previousDate))}: ${formatValue.format(active.previous / 100)}.`
            : ""}
        </span>
      </div>
      <div
        data-motion="fade"
        aria-hidden="true"
        className="relative col-start-2 h-4 text-xs whitespace-nowrap text-ink-muted"
      >
        {xTicks.map(({ date, index }, tickIndex) => {
          const label =
            date === today
              ? labels.today
              : {
                  week: () => formatWeekday.format(new Date(date)),
                  month: () => labels.dayOne.replace("1", String(Number(date.slice(-2)))),
                  "30days": () => formatShortDate.format(new Date(date)),
                }[period]();
          const alignment =
            lastIndex === 0 || (index !== 0 && index !== lastIndex)
              ? "-translate-x-1/2"
              : index === lastIndex
                ? "-translate-x-full"
                : "";
          const hiddenOnMobile =
            period !== "week" && index !== 0 && index !== lastIndex && tickIndex % 2 === 0;
          return (
            <span
              key={date}
              className={`absolute ${alignment} ${hiddenOnMobile ? "hidden sm:block" : ""}`}
              style={{ left: `${x(index)}%` }}
            >
              {label}
            </span>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Medidor de meta mensal (Etapa D2): arco único no acento sobre trilho neutro.
 * Acima de 100%, o arco encerra em 100% e o excedente aparece apenas no número com count-up.
 */
export function GoalGauge({
  ratio,
  percentage,
  caption,
  mode,
}: {
  ratio: number;
  percentage: string;
  caption: string;
  mode: ThemeMode;
}) {
  const clamped = Math.max(0, Math.min(1, ratio));
  const arcPath = "M 24 114 A 96 96 0 0 1 216 114";

  return (
    <div className="relative mx-auto w-full max-w-64">
      <svg viewBox="0 0 240 125" className="block w-full" aria-hidden="true">
        <path
          d={arcPath}
          pathLength="1"
          fill="none"
          stroke={goalTrackColors[mode]}
          strokeWidth="18"
          strokeLinecap="round"
        />
        {clamped > 0 && (
          <path
            d={arcPath}
            pathLength="1"
            fill="none"
            stroke="var(--accent-primary)"
            strokeWidth="18"
            strokeLinecap="round"
            strokeDasharray={`${clamped} 1`}
            data-motion="gauge-arc"
            data-gauge-ratio={clamped}
          />
        )}
      </svg>
      <div className="absolute inset-x-[18%] bottom-[12%] text-center">
        <strong
          data-motion="count"
          className="block text-2xl leading-tight font-bold tracking-tight break-words text-ink tabular-nums sm:text-3xl"
        >
          {percentage}
        </strong>
        {caption && <p className="text-xs text-ink-secondary">{caption}</p>}
      </div>
    </div>
  );
}

/**
 * Barras de Faturamento mensal (Etapa D2): planas, cantos superiores de 4px,
 * acento no mês atual (última coluna) e neutro nos meses anteriores, crescendo com scaleY.
 */
export function RevenueColumns({
  columns,
  locale,
  currency,
}: {
  columns: { id: string; label: string; shortLabel: string; amountInCents: number }[];
  locale: string;
  currency: Currency;
  palette: ThemePalette;
}) {
  const axisCurrency = getCurrencyFormatter(locale, currency, 0);
  const exactCurrency = getCurrencyFormatter(locale, currency);
  const { ceiling, ticks } = revenueAxis(
    Math.max(0, ...columns.map((column) => column.amountInCents)),
  );

  return (
    <div className="mt-6 mb-6 grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 sm:gap-x-3">
      <div
        aria-hidden="true"
        className="flex h-44 flex-col items-end justify-between text-xs whitespace-nowrap text-ink-muted tabular-nums"
      >
        {ticks.map((tick) => (
          <span key={tick} className="flex h-0 items-center">
            {axisCurrency.format(tick / 100)}
          </span>
        ))}
      </div>
      <div className="relative h-44">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex flex-col justify-between"
        >
          {ticks.map((tick) => (
            <span
              key={tick}
              className={`h-0 border-t border-border-strong ${tick > 0 ? "border-dashed opacity-60" : ""}`}
            />
          ))}
        </div>
        <div
          className="grid h-full items-end gap-2 px-1"
          style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}
        >
          {columns.map(({ id, label, shortLabel, amountInCents }, index) => {
            const amount = exactCurrency.format(amountInCents / 100);
            const fraction = Math.max(0, Math.min(1, amountInCents / ceiling));
            const isCurrentMonth = index === columns.length - 1;
            const tooltipPosition =
              index < 2
                ? "left-0"
                : index >= columns.length - 2
                  ? "right-0"
                  : "left-1/2 -translate-x-1/2";

            return (
              <div
                key={id}
                role="img"
                aria-label={`${label}, ${amount}`}
                tabIndex={0}
                className="group relative flex h-full min-w-0 items-end justify-center"
              >
                <div
                  data-motion="bar-y"
                  className={`h-full w-[72%] max-w-11 origin-bottom rounded-t-[4px] transition-[transform,opacity] duration-[250ms] group-hover:opacity-90 ${
                    isCurrentMonth ? "bg-accent" : "bg-border-strong/55"
                  }`}
                  style={{
                    transform: `scaleY(${fraction === 0 ? 0 : Math.max(0.03, fraction)})`,
                  }}
                />
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 top-full mt-2 text-center text-xs whitespace-nowrap text-ink-muted"
                >
                  {shortLabel}
                </span>
                <span
                  aria-hidden="true"
                  style={{ bottom: `calc(${fraction * 100}% + 0.5rem)` }}
                  className={`pointer-events-none absolute z-10 hidden whitespace-nowrap rounded-lg border border-border-strong bg-surface px-2.5 py-1.5 text-xs shadow-lg group-hover:block group-focus:block ${tooltipPosition}`}
                >
                  <span className="block text-ink-secondary">{label}</span>
                  <strong className="block text-ink tabular-nums">{amount}</strong>
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

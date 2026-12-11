"use client";

import gsap from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

/**
 * Avaliador determinístico de curva cubic-bezier(x1, y1, x2, y2) para GSAP,
 * garantindo desaceleração natural estilo Apple/Linear sem overshoot ou pacotes extras.
 */
function createCubicBezierEase(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): (progress: number) => number {
  const sampleCurveX = (t: number) => ((1 - 3 * x2 + 3 * x1) * t + (3 * x2 - 6 * x1)) * t * t + 3 * x1 * t;
  const sampleCurveY = (t: number) => ((1 - 3 * y2 + 3 * y1) * t + (3 * y2 - 6 * y1)) * t * t + 3 * y1 * t;
  const sampleDerivativeX = (t: number) => (3 * (1 - 3 * x2 + 3 * x1) * t + 2 * (3 * x2 - 6 * x1)) * t + 3 * x1;

  return (progress: number) => {
    if (progress <= 0) return 0;
    if (progress >= 1) return 1;

    let t = progress;
    for (let i = 0; i < 6; i++) {
      const dx = sampleCurveX(t) - progress;
      if (Math.abs(dx) < 1e-5) break;
      const d = sampleDerivativeX(t);
      if (Math.abs(d) < 1e-6) break;
      t -= dx / d;
    }

    if (t < 0 || t > 1) {
      let lo = 0;
      let hi = 1;
      t = progress;
      for (let i = 0; i < 12; i++) {
        const x = sampleCurveX(t);
        if (Math.abs(x - progress) < 1e-5) break;
        if (progress > x) lo = t;
        else hi = t;
        t = (lo + hi) * 0.5;
      }
    }

    return sampleCurveY(t);
  };
}

// Curva padrão de desaceleração natural: cubic-bezier(0.22, 1, 0.36, 1)
export const APPLE_EASE_CSS = "cubic-bezier(0.22, 1, 0.36, 1)";
export const APPLE_EASE_TUPLE: [number, number, number, number] = [0.22, 1, 0.36, 1];
export const APPLE_EASE = createCubicBezierEase(0.22, 1, 0.36, 1);

/**
 * Constantes centralizadas de tempo e curva para toda a camada de movimento.
 * Durações calibradas para leitura confortável (380-480ms entradas, 650-850ms contadores)
 * e stagger suave (35-45ms por item com teto máximo de 320ms).
 */
export const MOTION = {
  ease: {
    enter: APPLE_EASE,
    bar: APPLE_EASE,
    subtle: APPLE_EASE,
  },
  duration: {
    shellSidebar: 0.32,
    shellHeader: 0.26,
    page: 0.4,
    card: 0.52,
    list: 0.52,
    fade: 0.52,
    revisit: 0.24,
    bar: 0.72,
    count: 0.9,
    countUpdate: 0.25,
    filterFade: 0.25,
    sparklineLine: 0.8,
    sparklineArea: 0.42,
    areaReveal: 0.85,
    gaugeArc: 0.8,
    deltaFade: 0.28,
  },
  blocks: {
    block1: { delay: 0, duration: 0.52, y: 8 },
    block2: { delay: 0.09, duration: 0.54, y: 8 },
    block3: { delay: 0.18, duration: 0.52, y: 8 },
  },
  delay: {
    chart: 0.09,
    sparklineArea: 0.24,
    currentAreaOffset: 0.12,
  },
  stagger: {
    cards: 0.04,
    list: 0.038,
    bars: 0.04,
    maxTotal: 0.32,
  },
  offset: {
    card: 8,
    list: 8,
    fade: 8,
    revisit: 4,
  },
  maxListItems: 10,
} as const;

/**
 * Calcula o intervalo de stagger por item respeitando o teto máximo (320ms)
 * para que listas longas nunca acumulem atraso perceptível nos últimos itens.
 */
export function cappedStagger(
  itemCount: number,
  stepSeconds: number,
  maxTotalSeconds: number = MOTION.stagger.maxTotal,
): number {
  if (itemCount <= 1) return 0;
  return Math.min(stepSeconds, maxTotalSeconds / (itemCount - 1));
}

export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: no-preference)";

export { gsap, useGSAP };

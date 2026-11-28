"use client";

import gsap from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

/**
 * Constantes centralizadas de tempo e curva para a camada global de movimento (Etapa D2).
 * Apenas expo.out para entradas e power2.inOut para barras/progressos (sem elastic/bounce).
 */
export const MOTION = {
  ease: {
    enter: "expo.out",
    bar: "power2.inOut",
    subtle: "power2.out",
  },
  duration: {
    shellSidebar: 0.3,
    shellHeader: 0.24,
    card: 0.44,
    list: 0.4,
    fade: 0.36,
    revisit: 0.2,
    bar: 0.7,
    count: 0.75,
    sparklineLine: 0.8,
    sparklineArea: 0.4,
    areaReveal: 1.0,
    gaugeArc: 0.9,
    deltaFade: 0.2,
  },
  delay: {
    chart: 0.1,
    sparklineArea: 0.3,
    currentAreaOffset: 0.15,
  },
  stagger: {
    cards: 0.06,
    list: 0.05,
    bars: 0.06,
  },
  maxListItems: 10,
} as const;

export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: no-preference)";

export { gsap, useGSAP };

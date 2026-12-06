"use client";

import { useReducedMotion } from "framer-motion";

// Curva ease-out forte (Emil Kowalski) padrão para toda a Landing Page.
export const LANDING_EASE = [0.23, 1, 0.32, 1] as const;

/**
 * Desliza suavemente até uma seção da página respeitando prefers-reduced-motion.
 */
export function scrollToLandingSection(
  targetId: string,
  reducedMotion: boolean,
) {
  const element = document.getElementById(targetId);
  if (!element) return;
  element.scrollIntoView({
    behavior: reducedMotion ? "auto" : "smooth",
    block: "start",
  });
}

export function useLandingReducedMotion() {
  return Boolean(useReducedMotion());
}

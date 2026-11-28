"use client";

import { useRef } from "react";
import type { RefObject } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

/**
 * Constantes centralizadas de tempo e curva para animações GSAP.
 * Apenas easings naturais (sem elastic/bounce) e durações contidas.
 */
export const MOTION = {
  ease: {
    out: "power3.out",
    subtle: "power2.out",
  },
  duration: {
    reveal: 0.24,
    stagger: 0.04,
    countUp: 0.6,
    barChart: 0.58,
    barProgress: 0.4,
    drawer: 0.24,
    modal: 0.18,
    tabCrossfade: 0.15,
    messageIn: 0.18,
    emptyToChat: 0.22,
  },
  maxStaggerItems: 8,
} as const;

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: no-preference)";

export interface UseRevealOptions {
  /** Seletor dos filhos a revelar dentro do container. Padrão: `[data-motion-reveal]`. */
  selector?: string;
  /** Deslocamento vertical inicial em pixels. Padrão: `8`. */
  y?: number;
  /** Duração em segundos. Padrão: `0.24`. */
  duration?: number;
  /** Intervalo de stagger em segundos. Padrão: `0.04`. */
  stagger?: number;
  /** Máximo de itens animados em stagger (o restante permanece imediatamente visível). */
  maxItems?: number;
  /** Controla quando o componente está pronto com dados para animar a primeira exibição. */
  ready?: boolean;
}

/**
 * Revela elementos filhos (fade + leve deslocamento vertical) uma única vez na primeira exibição.
 * Atualizações de dados, filtros e polling não reiniciam a animação.
 */
export function useReveal(
  containerRef: RefObject<HTMLElement | null>,
  {
    selector = "[data-motion-reveal]",
    y = 8,
    duration = MOTION.duration.reveal,
    stagger = MOTION.duration.stagger,
    maxItems = MOTION.maxStaggerItems,
    ready = true,
  }: UseRevealOptions = {},
) {
  const hasAnimatedRef = useRef(false);

  useGSAP(
    () => {
      if (!ready || hasAnimatedRef.current || !containerRef.current) return;
      const targets = Array.from(
        containerRef.current.querySelectorAll<HTMLElement>(selector),
      ).slice(0, maxItems);
      if (targets.length === 0) return;

      hasAnimatedRef.current = true;
      const mm = gsap.matchMedia();
      mm.add(REDUCED_MOTION_QUERY, () => {
        gsap.from(targets, {
          opacity: 0,
          y,
          duration,
          stagger,
          ease: MOTION.ease.out,
          clearProps: "opacity,transform",
        });
      });
    },
    { scope: containerRef, dependencies: [ready] },
  );
}

export interface UseBarGrowOptions {
  /** Direção do crescimento: `"x"` (esquerda -> direita) ou `"y"` (baixo -> cima). */
  axis?: "x" | "y";
  /** Seletor das barras dentro do container. Padrão: `[data-motion-bar]`. */
  selector?: string;
  /** Duração em segundos. Padrão: `0.4` para `"x"` e `0.58` para `"y"`. */
  duration?: number;
  /** Stagger curto entre barras em segundos. */
  stagger?: number;
  /** Só dispara quando os dados estiverem prontos. */
  ready?: boolean;
}

/**
 * Anima barras de gráfico ou progresso usando exclusivamente `scaleX`/`scaleY`
 * com `transformOrigin` adequado, apenas na primeira exibição.
 */
export function useBarGrow(
  containerRef: RefObject<HTMLElement | null>,
  {
    axis = "x",
    selector = "[data-motion-bar]",
    duration,
    stagger,
    ready = true,
  }: UseBarGrowOptions = {},
) {
  const hasAnimatedRef = useRef(false);

  useGSAP(
    () => {
      if (!ready || hasAnimatedRef.current || !containerRef.current) return;
      const targets = Array.from(
        containerRef.current.querySelectorAll<HTMLElement>(selector),
      );
      if (targets.length === 0) return;

      hasAnimatedRef.current = true;
      const resolvedDuration =
        duration ??
        (axis === "y" ? MOTION.duration.barChart : MOTION.duration.barProgress);
      const resolvedStagger = stagger ?? (axis === "y" ? 0.015 : 0.04);

      const mm = gsap.matchMedia();
      mm.add(REDUCED_MOTION_QUERY, () => {
        gsap.from(targets, {
          ...(axis === "y" ? { scaleY: 0 } : { scaleX: 0 }),
          transformOrigin: axis === "y" ? "bottom center" : "left center",
          duration: resolvedDuration,
          stagger: resolvedStagger,
          ease: MOTION.ease.out,
        });
      });
    },
    { scope: containerRef, dependencies: [ready] },
  );
}

export interface UseCountUpOptions {
  /** Formata o número intermediário durante o count-up. */
  format: (value: number) => string;
  /** Duração em segundos. Padrão: `0.6` (600ms). */
  duration?: number;
  /** Controla se os dados já chegaram. */
  ready?: boolean;
  /** Desativa o count-up (ex.: valores sensíveis ocultos). */
  disabled?: boolean;
}

/**
 * Executa count-up numérico leve (600ms) diretamente no nó DOM sem causar re-renders por frame.
 * Mantém o valor final já renderizado no SSR/React para evitar flash de conteúdo vazio e
 * não reinicia ao trocar filtros ou atualizar dados.
 */
export function useCountUp(
  elementRef: RefObject<HTMLElement | null>,
  targetValue: number,
  {
    format,
    duration = MOTION.duration.countUp,
    ready = true,
    disabled = false,
  }: UseCountUpOptions,
) {
  const hasAnimatedRef = useRef(false);
  const formatRef = useRef(format);
  formatRef.current = format;

  useGSAP(
    () => {
      if (
        !ready ||
        disabled ||
        hasAnimatedRef.current ||
        !elementRef.current ||
        !Number.isFinite(targetValue)
      ) {
        return;
      }

      hasAnimatedRef.current = true;
      const el = elementRef.current;
      const mm = gsap.matchMedia();
      mm.add(REDUCED_MOTION_QUERY, () => {
        const proxy = { value: 0 };
        gsap.to(proxy, {
          value: targetValue,
          duration,
          ease: MOTION.ease.subtle,
          onUpdate: () => {
            el.textContent = formatRef.current(proxy.value);
          },
          onComplete: () => {
            el.textContent = formatRef.current(targetValue);
          },
        });
      });
    },
    { dependencies: [ready, disabled, targetValue] },
  );
}

export interface UseDrawerMotionOptions {
  /** Lado de entrada do drawer (`"right"` ou `"left"`) ou `"modal"` (scale + fade). */
  variant?: "right" | "left" | "modal";
  /** Duração em segundos. */
  duration?: number;
}

/**
 * Utilitário GSAP opcional para drawers/modais quando não há transição CSS via Base UI.
 * Mantém foco e Escape livres durante toda a animação e respeita `prefers-reduced-motion`.
 */
export function useDrawerMotion(
  panelRef: RefObject<HTMLElement | null>,
  overlayRef: RefObject<HTMLElement | null>,
  open: boolean,
  { variant = "right", duration }: UseDrawerMotionOptions = {},
) {
  useGSAP(
    () => {
      if (!open) return;
      const panel = panelRef.current;
      const overlay = overlayRef.current;
      if (!panel && !overlay) return;

      const resolvedDuration =
        duration ??
        (variant === "modal" ? MOTION.duration.modal : MOTION.duration.drawer);

      const mm = gsap.matchMedia();
      mm.add(REDUCED_MOTION_QUERY, () => {
        if (overlay) {
          gsap.from(overlay, {
            opacity: 0,
            duration: 0.16,
            ease: MOTION.ease.subtle,
            clearProps: "opacity",
          });
        }
        if (panel) {
          if (variant === "modal") {
            gsap.from(panel, {
              opacity: 0,
              scale: 0.97,
              duration: resolvedDuration,
              ease: MOTION.ease.out,
              clearProps: "opacity,transform",
            });
          } else {
            gsap.from(panel, {
              xPercent: variant === "right" ? 100 : -100,
              duration: resolvedDuration,
              ease: MOTION.ease.out,
              clearProps: "transform",
            });
          }
        }
      });
    },
    { dependencies: [open, variant, duration] },
  );
}

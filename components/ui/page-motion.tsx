"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { gsap, MOTION, REDUCED_MOTION_QUERY, useGSAP } from "@/lib/motion";

// Rotas já visitadas na sessão: revisitas usam entrada curta de 200ms sem repetir a coreografia completa
const visitedOwnerRoutes = new Set<string>();

function parseNumericDisplay(raw: string): {
  prefix: string;
  suffix: string;
  target: number;
  decimals: number;
  useComma: boolean;
  useThousands: boolean;
} | null {
  const trimmed = raw.trim();
  const match = trimmed.match(/^([^\d-]*)(-?\d[\d.,]*)(.*)$/);
  if (!match) return null;
  const [, prefix, numStr, suffix] = match;
  const hasComma = numStr.includes(",");
  const hasDot = numStr.includes(".");

  let normalized = numStr;
  let decimals = 0;
  let useComma = false;
  let useThousands = false;

  if (hasComma && hasDot) {
    // Formato pt-BR: 1.234,56
    useComma = true;
    useThousands = true;
    const parts = numStr.split(",");
    decimals = parts[1]?.length ?? 0;
    normalized = numStr.replace(/\./g, "").replace(",", ".");
  } else if (hasComma) {
    useComma = true;
    const parts = numStr.split(",");
    decimals = parts[1]?.length ?? 0;
    normalized = numStr.replace(",", ".");
  } else if (hasDot) {
    const parts = numStr.split(".");
    if (parts.length > 2 || (parts[1] && parts[1].length === 3)) {
      // Separador de milhar pt-BR sem centavos (ex.: R$ 4.245)
      useThousands = true;
      normalized = numStr.replace(/\./g, "");
    } else {
      decimals = parts[1]?.length ?? 0;
    }
  }

  const target = Number(normalized);
  if (!Number.isFinite(target)) return null;
  return { prefix, suffix, target, decimals, useComma, useThousands };
}

function formatNumericDisplay(
  value: number,
  meta: NonNullable<ReturnType<typeof parseNumericDisplay>>,
): string {
  const fixed = value.toFixed(meta.decimals);
  let [intPart, decPart] = fixed.split(".");
  if (meta.useThousands) {
    intPart = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  }
  const numOut = decPart
    ? `${intPart}${meta.useComma ? "," : "."}${decPart}`
    : intPart;
  return `${meta.prefix}${numOut}${meta.suffix}`;
}

function animateUnprocessedElements(root: HTMLElement, isRevisit: boolean) {
  const mm = gsap.matchMedia();
  mm.add(REDUCED_MOTION_QUERY, () => {
    const durationScale = isRevisit ? 0.5 : 1;

    // 1. Stagger de cards e blocos (fade + 14px + scale 0.985 -> 1)
    const staggerContainers = Array.from(
      root.querySelectorAll<HTMLElement>(
        '[data-motion="stagger"]:not([data-motion-done])',
      ),
    );
    for (const container of staggerContainers) {
      const children = Array.from(container.children).filter(
        (el): el is HTMLElement => el instanceof HTMLElement,
      );
      container.dataset.motionDone = "true";
      if (children.length === 0) continue;

      gsap.from(children.slice(0, 12), {
        opacity: 0,
        y: isRevisit ? 8 : 14,
        scale: 0.985,
        duration: isRevisit ? MOTION.duration.revisit : MOTION.duration.card,
        stagger: isRevisit ? 0.025 : MOTION.stagger.cards,
        ease: MOTION.ease.enter,
        clearProps: "opacity,transform",
      });
    }

    // 2. Listas: anima apenas as 10 primeiras linhas
    const listContainers = Array.from(
      root.querySelectorAll<HTMLElement>(
        '[data-motion="list"]:not([data-motion-done])',
      ),
    );
    for (const container of listContainers) {
      const rows = Array.from(container.children)
        .filter((el): el is HTMLElement => el instanceof HTMLElement)
        .slice(0, MOTION.maxListItems);
      container.dataset.motionDone = "true";
      if (rows.length === 0) continue;

      gsap.from(rows, {
        opacity: 0,
        y: isRevisit ? 6 : 12,
        duration: isRevisit ? MOTION.duration.revisit : MOTION.duration.list,
        stagger: isRevisit ? 0.02 : MOTION.stagger.list,
        ease: MOTION.ease.enter,
        clearProps: "opacity,transform",
      });
    }

    // 3. Fade simples de blocos
    const fadeItems = Array.from(
      root.querySelectorAll<HTMLElement>(
        '[data-motion="fade"]:not([data-motion-done])',
      ),
    );
    if (fadeItems.length > 0) {
      for (const el of fadeItems) el.dataset.motionDone = "true";
      gsap.from(fadeItems, {
        opacity: 0,
        y: isRevisit ? 6 : 12,
        duration: isRevisit ? MOTION.duration.revisit : MOTION.duration.fade,
        stagger: 0.05,
        ease: MOTION.ease.enter,
        clearProps: "opacity,transform",
      });
    }

    // 4. Setas/badges de variação dos KPIs (fade 200ms após o número)
    const deltas = Array.from(
      root.querySelectorAll<HTMLElement>(
        '[data-motion="kpi-delta"]:not([data-motion-done])',
      ),
    );
    if (deltas.length > 0) {
      for (const el of deltas) el.dataset.motionDone = "true";
      gsap.from(deltas, {
        opacity: 0,
        duration: MOTION.duration.deltaFade,
        delay: isRevisit ? 0.1 : 0.35,
        stagger: 0.06,
        ease: MOTION.ease.enter,
        clearProps: "opacity",
      });
    }

    // 5. Barras horizontais (scaleX) e verticais (scaleY)
    const barsX = Array.from(
      root.querySelectorAll<HTMLElement>(
        '[data-motion="bar"]:not([data-motion-done]), [data-motion="bar-x"]:not([data-motion-done])',
      ),
    );
    if (barsX.length > 0) {
      for (const el of barsX) el.dataset.motionDone = "true";
      gsap.from(barsX, {
        scaleX: 0,
        transformOrigin: "left center",
        duration: MOTION.duration.bar * durationScale,
        delay: MOTION.delay.chart,
        stagger: MOTION.stagger.bars,
        ease: MOTION.ease.bar,
      });
    }

    const barsY = Array.from(
      root.querySelectorAll<HTMLElement>(
        '[data-motion="bar-y"]:not([data-motion-done])',
      ),
    );
    if (barsY.length > 0) {
      for (const el of barsY) el.dataset.motionDone = "true";
      gsap.from(barsY, {
        scaleY: 0,
        transformOrigin: "bottom center",
        duration: MOTION.duration.bar * durationScale,
        delay: MOTION.delay.chart,
        stagger: MOTION.stagger.bars,
        ease: MOTION.ease.bar,
      });
    }

    // 6. Contadores numéricos (count-up diretamente no DOM, sem re-renders)
    const counts = Array.from(
      root.querySelectorAll<HTMLElement>(
        '[data-motion="count"]:not([data-motion-done])',
      ),
    );
    for (const el of counts) {
      const originalText = el.textContent ?? "";
      el.dataset.motionDone = "true";
      if (!originalText || originalText.includes("•")) continue;
      const meta = parseNumericDisplay(originalText);
      if (!meta || meta.target === 0) continue;

      const proxy = { val: 0 };
      gsap.to(proxy, {
        val: meta.target,
        duration: MOTION.duration.count * durationScale,
        delay: MOTION.delay.chart,
        ease: MOTION.ease.bar,
        onUpdate: () => {
          el.textContent = formatNumericDisplay(proxy.val, meta);
        },
        onComplete: () => {
          el.textContent = originalText;
        },
      });
    }

    // 7. Sparklines SVG (linha se desenha em 800ms; área entra com fade após 300ms)
    const sparkLines = Array.from(
      root.querySelectorAll<SVGGeometryElement>(
        '[data-motion="sparkline-line"]:not([data-motion-done])',
      ),
    );
    for (const line of sparkLines) {
      line.dataset.motionDone = "true";
      const length =
        typeof line.getTotalLength === "function" ? line.getTotalLength() : 0;
      if (length > 0) {
        gsap.fromTo(
          line,
          { strokeDasharray: length, strokeDashoffset: length },
          {
            strokeDashoffset: 0,
            duration: MOTION.duration.sparklineLine * durationScale,
            delay: MOTION.delay.chart,
            ease: MOTION.ease.bar,
            clearProps: "strokeDasharray,strokeDashoffset",
          },
        );
      }
    }

    const sparkAreas = Array.from(
      root.querySelectorAll<SVGElement>(
        '[data-motion="sparkline-area"]:not([data-motion-done])',
      ),
    );
    if (sparkAreas.length > 0) {
      for (const area of sparkAreas) area.dataset.motionDone = "true";
      gsap.from(sparkAreas, {
        opacity: 0,
        duration: MOTION.duration.sparklineArea * durationScale,
        delay: MOTION.delay.sparklineArea,
        ease: MOTION.ease.enter,
        clearProps: "opacity",
      });
    }

    // 8. Receita acumulada: revelação esquerda -> direita via clip-path em 1000ms (atual 150ms após anterior)
    const prevArea = Array.from(
      root.querySelectorAll<HTMLElement | SVGElement>(
        '[data-motion="area-reveal-prev"]:not([data-motion-done])',
      ),
    );
    if (prevArea.length > 0) {
      for (const el of prevArea) el.dataset.motionDone = "true";
      gsap.fromTo(
        prevArea,
        { clipPath: "inset(0 100% 0 0)" },
        {
          clipPath: "inset(0 0% 0 0)",
          duration: MOTION.duration.areaReveal * durationScale,
          delay: MOTION.delay.chart,
          ease: MOTION.ease.bar,
          clearProps: "clipPath",
        },
      );
    }

    const currArea = Array.from(
      root.querySelectorAll<HTMLElement | SVGElement>(
        '[data-motion="area-reveal-curr"]:not([data-motion-done])',
      ),
    );
    if (currArea.length > 0) {
      for (const el of currArea) el.dataset.motionDone = "true";
      gsap.fromTo(
        currArea,
        { clipPath: "inset(0 100% 0 0)" },
        {
          clipPath: "inset(0 0% 0 0)",
          duration: MOTION.duration.areaReveal * durationScale,
          delay: MOTION.delay.chart + MOTION.delay.currentAreaOffset,
          ease: MOTION.ease.bar,
          clearProps: "clipPath",
        },
      );
    }

    // 9. Medidor Meta mensal: arco preenche do início até o valor em 900ms
    const gaugeArcs = Array.from(
      root.querySelectorAll<SVGPathElement>(
        '[data-motion="gauge-arc"]:not([data-motion-done])',
      ),
    );
    for (const arc of gaugeArcs) {
      arc.dataset.motionDone = "true";
      const targetRatio = Number(arc.dataset.gaugeRatio ?? "0");
      if (!Number.isFinite(targetRatio) || targetRatio <= 0) continue;
      const clamped = Math.min(1, targetRatio);
      const proxy = { fill: 0 };
      gsap.to(proxy, {
        fill: clamped,
        duration: MOTION.duration.gaugeArc * durationScale,
        delay: MOTION.delay.chart,
        ease: MOTION.ease.bar,
        onUpdate: () => {
          arc.setAttribute("stroke-dasharray", `${proxy.fill} 1`);
        },
        onComplete: () => {
          arc.setAttribute("stroke-dasharray", `${clamped} 1`);
        },
      });
    }
  });
}

/**
 * Camada global de animação de página carregada uma única vez no OwnerShell.
 * Anima entradas de rota e elementos marcados com `data-motion` apenas na primeira exibição,
 * sem flash de conteúdo invisível e respeitando `prefers-reduced-motion`.
 */
export function PageMotion({
  pathname,
  children,
}: {
  pathname: string;
  children: ReactNode;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const isRevisitRef = useRef(false);

  useGSAP(
    () => {
      const container = containerRef.current;
      if (!container) return;

      const isRevisit = visitedOwnerRoutes.has(pathname);
      isRevisitRef.current = isRevisit;
      visitedOwnerRoutes.add(pathname);

      const mm = gsap.matchMedia();
      mm.add(REDUCED_MOTION_QUERY, () => {
        gsap.from(container, {
          opacity: 0,
          y: isRevisit ? 4 : 8,
          duration: isRevisit ? MOTION.duration.revisit : 0.28,
          ease: MOTION.ease.enter,
          clearProps: "opacity,transform",
        });
      });

      animateUnprocessedElements(container, isRevisit);
    },
    { scope: containerRef, dependencies: [pathname] },
  );

  // Observa inserções assíncronas (após fetch de dados) para animar cada bloco uma única vez
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let rafId: number | null = null;
    const observer = new MutationObserver(() => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        if (containerRef.current) {
          animateUnprocessedElements(containerRef.current, isRevisitRef.current);
        }
      });
    });

    observer.observe(container, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [pathname]);

  return (
    <div ref={containerRef} key={pathname}>
      {children}
    </div>
  );
}

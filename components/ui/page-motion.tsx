"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
} from "react";
import {
  APPLE_EASE,
  cappedStagger,
  gsap,
  MOTION,
  REDUCED_MOTION_QUERY,
  useGSAP,
} from "@/lib/motion";

// Rotas já visitadas na sessão: revisitas usam entrada curta sem repetir coreografia longa
const visitedOwnerRoutes = new Set<string>();

interface PageMotionContextValue {
  notifyReady: () => void;
}

const PageMotionContext = createContext<PageMotionContextValue | null>(null);

/**
 * Sinaliza ao PageMotion que os dados reais da tela terminaram de carregar (saindo do skeleton)
 * e que a coreografia única de entrada + contadores pode ser executada.
 */
export function usePageMotionReady(ready: boolean) {
  const ctx = useContext(PageMotionContext);
  const triggeredRef = useRef(false);

  useEffect(() => {
    if (!ready || triggeredRef.current || !ctx) return;
    triggeredRef.current = true;
    const rafId = window.requestAnimationFrame(() => {
      ctx.notifyReady();
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [ready, ctx]);
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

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
  const [rawIntPart, decPart] = fixed.split(".");
  const intPart = meta.useThousands
    ? rawIntPart.replace(/\B(?=(\d{3})+(?!\d))/g, ".")
    : rawIntPart;
  const numOut = decPart
    ? `${intPart}${meta.useComma ? "," : "."}${decPart}`
    : intPart;
  return `${meta.prefix}${numOut}${meta.suffix}`;
}

/**
 * Anima um elemento [data-motion="count"] uma única vez na montagem inicial com dados prontos,
 * usando requestAnimationFrame + cubic-bezier(0.22, 1, 0.36, 1), duração 900ms e tabular-nums.
 * Não usa MutationObserver — atualizações de filtro/segundo plano preservam os dígitos sem voltar a 0.
 */
function animateCountOnce(
  el: HTMLElement,
  activeRafs: Set<number>,
) {
  if (el.dataset.motionCountDone === "true") return;
  el.dataset.motionCountDone = "true";
  el.style.fontVariantNumeric = "tabular-nums";

  const originalText = el.textContent ?? "";
  if (!originalText.trim() || originalText.includes("•")) return;
  const meta = parseNumericDisplay(originalText);
  if (!meta || meta.target === 0 || prefersReducedMotion()) return;

  const durationMs = MOTION.duration.count * 1000;
  let startTime: number | null = null;
  let handle = 0;

  el.textContent = formatNumericDisplay(0, meta);

  const step = (timestamp: number) => {
    if (!el.isConnected) {
      activeRafs.delete(handle);
      return;
    }
    if (startTime === null) startTime = timestamp;
    const elapsed = timestamp - startTime;
    const progress = Math.min(1, elapsed / durationMs);
    const eased = APPLE_EASE(progress);
    const current = meta.target * eased;

    if (progress < 1) {
      el.textContent = formatNumericDisplay(current, meta);
      handle = window.requestAnimationFrame(step);
      activeRafs.add(handle);
    } else {
      el.textContent = originalText;
      activeRafs.delete(handle);
    }
  };

  handle = window.requestAnimationFrame(step);
  activeRafs.add(handle);
}

function animateUnprocessedElements(
  root: HTMLElement,
  isRevisit: boolean,
  activeRafs: Set<number>,
) {
  // Contadores animam uma única vez na montagem com dados carregados (900ms, cubic-bezier(0.22, 1, 0.36, 1))
  const pendingCounts = Array.from(
    root.querySelectorAll<HTMLElement>(
      '[data-motion="count"]:not([data-motion-count-done])',
    ),
  );
  for (const el of pendingCounts) {
    animateCountOnce(el, activeRafs);
  }

  const mm = gsap.matchMedia();
  mm.add(REDUCED_MOTION_QUERY, () => {
    const durationScale = isRevisit ? 0.65 : 1;

    // Coreografia sincronizada em 3 blocos:
    // Bloco 1 (0ms): KPIs superiores entram juntos (opacity 0->1, y 8->0, 520ms)
    const block1Containers = Array.from(
      root.querySelectorAll<HTMLElement>(
        '[data-motion-block="1"]:not([data-motion-done])',
      ),
    );
    for (const container of block1Containers) {
      container.dataset.motionDone = "true";
      const children = Array.from(container.children).filter(
        (el): el is HTMLElement => el instanceof HTMLElement,
      );
      const targets = children.length > 0 ? children : [container];
      gsap.from(targets, {
        opacity: 0,
        y: MOTION.blocks.block1.y,
        duration: MOTION.blocks.block1.duration,
        delay: MOTION.blocks.block1.delay,
        ease: MOTION.ease.enter,
        clearProps: "opacity,transform",
      });
    }

    // Bloco 2 (90ms): Cards intermediários e gráficos entram sincronizados (540ms)
    const block2Containers = Array.from(
      root.querySelectorAll<HTMLElement>(
        '[data-motion-block="2"]:not([data-motion-done])',
      ),
    );
    for (const container of block2Containers) {
      container.dataset.motionDone = "true";
      const children = Array.from(container.children).filter(
        (el): el is HTMLElement => el instanceof HTMLElement,
      );
      const targets = children.length > 0 ? children : [container];
      gsap.from(targets, {
        opacity: 0,
        y: MOTION.blocks.block2.y,
        duration: MOTION.blocks.block2.duration,
        delay: MOTION.blocks.block2.delay,
        ease: MOTION.ease.enter,
        clearProps: "opacity,transform",
      });
    }

    // Bloco 3 (180ms): Container completo da tabela/histórico entra como bloco único suave (520ms, sem stagger por linha)
    const block3Containers = Array.from(
      root.querySelectorAll<HTMLElement>(
        '[data-motion-block="3"]:not([data-motion-done])',
      ),
    );
    if (block3Containers.length > 0) {
      for (const el of block3Containers) el.dataset.motionDone = "true";
      gsap.from(block3Containers, {
        opacity: 0,
        y: MOTION.blocks.block3.y,
        duration: MOTION.blocks.block3.duration,
        delay: MOTION.blocks.block3.delay,
        ease: MOTION.ease.enter,
        clearProps: "opacity,transform",
      });
    }

    // 1. Stagger de cards e blocos auxiliares (fade + 8px, sem overshoot)
    const staggerContainers = Array.from(
      root.querySelectorAll<HTMLElement>(
        '[data-motion="stagger"]:not([data-motion-done])',
      ),
    );
    for (const container of staggerContainers) {
      const children = Array.from(container.children)
        .filter((el): el is HTMLElement => el instanceof HTMLElement)
        .slice(0, 12);
      container.dataset.motionDone = "true";
      if (children.length === 0) continue;

      gsap.from(children, {
        opacity: 0,
        y: isRevisit ? MOTION.offset.revisit : MOTION.offset.card,
        duration: isRevisit ? MOTION.duration.revisit : MOTION.duration.card,
        stagger: cappedStagger(
          children.length,
          isRevisit ? 0.025 : MOTION.stagger.cards,
        ),
        ease: MOTION.ease.enter,
        clearProps: "opacity,transform",
      });
    }

    // 2. Listas/tabelas legadas: entram como bloco único suave (sem animar linha por linha rapidamente)
    const listContainers = Array.from(
      root.querySelectorAll<HTMLElement>(
        '[data-motion="list"]:not([data-motion-done])',
      ),
    );
    if (listContainers.length > 0) {
      for (const container of listContainers) {
        container.dataset.motionDone = "true";
      }
      gsap.from(listContainers, {
        opacity: 0,
        y: isRevisit ? MOTION.offset.revisit : MOTION.offset.list,
        duration: isRevisit ? MOTION.duration.revisit : MOTION.duration.list,
        ease: MOTION.ease.enter,
        clearProps: "opacity,transform",
      });
    }

    // 3. Fade simples de blocos e títulos (8px -> 0, 520ms)
    const fadeItems = Array.from(
      root.querySelectorAll<HTMLElement>(
        '[data-motion="fade"]:not([data-motion-done])',
      ),
    );
    if (fadeItems.length > 0) {
      for (const el of fadeItems) el.dataset.motionDone = "true";
      gsap.from(fadeItems, {
        opacity: 0,
        y: isRevisit ? MOTION.offset.revisit : MOTION.offset.fade,
        duration: isRevisit ? MOTION.duration.revisit : MOTION.duration.fade,
        ease: MOTION.ease.enter,
        clearProps: "opacity,transform",
      });
    }

    // 4. Setas/badges de variação dos KPIs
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
        delay: isRevisit ? 0.08 : 0.24,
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
        stagger: cappedStagger(barsX.length, MOTION.stagger.bars),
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
        stagger: cappedStagger(barsY.length, MOTION.stagger.bars),
        ease: MOTION.ease.bar,
      });
    }

    // 6. Sparklines SVG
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

    // 7. Receita acumulada: revelação esquerda -> direita via clip-path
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

    // 8. Medidor Meta mensal: arco preenche suavemente do início até o valor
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
 * Usa curva suave estilo Apple/Linear (cubic-bezier(0.22, 1, 0.36, 1)),
 * anima contadores uma única vez com requestAnimationFrame (900ms) e não utiliza MutationObserver.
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
  const activeRafsRef = useRef<Set<number>>(new Set());

  const notifyReady = useCallback(() => {
    if (!containerRef.current) return;
    animateUnprocessedElements(
      containerRef.current,
      isRevisitRef.current,
      activeRafsRef.current,
    );
  }, []);

  useEffect(() => {
    const rafSet = activeRafsRef.current;
    return () => {
      for (const id of rafSet) {
        window.cancelAnimationFrame(id);
      }
      rafSet.clear();
    };
  }, [pathname]);

  useGSAP(
    () => {
      const container = containerRef.current;
      if (!container) return;

      const isRevisit = visitedOwnerRoutes.has(pathname);
      isRevisitRef.current = isRevisit;
      visitedOwnerRoutes.add(pathname);

      const hasBlocks =
        container.querySelector('[data-motion-block="1"]') !== null;

      if (!hasBlocks) {
        const mm = gsap.matchMedia();
        mm.add(REDUCED_MOTION_QUERY, () => {
          gsap.from(container, {
            opacity: 0,
            y: isRevisit ? MOTION.offset.revisit : MOTION.offset.fade,
            duration: isRevisit ? MOTION.duration.revisit : MOTION.duration.page,
            ease: MOTION.ease.enter,
            clearProps: "opacity,transform",
          });
        });
      }

      animateUnprocessedElements(container, isRevisit, activeRafsRef.current);
    },
    { scope: containerRef, dependencies: [pathname] },
  );

  const contextValue = useMemo(() => ({ notifyReady }), [notifyReady]);

  return (
    <PageMotionContext.Provider value={contextValue}>
      <div ref={containerRef} key={pathname}>
        {children}
      </div>
    </PageMotionContext.Provider>
  );
}

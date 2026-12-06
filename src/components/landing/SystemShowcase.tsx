"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion, useInView } from "framer-motion";
import { Check, CheckCircle2 } from "lucide-react";
import { SYSTEM_SHOWCASE_CONTENT } from "@/src/constants/landing-data";
import type { ShowcaseTabId } from "@/src/constants/landing-data";
import { poppins } from "./landing-fonts";
import { LANDING_EASE, useLandingReducedMotion } from "./motion-utils";

export function SystemShowcase() {
  const [activeId, setActiveId] = useState<ShowcaseTabId>("whatsapp-dono");
  const reducedMotion = useLandingReducedMotion();
  const blockRef = useRef<HTMLDivElement>(null);
  const isInView = useInView(blockRef, { once: true, margin: "-80px" });

  const activeTab =
    SYSTEM_SHOWCASE_CONTENT.tabs.find((tab) => tab.id === activeId) ??
    SYSTEM_SHOWCASE_CONTENT.tabs[0];

  return (
    <section
      aria-labelledby="system-showcase-heading"
      className="w-full py-20 text-white sm:py-24"
      style={{ backgroundColor: "#121215" }}
    >
      <div ref={blockRef} className="lp-container">
        <div className="max-w-2xl">
          <h2
            id="system-showcase-heading"
            className={`${poppins.className} lp-h2-light text-balance font-medium`}
          >
            Um painel simples,{" "}
            <span style={{ color: "#C4B5FD" }}>alimentado pelo WhatsApp.</span>
          </h2>
          <p
            className="mt-3 text-pretty text-[16px] leading-relaxed"
            style={{ color: "#C8C8D2" }}
          >
            {SYSTEM_SHOWCASE_CONTENT.subtitle}
          </p>
        </div>

        {/* 5 abas interativas coloridas com layoutId */}
        <div className="mt-8">
          <div
            role="tablist"
            aria-label="Módulos por dentro do sistema"
            className="inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-2xl p-1.5 sm:rounded-full"
            style={{
              backgroundColor: "#1D1D23",
              border: "1px solid rgba(255,255,255,0.1)",
            }}
          >
            {SYSTEM_SHOWCASE_CONTENT.tabs.map((tab) => {
              const isActive = tab.id === activeId;
              return (
                <button
                  key={tab.id}
                  id={`sys-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-controls={`sys-panel-${tab.id}`}
                  onClick={() => setActiveId(tab.id)}
                  className="relative inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
                  style={{ color: isActive ? "#FFFFFF" : "#D4D4D8" }}
                >
                  {isActive && (
                    <motion.span
                      layoutId="system-tab-pill"
                      transition={
                        reducedMotion
                          ? { duration: 0 }
                          : { duration: 0.24, ease: LANDING_EASE }
                      }
                      className="absolute inset-0 rounded-full"
                      style={{ backgroundColor: tab.accentColor }}
                    />
                  )}
                  <span
                    className="relative z-10 h-2 w-2 rounded-full"
                    style={{
                      backgroundColor: isActive ? "#FFFFFF" : tab.accentColor,
                    }}
                    aria-hidden="true"
                  />
                  <span className="relative z-10 whitespace-nowrap">
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Painel interno claro em 2 colunas */}
        <div
          className="mt-8 overflow-hidden rounded-2xl border bg-white"
          style={{ borderColor: "#E6E3F0", color: "#121215" }}
        >
          {/* Barra superior do painel */}
          <div
            className="flex items-center justify-between border-b px-4 py-2.5"
            style={{ backgroundColor: "#FAF9FD", borderColor: "#E6E3F0" }}
          >
            <div className="flex items-center gap-1.5" aria-hidden="true">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: "#FDA4AF" }}
              />
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: "#FCD34D" }}
              />
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: "#6EE7B7" }}
              />
            </div>
            <span className="text-[11px]" style={{ color: "#6D6D7A" }}>
              app.nomego.com.br/{activeTab.id}
            </span>
            <span className="w-10" aria-hidden="true" />
          </div>

          <div className="p-6 sm:p-8">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={activeTab.id}
                id={`sys-panel-${activeTab.id}`}
                role="tabpanel"
                aria-labelledby={`sys-tab-${activeTab.id}`}
                initial={
                  reducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, y: 8, scale: 0.99 }
                }
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={
                  reducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, y: -6, scale: 0.99 }
                }
                transition={{ duration: 0.24, ease: LANDING_EASE }}
                className="lp-showcase-split"
              >
                {/* Esquerda: Texto + checklist */}
                <div>
                  <p
                    className="lp-eyebrow"
                    style={{ color: activeTab.accentColor }}
                  >
                    {activeTab.eyebrow}
                  </p>
                  <h3
                    className={`${poppins.className} lp-h3 mt-2`}
                    style={{ fontSize: "24px" }}
                  >
                    {activeTab.title}
                  </h3>
                  <p
                    className="mt-3 text-[15px] leading-relaxed"
                    style={{ color: "#4A4A57" }}
                  >
                    {activeTab.description}
                  </p>
                  <ul className="mt-5 space-y-2.5">
                    {activeTab.bullets.map((bullet) => (
                      <li
                        key={bullet}
                        className="flex items-start gap-2.5 text-sm"
                        style={{ color: "#121215" }}
                      >
                        <Check
                          className="mt-0.5 h-4 w-4 shrink-0"
                          strokeWidth={2.2}
                          style={{ color: activeTab.accentColor }}
                          aria-hidden="true"
                        />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Direita: Caixa interna colorida suave com métricas, gráfico e linhas */}
                <div
                  className="rounded-2xl border p-5"
                  style={{
                    backgroundColor: activeTab.accentSoft,
                    borderColor: "#E6E3F0",
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold shadow-2xs"
                      style={{ color: activeTab.accentColor }}
                    >
                      <CheckCircle2
                        className="h-3.5 w-3.5"
                        strokeWidth={1.85}
                        aria-hidden="true"
                      />
                      {activeTab.badge}
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2.5">
                    {activeTab.metrics.map((metric) => (
                      <div
                        key={metric.label}
                        className="rounded-xl border bg-white p-3"
                        style={{ borderColor: "#E6E3F0" }}
                      >
                        <p
                          className="text-[11px]"
                          style={{ color: "#6D6D7A" }}
                        >
                          {metric.label}
                        </p>
                        <p
                          className={`${poppins.className} mt-0.5 text-lg font-bold tabular-nums`}
                          style={{ color: "#121215" }}
                        >
                          {metric.value}
                        </p>
                      </div>
                    ))}
                  </div>

                  {activeTab.hasBarChart && (
                    <div
                      className="mt-3 rounded-xl border bg-white p-4"
                      style={{ borderColor: "#E6E3F0" }}
                    >
                      <p
                        className="text-xs font-semibold"
                        style={{ color: "#121215" }}
                      >
                        Evolução nas últimas 4 semanas
                      </p>
                      <div
                        className="mt-3 grid grid-cols-4 items-end gap-3"
                        style={{ height: "72px" }}
                      >
                        {SYSTEM_SHOWCASE_CONTENT.showcaseBars.map(
                          (bar, idx) => (
                            <div
                              key={bar.label}
                              className="flex h-full flex-col items-center justify-end gap-1"
                            >
                              <motion.span
                                className="w-full max-w-[38px] rounded-t-md"
                                style={{
                                  height: `${bar.valuePct}%`,
                                  backgroundColor: activeTab.accentColor,
                                  transformOrigin: "bottom",
                                }}
                                initial={
                                  reducedMotion ? { scaleY: 1 } : { scaleY: 0 }
                                }
                                animate={
                                  isInView || reducedMotion
                                    ? { scaleY: 1 }
                                    : { scaleY: 0 }
                                }
                                transition={{
                                  duration: reducedMotion ? 0 : 0.65,
                                  delay: reducedMotion ? 0 : idx * 0.08,
                                  ease: LANDING_EASE,
                                }}
                              />
                              <span
                                className="text-[10px] font-medium"
                                style={{ color: "#6D6D7A" }}
                              >
                                {bar.label}
                              </span>
                            </div>
                          ),
                        )}
                      </div>
                    </div>
                  )}

                  <div className="mt-3 space-y-2">
                    {activeTab.rows.map((row) => (
                      <div
                        key={row.title}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-white px-3.5 py-2.5"
                        style={{ borderColor: "#E6E3F0" }}
                      >
                        <div>
                          <p
                            className="text-xs font-semibold"
                            style={{ color: "#121215" }}
                          >
                            {row.title}
                          </p>
                          <p
                            className="text-[11px]"
                            style={{ color: "#6D6D7A" }}
                          >
                            {row.detail}
                          </p>
                        </div>
                        <span
                          className="rounded-full px-2.5 py-0.5 text-[10px] font-semibold"
                          style={{
                            backgroundColor: activeTab.accentSoft,
                            color: activeTab.accentColor,
                          }}
                        >
                          {row.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}

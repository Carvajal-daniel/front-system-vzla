"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { PlayCircle } from "lucide-react";
import { HERO_CONTENT } from "@/src/constants/landing-data";
import { instrumentSerif, poppins } from "./landing-fonts";
import { HeroShowcase } from "./HeroShowcase";
import {
  LANDING_EASE,
  scrollToLandingSection,
  useLandingReducedMotion,
} from "./motion-utils";

export function HeroSection() {
  const reducedMotion = useLandingReducedMotion();

  return (
    <section
      aria-label="Apresentação principal"
      className="lp-hero-surface w-full"
      style={{
        paddingTop: "28px",
        paddingBottom: "48px",
        background:
          "radial-gradient(58% 44% at 20% 16%, rgba(124, 58, 237, 0.12) 0%, transparent 72%), radial-gradient(52% 42% at 82% 22%, rgba(249, 115, 22, 0.10) 0%, transparent 72%), linear-gradient(180deg, #FFFFFF 0%, #FFFFFF 32%, #EDE8FF 100%)",
      }}
    >
      <style>{`
        .lp-root > header:has(nav[aria-label="Navegação principal"]) {
          position: relative;
          top: auto;
        }
        .lp-hero-cta {
          transition:
            transform 160ms cubic-bezier(0.23, 1, 0.32, 1),
            background-color 160ms ease,
            box-shadow 180ms ease;
        }
        .lp-hero-cta:active {
          transform: scale(0.97);
        }
        @media (hover: hover) and (pointer: fine) {
          .lp-hero-cta:hover {
            transform: translateY(-1.5px);
          }
          .lp-hero-cta:active {
            transform: scale(0.97);
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .lp-hero-cta,
          .lp-hero-cta:hover,
          .lp-hero-cta:active {
            transform: none;
          }
        }
      `}</style>
      <div className="lp-container">
        <div className="mx-auto max-w-3xl text-center">
          {/* H1 original com Poppins font-medium e Instrument Serif itálico em "no piloto automático." */}
          <motion.h1
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: reducedMotion ? 0.2 : 0.5,
              delay: reducedMotion ? 0 : 0.05,
              ease: [0.22, 1, 0.36, 1],
            }}
            className={`${poppins.className} lp-hero-title mx-auto mt-0 max-w-3xl text-4xl font-medium leading-[1.16] tracking-normal text-[#121215] text-balance sm:text-5xl`}
            style={{ color: "#121215", textShadow: "none" }}
          >
            {HERO_CONTENT.titleLines.map((line, index) => {
              const isItalicAccent = index === HERO_CONTENT.titleLines.length - 1;
              return (
                <span
                  key={line}
                  className={
                    isItalicAccent
                      ? `${instrumentSerif.className} block pb-0.5 text-[1.12em] leading-[1.14] font-normal italic`
                      : "block pb-0.5"
                  }
                >
                  {line}
                </span>
              );
            })}
          </motion.h1>

          {/* Subtítulo curto */}
          <motion.p
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: reducedMotion ? 0.2 : 0.5,
              delay: reducedMotion ? 0 : 0.14,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="mx-auto mt-3 max-w-2xl text-pretty text-[15px] leading-relaxed sm:text-[16.5px]"
            style={{ color: "#3F3F46" }}
          >
            {HERO_CONTENT.subtitle}
          </motion.p>

          {/* Os 2 botões com mesma altura, padding e tipografia */}
          <motion.div
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: reducedMotion ? 0.2 : 0.5,
              delay: reducedMotion ? 0 : 0.22,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="mt-5 flex flex-col items-center justify-center gap-3 sm:flex-row"
          >
            <Link
              href={HERO_CONTENT.primaryCta.href}
              className="lp-hero-cta lp-btn-gradient inline-flex h-[50px] w-full items-center justify-center rounded-full px-7 py-3.5 text-[15px] font-semibold sm:w-auto outline-none focus:outline-none focus-visible:outline-none focus:ring-0"
              style={{
                background:
                  "linear-gradient(90deg, #7C3AED 0%, #EC4899 55%, #F97316 100%)",
                color: "#FFFFFF",
                height: "50px",
                padding: "0 28px",
                fontSize: "15px",
                fontWeight: 600,
                outline: "none",
              }}
            >
              {HERO_CONTENT.primaryCta.label}
            </Link>
            <button
              type="button"
              onClick={() =>
                scrollToLandingSection(
                  HERO_CONTENT.secondaryCta.targetId,
                  reducedMotion,
                )
              }
              className="lp-hero-cta lp-btn-dark inline-flex h-[50px] w-full cursor-pointer items-center justify-center gap-2 rounded-full border-0 bg-[#121215] px-7 py-3.5 text-[15px] font-semibold text-white shadow-sm hover:bg-zinc-800 sm:w-auto outline-none focus:outline-none focus-visible:outline-none focus:ring-0"
              style={{
                backgroundColor: "#121215",
                color: "#FFFFFF",
                height: "50px",
                padding: "0 28px",
                fontSize: "15px",
                fontWeight: 600,
                border: "none",
                outline: "none",
              }}
            >
              <PlayCircle
                className="h-4 w-4"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              {HERO_CONTENT.secondaryCta.label}
            </button>
          </motion.div>

          {/* Nota discreta */}
          <motion.p
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: reducedMotion ? 0.2 : 0.45,
              delay: reducedMotion ? 0 : 0.27,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="mt-2.5 text-[12.5px] font-medium"
            style={{ color: "#3F3F46" }}
          >
            {HERO_CONTENT.microcopy}
          </motion.p>
        </div>

        <HeroShowcase />

        {/* Faixa horizontal limpa com 4 métricas logo abaixo do Hero */}
        <motion.div
          aria-label="Números em destaque"
          initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: reducedMotion ? 0.2 : 0.48,
            delay: reducedMotion ? 0 : 0.56,
            ease: [0.22, 1, 0.36, 1],
          }}
          className="mx-auto mt-6 max-w-5xl rounded-2xl border border-zinc-200/80 bg-white/80 backdrop-blur-sm"
          style={{
            backgroundColor: "rgba(255, 255, 255, 0.82)",
            boxShadow: "0 12px 30px -20px rgba(24, 24, 27, 0.18)",
          }}
        >
          <div className="grid grid-cols-1 divide-y divide-zinc-200 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            {[
              { value: "24h", label: "de atendimento no WhatsApp" },
              { value: "0", label: "clientes sem resposta" },
              { value: "100%", label: "agenda preenchida no automático" },
              { value: "3 min", label: "para configurar e ativar" },
            ].map((metric) => (
              <div
                key={metric.value}
                className="flex flex-col items-center justify-center px-4 py-4 text-center"
              >
                <p
                  className={`${poppins.className} text-xl font-semibold tabular-nums text-zinc-900`}
                  style={{ color: "#18181B" }}
                >
                  {metric.value}
                </p>
                <p
                  className="mt-1 text-xs text-zinc-600"
                  style={{ color: "#52525B" }}
                >
                  {metric.label}
                </p>
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
}

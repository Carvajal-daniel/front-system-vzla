"use client";

import { useRef } from "react";
import Link from "next/link";
import { motion, useScroll, useTransform } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { HOW_IT_WORKS_CONTENT } from "@/src/constants/landing-data";
import { poppins } from "./landing-fonts";
import { LANDING_EASE, useLandingReducedMotion } from "./motion-utils";

export function HowItWorks() {
  const timelineRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useLandingReducedMotion();

  const { scrollYProgress } = useScroll({
    target: timelineRef,
    offset: ["start 75%", "end 65%"],
  });

  const lineScaleY = useTransform(
    scrollYProgress,
    [0, 1],
    reducedMotion ? [1, 1] : [0, 1],
  );

  return (
    <section
      id={HOW_IT_WORKS_CONTENT.sectionId}
      aria-labelledby="how-it-works-heading"
      className="lp-section w-full py-20 sm:py-24"
      style={{ backgroundColor: "#FFFFFF" }}
    >
      <div className="lp-container">
        <div className="lp-two-col-steps">
          {/* Coluna Esquerda */}
          <div className="lg:sticky lg:top-24">
            <h2
              id="how-it-works-heading"
              className={`${poppins.className} lp-h2 text-balance font-medium`}
            >
              Do primeiro acesso ao{" "}
              <span style={{ color: "#7C3AED" }}>piloto automático</span> em
              minutos.
            </h2>
            <p
              className="mt-4 text-pretty text-[16px] leading-relaxed"
              style={{ color: "#4A4A57" }}
            >
              {HOW_IT_WORKS_CONTENT.subtitle}
            </p>
            <div className="mt-7">
              <Link
                href={HOW_IT_WORKS_CONTENT.ctaHref}
                className="lp-btn-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
              >
                {HOW_IT_WORKS_CONTENT.ctaLabel}
                <ArrowRight
                  className="h-4 w-4"
                  strokeWidth={1.85}
                  aria-hidden="true"
                />
              </Link>
            </div>
          </div>

          {/* Coluna Direita: Lista editorial limpa com divisórias finas e linha vertical violeta animada */}
          <div ref={timelineRef} className="relative">
            <div
              aria-hidden="true"
              className="absolute w-[2px]"
              style={{
                left: "17px",
                top: "18px",
                bottom: "24px",
                backgroundColor: "#ECEAF3",
              }}
            />
            <motion.div
              aria-hidden="true"
              style={{
                left: "17px",
                top: "18px",
                bottom: "24px",
                backgroundColor: "#7C3AED",
                scaleY: lineScaleY,
                transformOrigin: "top",
              }}
              className="absolute w-[2px] will-change-transform"
            />

            <ol className="divide-y" style={{ borderColor: "#ECEAF3" }}>
              {HOW_IT_WORKS_CONTENT.steps.map((step, index) => (
                <motion.li
                  key={step.stepNumber}
                  initial={
                    reducedMotion ? { opacity: 1 } : { opacity: 0, y: 10 }
                  }
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-60px" }}
                  transition={{
                    duration: reducedMotion ? 0 : 0.35,
                    delay: reducedMotion ? 0 : index * 0.06,
                    ease: LANDING_EASE,
                  }}
                  className="relative flex items-start gap-5 py-6 first:pt-0 last:pb-0"
                  style={{ borderColor: "#ECEAF3" }}
                >
                  <span
                    aria-hidden="true"
                    className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 text-xs font-semibold tabular-nums"
                    style={{
                      backgroundColor: "#FFFFFF",
                      borderColor: "#7C3AED",
                      color: "#7C3AED",
                    }}
                  >
                    {step.stepNumber}
                  </span>

                  <div className="min-w-0 flex-1 pt-0.5">
                    <h3 className={`${poppins.className} lp-h3`}>
                      {step.title}
                    </h3>
                    <p
                      className="mt-1.5 text-[15px] leading-relaxed"
                      style={{ color: "#4A4A57" }}
                    >
                      {step.description}
                    </p>
                  </div>
                </motion.li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}

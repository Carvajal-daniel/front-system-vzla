"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { FAQ_CONTENT } from "@/src/constants/landing-data";
import { poppins } from "./landing-fonts";
import { LANDING_EASE, useLandingReducedMotion } from "./motion-utils";

export function FaqSection() {
  const [openId, setOpenId] = useState<string | null>(
    FAQ_CONTENT.items[0]?.id ?? null,
  );
  const reducedMotion = useLandingReducedMotion();

  return (
    <section
      id={FAQ_CONTENT.sectionId}
      aria-labelledby="faq-heading"
      className="lp-section w-full border-t py-20 sm:py-24"
      style={{
        backgroundColor: "#F4F4F6",
        borderColor: "#E5E5EA",
      }}
    >
      <div className="lp-container">
        <div className="mx-auto max-w-3xl text-center">
          <h2
            id="faq-heading"
            className={`${poppins.className} lp-h2 text-balance font-medium`}
          >
            Dúvidas comuns{" "}
            <span style={{ color: "#7C3AED" }}>antes de começar.</span>
          </h2>
        </div>

        {/* Sanfona editorial limpa com divisórias finas */}
        <div
          className="mx-auto mt-10 max-w-3xl divide-y border-t border-b"
          style={{ borderColor: "#DFDFE6" }}
        >
          {FAQ_CONTENT.items.map((item) => {
            const isOpen = openId === item.id;
            const panelId = `faq-panel-${item.id}`;
            const triggerId = `faq-trigger-${item.id}`;

            return (
              <div
                key={item.id}
                className="py-1"
                style={{ borderColor: "#DFDFE6" }}
              >
                <h3>
                  <button
                    id={triggerId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() =>
                      setOpenId((current) =>
                        current === item.id ? null : item.id,
                      )
                    }
                    className={`${poppins.className} flex min-h-14 w-full cursor-pointer items-center justify-between gap-4 py-4 text-left text-[15px] font-medium transition-colors duration-150 hover:text-[#7C3AED] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600 sm:text-[16px]`}
                    style={{ color: isOpen ? "#7C3AED" : "#121215" }}
                  >
                    <span>{item.question}</span>
                    <motion.span
                      aria-hidden="true"
                      animate={{ rotate: isOpen ? 180 : 0 }}
                      transition={
                        reducedMotion
                          ? { duration: 0 }
                          : { duration: 0.22, ease: LANDING_EASE }
                      }
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                      style={{
                        backgroundColor: isOpen ? "#EDE9FE" : "transparent",
                        color: isOpen ? "#7C3AED" : "#4A4A57",
                      }}
                    >
                      <ChevronDown className="h-4 w-4" strokeWidth={1.85} />
                    </motion.span>
                  </button>
                </h3>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      id={panelId}
                      role="region"
                      aria-labelledby={triggerId}
                      initial={
                        reducedMotion
                          ? { opacity: 0 }
                          : { opacity: 0, height: 0 }
                      }
                      animate={
                        reducedMotion
                          ? { opacity: 1 }
                          : { opacity: 1, height: "auto" }
                      }
                      exit={
                        reducedMotion
                          ? { opacity: 0 }
                          : { opacity: 0, height: 0 }
                      }
                      transition={
                        reducedMotion
                          ? { duration: 0.15 }
                          : { duration: 0.26, ease: LANDING_EASE }
                      }
                      className="overflow-hidden"
                    >
                      <p
                        className="pb-5 pr-10 text-[15px] leading-relaxed"
                        style={{ color: "#4A4A57" }}
                      >
                        {item.answer}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

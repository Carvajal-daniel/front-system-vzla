"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3,
  CheckCheck,
  Mic,
  Package,
  Play,
  Receipt,
  Sparkles,
} from "lucide-react";
import { OWNER_COMMAND_CONTENT } from "@/src/constants/landing-data";
import { poppins } from "./landing-fonts";
import { VoiceWaveform } from "./VoiceWaveform";
import { LANDING_EASE, useLandingReducedMotion } from "./motion-utils";

const COMMAND_ICONS = [Receipt, Package, BarChart3, Sparkles] as const;

export function OwnerVoiceFeature() {
  const reducedMotion = useLandingReducedMotion();
  const [loopStep, setLoopStep] = useState<number>(2);

  useEffect(() => {
    if (reducedMotion) return;

    const timer = window.setInterval(() => {
      setLoopStep((current) => (current + 1) % 4);
    }, 2400);

    return () => window.clearInterval(timer);
  }, [reducedMotion]);

  const visibleMessages = reducedMotion
    ? OWNER_COMMAND_CONTENT.chatSteps.length
    : loopStep === 0
      ? 1
      : 2;

  return (
    <section
      aria-labelledby="owner-command-heading"
      className="w-full py-20 sm:py-24"
      style={{ backgroundColor: "#FFFFFF" }}
    >
      <div className="lp-container">
        <div className="lp-two-col-owner">
          {/* Esquerda: Layout editorial limpo com ícones e divisórias finas (sem cards pesados) */}
          <div>
            <h2
              id="owner-command-heading"
              className={`${poppins.className} lp-h2 text-balance font-medium`}
            >
              Você fala.{" "}
              <span style={{ color: "#7C3AED" }}>O negócio responde.</span>
            </h2>
            <p
              className="mt-4 text-pretty text-[16px] leading-relaxed"
              style={{ color: "#4A4A57" }}
            >
              {OWNER_COMMAND_CONTENT.subtitle}
            </p>

            <ul
              className="mt-8 divide-y border-t border-b"
              style={{ borderColor: "#ECEAF3" }}
            >
              {OWNER_COMMAND_CONTENT.commandRows.map((row, idx) => {
                const Icon = COMMAND_ICONS[idx] ?? Sparkles;
                return (
                  <li
                    key={row.label}
                    className="flex flex-col justify-between gap-1.5 py-4 sm:flex-row sm:items-center sm:gap-4"
                    style={{ borderColor: "#ECEAF3" }}
                  >
                    <span className="inline-flex items-center gap-2.5 text-sm font-medium text-[#121215]">
                      <Icon
                        className="h-4 w-4 shrink-0"
                        strokeWidth={1.85}
                        style={{ color: "#7C3AED" }}
                        aria-hidden="true"
                      />
                      {row.label}
                    </span>
                    <span className="text-sm" style={{ color: "#6D6D7A" }}>
                      {row.example}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Direita: Conversa WhatsApp limpa sem card aninhado */}
          <div
            className="overflow-hidden rounded-2xl border bg-white shadow-lg"
            style={{ borderColor: "#E6E3F0" }}
          >
            {/* Cabeçalho verde WhatsApp */}
            <div
              className="flex items-center gap-3 px-5 py-3.5 text-white"
              style={{ backgroundColor: "#075E54" }}
            >
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white"
                style={{ backgroundColor: "#15803D" }}
              >
                <Mic className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
              </span>
              <div>
                <p
                  className={`${poppins.className} text-sm font-medium text-white`}
                >
                  {OWNER_COMMAND_CONTENT.chatHeader.title}
                </p>
                <p className="text-xs text-emerald-100">
                  {OWNER_COMMAND_CONTENT.chatHeader.status}
                </p>
              </div>
            </div>

            {/* Conversa animada em loop */}
            <div
              className="space-y-3 p-5"
              style={{ backgroundColor: "#EFEAE2", minHeight: "300px" }}
            >
              <AnimatePresence initial={false}>
                {OWNER_COMMAND_CONTENT.chatSteps
                  .slice(0, visibleMessages)
                  .map((step) => {
                    if (step.kind === "audio") {
                      return (
                        <motion.div
                          key={step.id}
                          initial={
                            reducedMotion
                              ? { opacity: 1 }
                              : { opacity: 0, y: 8, scale: 0.95 }
                          }
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={
                            reducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }
                          }
                          transition={{ duration: 0.28, ease: LANDING_EASE }}
                          className="ml-auto max-w-[92%] rounded-2xl rounded-br-sm border p-3.5"
                          style={{
                            backgroundColor: "#DCFCE7",
                            borderColor: "#BBF7D0",
                          }}
                        >
                          <div className="flex items-center gap-3">
                            <span
                              aria-hidden="true"
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white"
                              style={{ backgroundColor: "#15803D" }}
                            >
                              <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
                            </span>
                            <div className="flex-1">
                              <VoiceWaveform color="#15803D" />
                            </div>
                            <span
                              className="text-xs font-semibold tabular-nums"
                              style={{ color: "#15803D" }}
                            >
                              {step.audioDuration}
                            </span>
                          </div>
                          <p
                            className="mt-2.5 border-t pt-2 text-xs leading-relaxed"
                            style={{
                              borderColor: "#BBF7D0",
                              color: "#121215",
                            }}
                          >
                            “{step.text}”
                          </p>
                          <div
                            className="mt-1 flex items-center justify-end gap-1 text-[10px] tabular-nums"
                            style={{ color: "#6D6D7A" }}
                          >
                            <span>{step.time}</span>
                            <CheckCheck
                              className="h-3.5 w-3.5"
                              strokeWidth={2}
                              style={{ color: "#15803D" }}
                              aria-hidden="true"
                            />
                          </div>
                        </motion.div>
                      );
                    }

                    return (
                      <motion.div
                        key={step.id}
                        initial={
                          reducedMotion
                            ? { opacity: 1 }
                            : { opacity: 0, y: 8, scale: 0.95 }
                        }
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={
                          reducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }
                        }
                        transition={{ duration: 0.28, ease: LANDING_EASE }}
                        className="max-w-[94%] rounded-2xl rounded-bl-sm border bg-white p-4"
                        style={{ borderColor: "#E5E7EB" }}
                      >
                        <p
                          className="text-xs font-semibold"
                          style={{ color: "#121215" }}
                        >
                          {step.text}
                        </p>
                        {step.bullets && (
                          <ul className="mt-2 space-y-1">
                            {step.bullets.map((bullet) => (
                              <li
                                key={bullet}
                                className="text-xs tabular-nums"
                                style={{ color: "#4A4A57" }}
                              >
                                • {bullet}
                              </li>
                            ))}
                          </ul>
                        )}
                        {step.suggestion && (
                          <p
                            className="mt-3 border-t pt-2.5 text-xs leading-snug"
                            style={{
                              borderColor: "#F0EEF6",
                              color: "#4A4A57",
                            }}
                          >
                            <span
                              className="font-medium"
                              style={{ color: "#7C3AED" }}
                            >
                              Sugestão IA:{" "}
                            </span>
                            {step.suggestion}
                          </p>
                        )}
                      </motion.div>
                    );
                  })}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

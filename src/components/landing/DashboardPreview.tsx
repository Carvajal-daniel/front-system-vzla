"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Plus,
  Sparkles,
} from "lucide-react";
import { HERO_CONTENT } from "@/src/constants/landing-data";
import { poppins } from "./landing-fonts";
import { LANDING_EASE, useLandingReducedMotion } from "./motion-utils";

interface DashboardPreviewProps {
  syncStep: number;
}

const PROFESSIONAL_DOTS = ["#7C3AED", "#EC4899", "#15803D", "#2563EB"] as const;

/**
 * Agenda limpa inspirada na tela real do NomeGo:
 * Hoje · 7 de dezembro de 2026 · 4 profissionais (Bruno Almeida, Diego Nascimento,
 * Rafael Monteiro, Nicolas Ferreira) sincronizada com a conversa do WhatsApp.
 */
export function DashboardPreview({ syncStep }: DashboardPreviewProps) {
  const reducedMotion = useLandingReducedMotion();
  const { agendaMockup } = HERO_CONTENT;

  return (
    <div
      className="overflow-hidden rounded-2xl border bg-white shadow-lg"
      style={{ borderColor: "#E6E3F0" }}
    >
      {/* Toolbar limpa da Agenda */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3"
        style={{ backgroundColor: "#FAFAFC", borderColor: "#E6E3F0" }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`${poppins.className} text-xs font-semibold`}
            style={{ color: "#121215" }}
          >
            {agendaMockup.brand}
          </span>
          <span className="text-zinc-300" aria-hidden="true">
            /
          </span>
          <span
            className="rounded-md border bg-white px-2 py-0.5 text-[11px] font-medium"
            style={{ borderColor: "#E4E4E7", color: "#121215" }}
          >
            {agendaMockup.todayLabel}
          </span>
          <span
            className="inline-flex items-center gap-1 text-[11.5px] font-medium"
            style={{ color: "#4A4A57" }}
          >
            <ChevronLeft className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
            <span>{agendaMockup.dateFilter}</span>
            <ChevronRight className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div
            className="hidden items-center rounded-lg border p-0.5 sm:inline-flex"
            style={{ backgroundColor: "#F4F4F5", borderColor: "#E4E4E7" }}
          >
            {agendaMockup.viewModes.map((mode, idx) => (
              <span
                key={mode}
                className="rounded-md px-2 py-0.5 text-[10.5px] font-medium"
                style={
                  idx === 0
                    ? { backgroundColor: "#FFFFFF", color: "#121215" }
                    : { color: "#6D6D7A" }
                }
              >
                {mode}
              </span>
            ))}
          </div>

          <span
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium text-white"
            style={{ backgroundColor: "#2563EB" }}
          >
            <Plus className="h-3 w-3" strokeWidth={2.2} aria-hidden="true" />
            {agendaMockup.newBookingButton.replace("+ ", "")}
          </span>
        </div>
      </div>

      {/* Grade de horários 08:00–13:00 com 4 profissionais */}
      <div className="overflow-x-auto">
        <div className="min-w-[480px]">
          <div
            className="grid border-b"
            style={{
              gridTemplateColumns: "48px repeat(4, minmax(0, 1fr))",
              backgroundColor: "#FAFAFC",
              borderColor: "#E6E3F0",
            }}
          >
            <div
              className="border-r px-1.5 py-2.5 text-center text-[10px] font-medium"
              style={{ borderColor: "#E6E3F0", color: "#8B8B99" }}
            >
              Hora
            </div>
            {agendaMockup.professionals.map((proName, colIndex) => (
              <div
                key={proName}
                className="flex items-center gap-1.5 border-r px-2.5 py-2.5 text-left last:border-r-0"
                style={{ borderColor: "#E6E3F0" }}
              >
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{
                    backgroundColor: PROFESSIONAL_DOTS[colIndex] ?? "#7C3AED",
                  }}
                  aria-hidden="true"
                />
                <span
                  className={`${poppins.className} truncate text-[11px] font-medium`}
                  style={{ color: "#121215" }}
                >
                  {proName}
                </span>
              </div>
            ))}
          </div>

          <div className="divide-y divide-[#F0EEF6]">
            {agendaMockup.timeSlots.map((slot, slotIdx) => (
              <div
                key={slot}
                className="grid min-h-[52px]"
                style={{
                  gridTemplateColumns: "48px repeat(4, minmax(0, 1fr))",
                }}
              >
                <div
                  className="flex items-start justify-center border-r pt-2 text-[10px] font-medium tabular-nums"
                  style={{ borderColor: "#E6E3F0", color: "#8B8B99" }}
                >
                  {slot}
                </div>

                {agendaMockup.professionals.map((proName, colIdx) => {
                  const appointment = agendaMockup.appointments.find(
                    (item) =>
                      item.columnIndex === colIdx &&
                      item.slotIndex === slotIdx,
                  );

                  const isVisible =
                    !appointment ||
                    reducedMotion ||
                    appointment.syncStep === undefined ||
                    syncStep >= appointment.syncStep;

                  return (
                    <div
                      key={`${proName}-${slot}`}
                      className="border-r p-1.5 last:border-r-0"
                      style={{ borderColor: "#F0EEF6" }}
                    >
                      <AnimatePresence initial={false}>
                        {appointment && isVisible && (
                          <motion.div
                            key={appointment.id}
                            initial={
                              reducedMotion ||
                              appointment.syncStep === undefined
                                ? { opacity: 1, scale: 1 }
                                : { opacity: 0, y: 6, scale: 0.95 }
                            }
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={
                              reducedMotion
                                ? { opacity: 0 }
                                : { opacity: 0, scale: 0.95 }
                            }
                            transition={{ duration: 0.28, ease: LANDING_EASE }}
                            className="rounded-lg border px-2 py-1.5 text-left"
                            style={
                              appointment.isLiveVip
                                ? {
                                    backgroundColor: "#F3F0FF",
                                    borderColor: "#7C3AED",
                                  }
                                : appointment.status === "Concluído"
                                  ? {
                                      backgroundColor: "#ECFDF5",
                                      borderColor: "#A7F3D0",
                                    }
                                  : {
                                      backgroundColor: "#EFF6FF",
                                      borderColor: "#BFDBFE",
                                    }
                            }
                          >
                            <div className="flex items-center justify-between gap-1">
                              <p
                                className="truncate text-[10.5px] font-semibold leading-tight"
                                style={{ color: "#121215" }}
                              >
                                {appointment.client}
                              </p>
                              {appointment.isLiveVip ? (
                                <Sparkles
                                  className="h-3 w-3 shrink-0"
                                  style={{ color: "#7C3AED" }}
                                  aria-hidden="true"
                                />
                              ) : (
                                <CheckCircle2
                                  className="h-3 w-3 shrink-0"
                                  style={{
                                    color:
                                      appointment.status === "Concluído"
                                        ? "#15803D"
                                        : "#2563EB",
                                  }}
                                  aria-hidden="true"
                                />
                              )}
                            </div>
                            <p
                              className="mt-0.5 truncate text-[9.5px] leading-tight"
                              style={{ color: "#4A4A57" }}
                            >
                              {appointment.service}
                            </p>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

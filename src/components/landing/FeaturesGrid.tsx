"use client";

import { useRef } from "react";
import { motion, useInView } from "framer-motion";
import {
  BarChart3,
  Cpu,
  Lock,
  MessageSquare,
  Mic,
  Send,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { FEATURES_CONTENT } from "@/src/constants/landing-data";
import type {
  FeatureAccent,
  FeatureIconKey,
  FeatureMiniUiType,
} from "@/src/constants/landing-data";
import { poppins } from "./landing-fonts";
import { LANDING_EASE, useLandingReducedMotion } from "./motion-utils";

const ACCENT_PALETTE: Record<
  FeatureAccent,
  { bg: string; fg: string; border: string }
> = {
  violet: { bg: "#F3F0FF", fg: "#7C3AED", border: "#DDD6FE" },
  coral: { bg: "#FDF2F8", fg: "#EC4899", border: "#FBCFE8" },
  emerald: { bg: "#ECFDF5", fg: "#10B981", border: "#A7F3D0" },
  amber: { bg: "#FFFBEB", fg: "#F59E0B", border: "#FDE68A" },
};

function FeatureIcon({
  iconKey,
  color,
}: {
  iconKey: FeatureIconKey;
  color: string;
}) {
  const className = "h-4 w-4";
  const style = { color };

  switch (iconKey) {
    case "message-square":
      return (
        <MessageSquare
          className={className}
          style={style}
          strokeWidth={1.85}
          aria-hidden="true"
        />
      );
    case "shield-check":
      return (
        <ShieldCheck
          className={className}
          style={style}
          strokeWidth={1.85}
          aria-hidden="true"
        />
      );
    case "lock":
      return (
        <Lock
          className={className}
          style={style}
          strokeWidth={1.85}
          aria-hidden="true"
        />
      );
    case "mic":
      return (
        <Mic
          className={className}
          style={style}
          strokeWidth={1.85}
          aria-hidden="true"
        />
      );
    case "send":
      return (
        <Send
          className={className}
          style={style}
          strokeWidth={1.85}
          aria-hidden="true"
        />
      );
    case "user-check":
      return (
        <UserCheck
          className={className}
          style={style}
          strokeWidth={1.85}
          aria-hidden="true"
        />
      );
    case "cpu":
      return (
        <Cpu
          className={className}
          style={style}
          strokeWidth={1.85}
          aria-hidden="true"
        />
      );
    case "bar-chart":
      return (
        <BarChart3
          className={className}
          style={style}
          strokeWidth={1.85}
          aria-hidden="true"
        />
      );
  }
}

function FeatureMiniUi({
  type,
  barsInView,
  reducedMotion,
}: {
  type: FeatureMiniUiType;
  barsInView: boolean;
  reducedMotion: boolean;
}) {
  switch (type) {
    case "chat":
      return (
        <div
          className="mt-5 space-y-2 rounded-xl border p-3.5"
          style={{ backgroundColor: "#F8F7FC", borderColor: "#E6E3F0" }}
        >
          <div
            className="ml-auto w-fit rounded-xl rounded-br-sm border px-3 py-1.5 text-xs"
            style={{
              backgroundColor: "#DCFCE7",
              borderColor: "#BBF7D0",
              color: "#121215",
            }}
          >
            Tem horário amanhã à tarde?
          </div>
          <div
            className="w-fit rounded-xl rounded-bl-sm border bg-white px-3 py-1.5 text-xs"
            style={{ borderColor: "#E6E3F0", color: "#4A4A57" }}
          >
            Tenho 15h com a Camila ou 16h30 com a Júlia. Qual prefere?
          </div>
        </div>
      );

    case "slots":
      return (
        <div
          className="mt-5 rounded-xl border p-3.5"
          style={{ backgroundColor: "#F8F7FC", borderColor: "#E6E3F0" }}
        >
          <div className="flex flex-wrap items-center gap-2">
            {["09:00", "10:00", "11:30 VIP", "14:00"].map((slot) => {
              const isVip = slot.includes("VIP");
              return (
                <span
                  key={slot}
                  className="rounded-lg border px-2.5 py-1 text-[11px] font-medium tabular-nums"
                  style={
                    isVip
                      ? {
                        backgroundColor: "#7C3AED",
                        borderColor: "#7C3AED",
                        color: "#FFFFFF",
                      }
                      : {
                        backgroundColor: "#FFFFFF",
                        borderColor: "#E6E3F0",
                        color: "#4A4A57",
                      }
                  }
                >
                  {slot}
                </span>
              );
            })}
          </div>
          <p className="mt-2.5 text-[11px]" style={{ color: "#6D6D7A" }}>
            Duplicidade bloqueada · Prioridade VIP ativa
          </p>
        </div>
      );

    case "pin":
      return (
        <div
          className="mt-5 rounded-xl border p-3.5"
          style={{ backgroundColor: "#FFFBEB", borderColor: "#FDE68A" }}
        >
          <div className="flex items-center gap-2">
            {[1, 2, 3, 4].map((dot, idx) => (
              <span
                key={dot}
                className="h-3 w-3 rounded-full border"
                style={{
                  backgroundColor: idx < 3 ? "#121215" : "#FFFFFF",
                  borderColor: "#121215",
                }}
              />
            ))}
          </div>
          <p className="mt-2.5 text-[11px]" style={{ color: "#78350F" }}>
            Digite o PIN do dono para liberar o caixa
          </p>
        </div>
      );

    case "bars":
      return (
        <div
          className="mt-5 rounded-xl border p-3.5"
          style={{ backgroundColor: "#F8F7FC", borderColor: "#E6E3F0" }}
        >
          <div
            className="flex items-center gap-4 text-[11px]"
            style={{ color: "#6D6D7A" }}
          >
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: "#EC4899" }}
              />
              Esta semana
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: "#DDD6FE" }}
              />
              Mês passado
            </span>
          </div>
          <div
            className="mt-3 grid grid-cols-6 items-end gap-2"
            style={{ height: "72px" }}
          >
            {FEATURES_CONTENT.featureBars.map((bar, idx) => (
              <div
                key={bar.day}
                className="flex h-full items-end justify-center gap-1"
              >
                <motion.span
                  className="w-2.5 rounded-t-sm"
                  style={{
                    height: `${bar.previousPct}%`,
                    backgroundColor: "#DDD6FE",
                    transformOrigin: "bottom",
                  }}
                  initial={reducedMotion ? { scaleY: 1 } : { scaleY: 0 }}
                  animate={
                    barsInView || reducedMotion ? { scaleY: 1 } : { scaleY: 0 }
                  }
                  transition={{
                    duration: reducedMotion ? 0 : 0.6,
                    delay: reducedMotion ? 0 : idx * 0.05,
                    ease: LANDING_EASE,
                  }}
                />
                <motion.span
                  className="w-2.5 rounded-t-sm"
                  style={{
                    height: `${bar.currentPct}%`,
                    background:
                      "linear-gradient(180deg, #EC4899 0%, #7C3AED 100%)",
                    transformOrigin: "bottom",
                  }}
                  initial={reducedMotion ? { scaleY: 1 } : { scaleY: 0 }}
                  animate={
                    barsInView || reducedMotion ? { scaleY: 1 } : { scaleY: 0 }
                  }
                  transition={{
                    duration: reducedMotion ? 0 : 0.7,
                    delay: reducedMotion ? 0 : 0.08 + idx * 0.05,
                    ease: LANDING_EASE,
                  }}
                />
              </div>
            ))}
          </div>
        </div>
      );

    case "broadcast":
      return (
        <div
          className="mt-5 rounded-xl border p-3.5"
          style={{ backgroundColor: "#F8F7FC", borderColor: "#E6E3F0" }}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className="rounded-full px-2.5 py-0.5 text-[11px] font-medium text-white"
              style={{ backgroundColor: "#7C3AED" }}
            >
              Clientes VIP
            </span>
            <span
              className="rounded-full border bg-white px-2.5 py-0.5 text-[11px]"
              style={{ borderColor: "#E6E3F0", color: "#6D6D7A" }}
            >
              Aniversariantes do mês
            </span>
            <span
              className="rounded-full border bg-white px-2.5 py-0.5 text-[11px]"
              style={{ borderColor: "#E6E3F0", color: "#6D6D7A" }}
            >
              Sem visita há 30 dias
            </span>
          </div>
          <p
            className="mt-2.5 rounded-lg border bg-white px-3 py-2 text-xs"
            style={{ borderColor: "#E6E3F0", color: "#4A4A57" }}
          >
            “Oi, Ana! Faz tempo que não te vemos por aqui. Quer reservar um
            horário esta semana?”
          </p>
        </div>
      );

    case "rescue":
      return (
        <div
          className="mt-5 space-y-2 rounded-xl border p-3.5"
          style={{ backgroundColor: "#ECFDF5", borderColor: "#A7F3D0" }}
        >
          {[
            {
              name: "Camila R.",
              days: "42 dias sem visita",
              status: "Reagendada",
            },
            {
              name: "Bruno S.",
              days: "34 dias sem visita",
              status: "Convidado",
            },
          ].map((row) => (
            <div
              key={row.name}
              className="flex items-center justify-between rounded-lg border bg-white px-3 py-2 text-xs"
              style={{ borderColor: "#D1FAE5" }}
            >
              <div>
                <p className="font-semibold" style={{ color: "#121215" }}>
                  {row.name}
                </p>
                <p className="text-[11px]" style={{ color: "#6D6D7A" }}>
                  {row.days}
                </p>
              </div>
              <span
                className="rounded-full px-2.5 py-0.5 text-[10px] font-semibold"
                style={{ backgroundColor: "#DCFCE7", color: "#15803D" }}
              >
                {row.status}
              </span>
            </div>
          ))}
        </div>
      );

    case "ai-prompt":
      return (
        <div
          className="mt-5 space-y-2 rounded-xl border p-3.5"
          style={{ backgroundColor: "#FDF2F8", borderColor: "#FBCFE8" }}
        >
          <p
            className="rounded-lg border bg-white px-3 py-2 text-xs font-medium"
            style={{ borderColor: "#FCE7F3", color: "#121215" }}
          >
            “Qual profissional mais faturou este mês?”
          </p>
          <p className="text-[11px] leading-snug" style={{ color: "#4A4A57" }}>
            Rafael Monteiro lidera o mês com R$ 5.420 em serviços e 14% em
            revenda.
          </p>
        </div>
      );

    case "kpis":
      return (
        <div
          className="mt-5 grid grid-cols-3 gap-2 rounded-xl border p-3.5"
          style={{ backgroundColor: "#FFF8F3", borderColor: "#FED7AA" }}
        >
          {[
            { label: "Retorno", value: "68%", color: "#7C3AED" },
            { label: "Ocupação", value: "79%", color: "#10B981" },
            { label: "Ticket", value: "R$ 118", color: "#F97316" },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="rounded-lg border bg-white p-2.5 text-center"
              style={{ borderColor: "#FFEDD5" }}
            >
              <p className="text-[10px]" style={{ color: "#6D6D7A" }}>
                {kpi.label}
              </p>
              <p
                className={`${poppins.className} mt-0.5 text-base font-bold tabular-nums`}
                style={{ color: kpi.color }}
              >
                {kpi.value}
              </p>
            </div>
          ))}
        </div>
      );
  }
}

export function FeaturesGrid() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const barsInView = useInView(sectionRef, { once: true, margin: "-80px" });
  const reducedMotion = useLandingReducedMotion();

  return (
    <section
      id={FEATURES_CONTENT.sectionId}
      aria-labelledby="features-heading"
      className="lp-section w-full border-y py-20 sm:py-24"
      style={{
        backgroundColor: "#F2EFFD",
        borderColor: "#E5DFF8",
      }}
    >
      <div ref={sectionRef} className="lp-container">
        <div className="max-w-2xl">
          <h2
            id="features-heading"
            className={`${poppins.className} lp-h2 text-balance font-medium`}
          >
            {FEATURES_CONTENT.titlePrefix}{" "}
            <span style={{ color: "#7C3AED" }}>
              {FEATURES_CONTENT.titleItalic}
            </span>
          </h2>
        </div>

        {/* Grid Bento de 8 cards brancos com ícones coloridos e hover com elevação */}
        <div className="lp-bento-grid mt-10">
          {FEATURES_CONTENT.cards.map((card) => {
            const palette = ACCENT_PALETTE[card.accent];
            return (
              <article
                key={card.id}
                className={`lp-card flex flex-col justify-between p-6 ${card.span === "wide" ? "lp-bento-wide" : "lp-bento-narrow"
                  }`}
              >
                <div>
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded-xl border"
                    style={{
                      backgroundColor: palette.bg,
                      borderColor: palette.border,
                    }}
                  >
                    <FeatureIcon iconKey={card.iconKey} color={palette.fg} />
                  </div>

                  <h3 className={`${poppins.className} lp-h3 mt-4`}>
                    {card.title}
                  </h3>

                  <p
                    className="mt-2 text-[14px] leading-relaxed"
                    style={{ color: "#4A4A57" }}
                  >
                    {card.description}
                  </p>
                </div>

                <FeatureMiniUi
                  type={card.miniUi}
                  barsInView={barsInView}
                  reducedMotion={reducedMotion}
                />
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

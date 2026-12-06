"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Banknote,
  Bell,
  CalendarDays,
  ChartNoAxesColumn,
  CheckCheck,
  Mic,
  Package,
  Play,
  Users,
} from "lucide-react";
import {
  HERO_SHOWCASE_NICHES,
  type HeroShowcaseNiche,
  type HeroShowcaseNicheId,
} from "@/src/constants/landing-data";
import { bricolageGrotesque, dmSans } from "./landing-fonts";
import { LANDING_EASE, useLandingReducedMotion } from "./motion-utils";

const hours = ["17:00", "18:00", "19:00", "20:00", "21:00"];
const waveform = [30, 48, 82, 57, 94, 71, 100, 55, 80, 44, 68, 35, 50, 30, 44, 24];
const menu = [
  { label: "Agenda", icon: CalendarDays },
  { label: "Clientes", icon: Users },
  { label: "Estoque", icon: Package },
  { label: "Caixa", icon: Banknote },
  { label: "Relatórios", icon: ChartNoAxesColumn },
];

const desktopStage: CSSProperties = {
  position: "relative",
  width: "100%",
  maxWidth: "1080px",
  aspectRatio: "1080 / 590",
  margin: "0 auto",
  isolation: "isolate",
  containerType: "inline-size",
};

const agendaGrid: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "52px repeat(4, minmax(0, 1fr))",
  alignItems: "center",
};

/** Ícone SVG oficial do WhatsApp (balão com telefone interno) para reconhecimento imediato do canal. */
function WhatsAppIcon({ size = 20 }: { size?: number }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 32 32"
      width={size}
      height={size}
      fill="currentColor"
    >
      <path d="M16.01 3.2c-7.07 0-12.8 5.73-12.8 12.8 0 2.26.59 4.46 1.71 6.4L3.1 28.8l6.58-1.73a12.74 12.74 0 0 0 6.33 1.67h.01c7.06 0 12.79-5.73 12.79-12.79 0-3.42-1.33-6.63-3.75-9.05a12.72 12.72 0 0 0-9.05-3.7zm0 23.38h-.01a10.6 10.6 0 0 1-5.41-1.48l-.39-.23-3.9 1.02 1.04-3.8-.25-.4a10.58 10.58 0 0 1-1.63-5.64c0-5.85 4.76-10.61 10.61-10.61 2.83 0 5.5 1.1 7.5 3.11a10.54 10.54 0 0 1 3.1 7.51c0 5.85-4.76 10.52-10.66 10.52zm5.82-7.95c-.32-.16-1.88-.93-2.18-1.03-.29-.11-.5-.16-.72.16-.21.32-.82 1.03-1.01 1.24-.19.21-.37.24-.69.08-.32-.16-1.35-.5-2.57-1.59-.95-.85-1.59-1.9-1.78-2.22-.19-.32-.02-.49.14-.65.14-.14.32-.37.48-.56.16-.19.21-.32.32-.53.11-.21.05-.4-.03-.56-.08-.16-.72-1.73-.98-2.37-.26-.62-.52-.54-.72-.55h-.61c-.21 0-.56.08-.85.4-.29.32-1.12 1.09-1.12 2.66 0 1.57 1.15 3.09 1.31 3.3.16.21 2.26 3.45 5.47 4.84.76.33 1.36.53 1.82.68.76.24 1.46.21 2.01.13.61-.09 1.88-.77 2.15-1.51.27-.74.27-1.38.19-1.51-.08-.13-.29-.21-.61-.37z" />
    </svg>
  );
}

function ChatBubble({
  children,
  sent = false,
  label,
}: {
  children: ReactNode;
  sent?: boolean;
  label?: string;
}) {
  return (
    <div
      style={{
        alignSelf: sent ? "flex-end" : "flex-start",
        maxWidth: "95%",
        backgroundColor: sent ? "#DCF8C6" : "#FFFFFF",
        color: "#111827",
        fontWeight: 500,
        lineHeight: 1.35,
        padding: "6px 9px",
        borderRadius: sent ? "12px 4px 12px 12px" : "4px 12px 12px 12px",
        boxShadow: "0 1px 2px rgba(27, 22, 51, 0.08)",
      }}
    >
      {label && (
        <p style={{ marginBottom: "2px", fontWeight: 700, fontSize: "10px", color: "#0F6B5C" }}>
          {label}
        </p>
      )}
      {children}
    </div>
  );
}

function AudioBubble({
  duration,
  time,
  reducedMotion,
}: {
  duration: string;
  time: string;
  reducedMotion: boolean;
}) {
  return (
    <>
      <div style={{ display: "flex", width: "152px", maxWidth: "100%", alignItems: "center", gap: "6px" }}>
        <span
          aria-hidden="true"
          style={{
            width: 24,
            height: 24,
            borderRadius: "9999px",
            backgroundColor: "#0F6B5C",
            color: "#FFFFFF",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <Play style={{ width: 11, height: 11, marginLeft: 1 }} fill="currentColor" />
        </span>
        <div
          aria-hidden="true"
          style={{
            display: "flex",
            height: 20,
            flex: 1,
            alignItems: "center",
            justifyContent: "space-between",
            gap: "2px",
          }}
        >
          {waveform.map((height, index) => (
            <motion.span
              key={index}
              animate={
                reducedMotion
                  ? undefined
                  : { scaleY: [0.45, 1, 0.55] }
              }
              transition={
                reducedMotion
                  ? undefined
                  : {
                      duration: 1.05 + (index % 4) * 0.18,
                      repeat: Infinity,
                      repeatType: "mirror",
                      ease: "easeInOut",
                      delay: index * 0.055,
                    }
              }
              style={{
                width: 2,
                height: `${height}%`,
                borderRadius: "9999px",
                backgroundColor: "#0F6B5C",
                transformOrigin: "center",
              }}
            />
          ))}
        </div>
        <span style={{ fontSize: "10px", color: "#0F6B5C", fontWeight: 600, flexShrink: 0 }}>
          {duration}
        </span>
      </div>
      <p
        style={{
          marginTop: "2px",
          display: "flex",
          alignItems: "center",
          justifyContent: "flex-end",
          gap: "2px",
          fontSize: "9.5px",
          color: "#0F6B5C",
        }}
      >
        {time} <CheckCheck aria-hidden="true" style={{ width: 11, height: 11 }} />
      </p>
    </>
  );
}

function ConfirmedCard({
  detail,
  desktop,
  reducedMotion,
  overlayOnMobile = false,
}: {
  detail: string;
  desktop: boolean;
  reducedMotion: boolean;
  overlayOnMobile?: boolean;
}) {
  const cardBody = (
    <div
      style={{
        ...(overlayOnMobile
          ? {
            position: "relative",
            zIndex: 25,
            width: "100%",
            maxWidth: "264px",
          }
          : {
            position: "relative",
            width: "100%",
          }),
        display: "flex",
        alignItems: "center",
        gap: "10px",
        borderRadius: "14px",
        border: "1px solid #E9E3F6",
        backgroundColor: "#FFFFFF",
        padding: overlayOnMobile ? "9px 12px" : "10px 14px",
        boxShadow: "0 18px 40px -14px rgba(60, 40, 120, 0.36)",
      }}
    >
      <span
        aria-hidden="true"
        style={{
          width: 38,
          height: 38,
          borderRadius: 12,
          backgroundColor: "#25D366",
          color: "#FFFFFF",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        <WhatsAppIcon size={22} />
      </span>
      <div style={{ minWidth: 0 }}>
        <p
          className={bricolageGrotesque.className}
          style={{ fontSize: "12.5px", fontWeight: 700, color: "#1B1633", lineHeight: 1.2 }}
        >
          Agendamento confirmado!
        </p>
        <p
          style={{
            marginTop: "2px",
            fontSize: "10.5px",
            fontWeight: 500,
            color: "#4A4A57",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {detail}
        </p>
      </div>
    </div>
  );

  if (!desktop) {
    return (
      <motion.div
        initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{
          duration: reducedMotion ? 0.18 : 0.42,
          delay: reducedMotion ? 0 : 0.42,
          ease: [0.22, 1, 0.36, 1],
        }}
      >
        {cardBody}
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{
        duration: reducedMotion ? 0.18 : 0.42,
        delay: reducedMotion ? 0 : 0.52,
        ease: [0.22, 1, 0.36, 1],
      }}
      style={{
        position: "absolute",
        right: "2%",
        top: "0%",
        zIndex: 40,
      }}
    >
      {cardBody}
    </motion.div>
  );
}

function ClientPhone({
  niche,
  desktop,
  tablet = false,
  reducedMotion,
}: {
  niche: HeroShowcaseNiche;
  desktop: boolean;
  tablet?: boolean;
  reducedMotion: boolean;
}) {
  // Sem promoção forçada de camada GPU (sem translateZ/willChange/backfaceVisibility) para manter texto rotacionado nítido.
  const phoneShell = (
    <div
      className={
        desktop
          ? undefined
          : tablet
            ? "relative w-[270px] max-w-full min-h-[450px] mx-auto"
            : "relative w-[285px] max-w-full min-h-[450px] mx-auto"
      }
      style={{
        ...(desktop
          ? {
            width: "100%",
            height: "100%",
            transform: "rotate(-5deg)",
          }
          : {
            position: "relative",
            width: tablet ? "270px" : "285px",
            maxWidth: "100%",
            minHeight: "450px",
            margin: "0 auto",
          }),
        backgroundColor: "#EFE9E1",
        border: "5px solid #1B1633",
        borderRadius: "30px",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        boxShadow: "0 28px 56px -24px rgba(34, 24, 78, 0.42)",
      }}
    >
      <div
        style={{
          backgroundColor: "#0F6B5C",
          color: "#FFFFFF",
          padding: "10px 12px",
          display: "flex",
          alignItems: "center",
          gap: "9px",
        }}
      >
        <span
          aria-hidden="true"
          style={{
            width: 32,
            height: 32,
            borderRadius: "9999px",
            backgroundColor: "#25D366",
            color: "#FFFFFF",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
            boxShadow: "0 2px 6px rgba(0, 0, 0, 0.18)",
          }}
        >
          <WhatsAppIcon size={18} />
        </span>
        <div style={{ minWidth: 0 }}>
          <p
            className={bricolageGrotesque.className}
            style={{
              fontSize: "13px",
              fontWeight: 700,
              lineHeight: 1.15,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {niche.businessName}
          </p>
          <p style={{ fontSize: "10.5px", color: "#D1FAE5", fontWeight: 500 }}>
            Recepcionista IA · online
          </p>
        </div>
      </div>

      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          padding: "10px 9px",
          fontSize: "11.5px",
          fontWeight: 500,
          lineHeight: 1.35,
          color: "#111827",
        }}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={niche.id}
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={{
              duration: reducedMotion ? 0.16 : 0.22,
              ease: [0.22, 1, 0.36, 1],
            }}
            style={{
              display: "flex",
              flex: 1,
              flexDirection: "column",
              gap: "7px",
            }}
          >
            <ChatBubble sent>
              <AudioBubble
                duration={niche.audioDuration}
                time={niche.audioTime}
                reducedMotion={reducedMotion}
              />
            </ChatBubble>
            <ChatBubble label="Recepcionista IA">{niche.aiQuestion}</ChatBubble>
            <ChatBubble sent>{niche.clientReply}</ChatBubble>
            <ChatBubble>{niche.aiConfirmation}</ChatBubble>
          </motion.div>
        </AnimatePresence>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: "6px", padding: "0 9px 9px" }}>
        <span
          style={{
            flex: 1,
            borderRadius: "9999px",
            backgroundColor: "#FFFFFF",
            padding: "6px 11px",
            fontSize: "11px",
            color: "#6A6485",
          }}
        >
          Mensagem
        </span>
        <span
          aria-hidden="true"
          style={{
            width: 28,
            height: 28,
            borderRadius: "9999px",
            backgroundColor: "#0F6B5C",
            color: "#FFFFFF",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <Mic style={{ width: 14, height: 14 }} />
        </span>
      </div>
    </div>
  );

  if (!desktop) {
    return (
      <motion.div
        initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          duration: reducedMotion ? 0.2 : 0.5,
          delay: reducedMotion ? 0 : 0.32,
          ease: [0.22, 1, 0.36, 1],
        }}
        className="relative"
      >
        {phoneShell}
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: reducedMotion ? 0.2 : 0.5,
        delay: reducedMotion ? 0 : 0.38,
        ease: [0.22, 1, 0.36, 1],
      }}
      style={{
        position: "absolute",
        left: "2.5%",
        top: "7%",
        width: "21.5%",
        height: "82%",
        zIndex: 20,
      }}
    >
      {phoneShell}
    </motion.div>
  );
}

function ClientVoiceNote({
  niche,
  reducedMotion,
}: {
  niche: HeroShowcaseNiche;
  reducedMotion: boolean;
}) {
  // Balão compacto posicionado após a coluna de horários, deixando o chat, "18:00" e "19:00" 100% livres.
  return (
    <motion.div
      initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{
        duration: reducedMotion ? 0.18 : 0.42,
        delay: reducedMotion ? 0 : 0.46,
        ease: [0.22, 1, 0.36, 1],
      }}
      className="max-w-[205px]"
      style={{
        position: "absolute",
        left: "32%",
        top: "33%",
        width: "19%",
        maxWidth: "205px",
        zIndex: 30,
        display: "flex",
        alignItems: "center",
        gap: "8px",
        borderRadius: "14px",
        border: "1px solid #BBF7D0",
        backgroundColor: "#DCF8C6",
        padding: "7px 10px",
        boxShadow: "0 18px 36px -14px rgba(15, 107, 92, 0.35)",
      }}
    >
      <span
        aria-hidden="true"
        style={{
          width: 32,
          height: 32,
          borderRadius: "9999px",
          backgroundColor: "#0F6B5C",
          color: "#FFFFFF",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        <Mic style={{ width: 16, height: 16 }} />
      </span>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={niche.id}
          initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
          transition={{ duration: reducedMotion ? 0.15 : 0.22, ease: [0.22, 1, 0.36, 1] }}
          style={{ minWidth: 0 }}
        >
          <p style={{ fontSize: "10.5px", fontWeight: 700, color: "#0F6B5C" }}>
            Cliente · {niche.clientName}
          </p>
          <p style={{ fontSize: "11.5px", fontWeight: 600, color: "#1B1633", lineHeight: 1.25 }}>
            {niche.voiceNoteText}
          </p>
        </motion.div>
      </AnimatePresence>
    </motion.div>
  );
}

function ReminderCard({
  detail,
  desktop,
  reducedMotion,
}: {
  detail: string;
  desktop: boolean;
  reducedMotion: boolean;
}) {
  return (
    <motion.div
      initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{
        duration: reducedMotion ? 0.18 : 0.42,
        delay: reducedMotion ? 0 : 0.52,
        ease: [0.22, 1, 0.36, 1],
      }}
      style={{
        ...(desktop
          ? {
            position: "absolute",
            top: "73%",
            right: "4%",
            left: "auto",
            zIndex: 40,
          }
          : {
            position: "relative",
            width: "100%",
          }),
        display: "flex",
        alignItems: "center",
        gap: "10px",
        borderRadius: "14px",
        border: "1px solid #DDD6FE",
        backgroundColor: "#FFFFFF",
        padding: "10px 14px",
        boxShadow: "0 18px 40px -16px rgba(60, 40, 120, 0.28)",
      }}
    >
      <span
        aria-hidden="true"
        style={{
          width: 36,
          height: 36,
          borderRadius: 10,
          backgroundColor: "#EDE9FE",
          color: "#6D45F5",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        <Bell style={{ width: 18, height: 18 }} />
      </span>
      <div style={{ minWidth: 0 }}>
        <p className={bricolageGrotesque.className} style={{ fontSize: "13px", fontWeight: 700, color: "#1B1633", lineHeight: 1.2 }}>
          Lembrete enviado · 1h antes
        </p>
        <p style={{ marginTop: "2px", fontSize: "11px", fontWeight: 500, color: "#3F3F46" }}>
          {detail}
        </p>
      </div>
    </motion.div>
  );
}

function DesktopAgenda({
  niche,
  reducedMotion,
}: {
  niche: HeroShowcaseNiche;
  reducedMotion: boolean;
}) {
  return (
    <motion.div
      initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: reducedMotion ? 0.2 : 0.55,
        delay: reducedMotion ? 0 : 0.25,
        ease: [0.22, 1, 0.36, 1],
      }}
      style={{
        position: "absolute",
        left: "22.5%",
        top: "7%",
        width: "76%",
        height: "78%",
        zIndex: 10,
        backgroundColor: "#FFFFFF",
        borderRadius: "20px",
        border: "1px solid #DDD6FE",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        boxShadow: "0 30px 60px -28px rgba(60, 40, 120, 0.38)",
      }}
    >
      <div
        aria-hidden="true"
        style={{
          display: "flex",
          height: "28px",
          alignItems: "center",
          gap: "6px",
          borderBottom: "1px solid #E9E3F6",
          padding: "0 14px",
          backgroundColor: "#FAF8FF",
          flexShrink: 0,
        }}
      >
        <span style={{ width: 10, height: 10, borderRadius: "9999px", backgroundColor: "#FF5F56", display: "inline-block" }} />
        <span style={{ width: 10, height: 10, borderRadius: "9999px", backgroundColor: "#FFBD2E", display: "inline-block" }} />
        <span style={{ width: 10, height: 10, borderRadius: "9999px", backgroundColor: "#27C93F", display: "inline-block" }} />
      </div>

      <div style={{ display: "flex", flex: 1, minHeight: 0 }}>
        {/* Sidebar compacta apenas com ícones para evitar qualquer corte de texto pela borda do celular */}
        <div
          style={{
            width: "44px",
            flexShrink: 0,
            backgroundColor: "#F6F2FF",
            borderRight: "1px solid #E9E3F6",
            padding: "12px 6px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "8px",
          }}
        >
          {menu.map(({ label, icon: Icon }) => {
            const isActive = label === "Agenda";
            return (
              <span
                key={label}
                title={label}
                aria-label={label}
                style={{
                  width: 30,
                  height: 30,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: 8,
                  backgroundColor: isActive ? "#EBE3FF" : "transparent",
                  color: isActive ? "#6D45F5" : "#5B5575",
                }}
              >
                <Icon aria-hidden="true" style={{ width: 15, height: 15, flexShrink: 0 }} />
              </span>
            );
          })}
        </div>

        <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
          <div
            style={{
              display: "flex",
              height: "46px",
              alignItems: "center",
              justifyContent: "space-between",
              borderBottom: "1px solid #E9E3F6",
              padding: "0 18px",
              flexShrink: 0,
            }}
          >
            <div style={{ display: "flex", alignItems: "baseline", gap: "10px" }}>
              <p className={bricolageGrotesque.className} style={{ fontSize: "21px", fontWeight: 700, color: "#1B1633" }}>
                Agenda
              </p>
              <span style={{ fontSize: "11.5px", fontWeight: 600, color: "#6D45F5" }}>
                {niche.businessName}
              </span>
            </div>
            <span
              style={{
                borderRadius: "9999px",
                backgroundColor: "#EDE8FF",
                color: "#4C1D95",
                padding: "4px 12px",
                fontSize: "11px",
                fontWeight: 600,
                whiteSpace: "nowrap",
              }}
            >
              Dezembro de 2026
            </span>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={niche.id}
              initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{
                duration: reducedMotion ? 0.16 : 0.22,
                ease: [0.22, 1, 0.36, 1],
              }}
              style={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0 }}
            >
              <div
                style={{
                  ...agendaGrid,
                  height: "36px",
                  borderBottom: "1px dashed #DDD6FE",
                  paddingRight: "8px",
                  flexShrink: 0,
                }}
              >
                <span />
                {niche.professionals.map(({ name, color }) => (
                  <p
                    key={name}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                      padding: "0 6px",
                      fontSize: "11.5px",
                      fontWeight: 700,
                      color: "#1B1633",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: "9999px",
                        backgroundColor: color,
                        flexShrink: 0,
                      }}
                    />
                    {name}
                  </p>
                ))}
              </div>

              <div
                style={{
                  ...agendaGrid,
                  gridAutoRows: "33px",
                  paddingRight: "8px",
                  flex: 1,
                }}
              >
                {hours.map((hour, index) => (
                  <div
                    key={hour}
                    style={{
                      gridColumn: "1 / -1",
                      gridRow: `${index * 2 + 1} / span 2`,
                      alignSelf: "stretch",
                      borderBottom: "1px dashed #E9E3F6",
                      padding: "6px 8px 0",
                      fontSize: "10.5px",
                      fontWeight: 600,
                      color: "#6A6485",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {hour}
                  </div>
                ))}

                {niche.appointments.map(({ professional, slot, client, service, status }) => {
                  const isAi = status === "Via IA";
                  const profColor = niche.professionals[professional].color;
                  return (
                    <div
                      key={`${niche.id}-${client}-${slot}`}
                      style={{
                        gridColumn: professional + 2,
                        gridRow: `${slot} / span 2`,
                        zIndex: isAi ? 15 : 10,
                        margin: "5px 4px 0",
                        alignSelf: "start",
                        borderRadius: "9px",
                        padding: "5px 8px",
                        fontSize: "10.5px",
                        lineHeight: 1.25,
                        opacity: status === "Concluído" ? 0.78 : 1,
                        ...(isAi
                          ? {
                            backgroundColor: "#EDE8FF",
                            border: "2px solid #6D45F5",
                            boxShadow: "0 10px 22px -6px rgba(109, 69, 245, 0.38)",
                          }
                          : {
                            backgroundColor: "#FFFFFF",
                            border: "1px solid #E5DEFA",
                            borderLeft: `3px solid ${profColor}`,
                            boxShadow: "0 2px 6px rgba(27, 22, 51, 0.05)",
                          }),
                      }}
                    >
                      <p style={{ fontSize: "11px", fontWeight: 600, color: "#111827", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {client}
                      </p>
                      <p style={{ fontSize: "11px", color: "#3F3F46", fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {service}
                      </p>
                      {isAi && (
                        <motion.p
                          initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{
                            duration: reducedMotion ? 0.16 : 0.28,
                            delay: reducedMotion ? 0 : 0.12,
                            ease: LANDING_EASE,
                          }}
                          style={{
                            backgroundColor: "#6D45F5",
                            color: "#FFFFFF",
                            fontSize: "9px",
                            padding: "1px 7px",
                            borderRadius: "9999px",
                            display: "inline-block",
                            fontWeight: 700,
                            marginTop: "3px",
                          }}
                        >
                          Agendado via IA
                        </motion.p>
                      )}
                    </div>
                  );
                })}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </motion.div>
  );
}

function MobileAgenda({
  niche,
  reducedMotion,
}: {
  niche: HeroShowcaseNiche;
  reducedMotion: boolean;
}) {
  return (
    <motion.div
      initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: reducedMotion ? 0.18 : 0.55,
        delay: reducedMotion ? 0 : 0.25,
        ease: [0.22, 1, 0.36, 1],
      }}
      style={{
        width: "100%",
        backgroundColor: "#FFFFFF",
        borderRadius: "18px",
        border: "1px solid #DDD6FE",
        overflow: "hidden",
        boxShadow: "0 18px 36px -18px rgba(60, 40, 120, 0.25)",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderBottom: "1px solid #E9E3F6",
          padding: "12px 14px",
          backgroundColor: "#FAF8FF",
        }}
      >
        <div>
          <p className={bricolageGrotesque.className} style={{ fontSize: "16px", fontWeight: 700, color: "#1B1633" }}>
            Agenda · {niche.businessName}
          </p>
          <p style={{ fontSize: "11px", color: "#6A6485", fontWeight: 500 }}>
            Dezembro de 2026
          </p>
        </div>
        <div aria-hidden="true" style={{ display: "flex", alignItems: "center", gap: "5px" }}>
          <span style={{ width: 9, height: 9, borderRadius: "9999px", backgroundColor: "#FF5F56" }} />
          <span style={{ width: 9, height: 9, borderRadius: "9999px", backgroundColor: "#FFBD2E" }} />
          <span style={{ width: 9, height: 9, borderRadius: "9999px", backgroundColor: "#27C93F" }} />
        </div>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.ul
          key={niche.id}
          initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
          transition={{ duration: reducedMotion ? 0.16 : 0.22, ease: [0.22, 1, 0.36, 1] }}
          style={{ listStyle: "none", margin: 0, padding: "10px 12px", display: "flex", flexDirection: "column", gap: "8px" }}
        >
          {niche.appointments.slice(6, 11).map(({ professional, time, client, service, status }) => {
            const isAi = status === "Via IA";
            const prof = niche.professionals[professional];
            return (
              <li
                key={`${niche.id}-mob-${client}-${time}`}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "10px",
                  borderRadius: "10px",
                  padding: "8px 10px",
                  ...(isAi
                    ? {
                      backgroundColor: "#EDE8FF",
                      border: "2px solid #6D45F5",
                    }
                    : {
                      backgroundColor: "#FFFFFF",
                      border: "1px solid #E9E3F6",
                      borderLeft: `3px solid ${prof.color}`,
                    }),
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <p style={{ fontSize: "12px", fontWeight: 700, color: "#1B1633" }}>
                    <span style={{ color: "#6D45F5", fontVariantNumeric: "tabular-nums", marginRight: "6px" }}>
                      {time}
                    </span>
                    {service}
                  </p>
                  <p style={{ fontSize: "11px", color: "#3F3F46", marginTop: "2px" }}>
                    {prof.name} · {client}
                  </p>
                </div>
                <span
                  style={{
                    flexShrink: 0,
                    borderRadius: "9999px",
                    padding: "2px 8px",
                    fontSize: "10px",
                    fontWeight: 700,
                    backgroundColor: isAi ? "#6D45F5" : "#F3F0FF",
                    color: isAi ? "#FFFFFF" : "#5B5575",
                  }}
                >
                  {status}
                </span>
              </li>
            );
          })}
        </motion.ul>
      </AnimatePresence>
    </motion.div>
  );
}

export function HeroShowcase() {
  const [selectedId, setSelectedId] = useState<HeroShowcaseNicheId>("salao");
  const reducedMotion = useLandingReducedMotion();
  const activeNiche =
    HERO_SHOWCASE_NICHES.find((item) => item.id === selectedId) ??
    HERO_SHOWCASE_NICHES[0];

  return (
    <div
      className={dmSans.className}
      style={{
        marginTop: "20px",
        marginBottom: "16px",
        marginInline: "auto",
        width: "100%",
        maxWidth: "1080px",
        color: "#1B1633",
      }}
    >
      <style>{`
        .lp-showcase-tablet { display: none; }
        .lp-showcase-desktop { display: none; }
        @media (min-width: 768px) and (max-width: 1023px) {
          .lp-showcase-mobile { display: none; }
          .lp-showcase-tablet { display: grid; }
        }
        @media (min-width: 1024px) {
          .lp-showcase-desktop { display: block; }
          .lp-showcase-mobile { display: none; }
          .lp-showcase-tablet { display: none; }
        }
        .lp-niche-tab {
          outline: none;
          transition:
            transform 160ms cubic-bezier(0.23, 1, 0.32, 1),
            background-color 200ms ease,
            color 200ms ease,
            border-color 200ms ease,
            box-shadow 200ms ease;
        }
        .lp-niche-tab:focus,
        .lp-niche-tab:focus-visible {
          outline: none;
        }
        .lp-niche-tab:active {
          transform: scale(0.97);
        }
        @media (hover: hover) and (pointer: fine) {
          .lp-niche-tab:hover {
            transform: translateY(-1px);
          }
          .lp-niche-tab:active {
            transform: scale(0.97);
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .lp-niche-tab,
          .lp-niche-tab:hover,
          .lp-niche-tab:active {
            transform: none;
          }
        }
      `}</style>

      {/* Seletor interativo de nicho acima do mockup */}
      <motion.div
        role="tablist"
        aria-label="Escolha o segmento do seu negócio"
        initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          duration: reducedMotion ? 0.18 : 0.5,
          delay: reducedMotion ? 0 : 0.3,
          ease: [0.22, 1, 0.36, 1],
        }}
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "center",
          gap: "8px",
          marginBottom: "16px",
        }}
      >
        {HERO_SHOWCASE_NICHES.map((niche) => {
          const isSelected = niche.id === activeNiche.id;
          return (
            <button
              key={niche.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setSelectedId(niche.id)}
              className="lp-niche-tab outline-none focus:outline-none focus-visible:outline-none focus:ring-0"
              style={{
                position: "relative",
                borderRadius: "9999px",
                padding: "8px 16px",
                fontSize: "13px",
                fontWeight: isSelected ? 600 : 500,
                cursor: "pointer",
                outline: "none",
                border: isSelected ? "1px solid #1B1633" : "1px solid #E6E3F0",
                backgroundColor: isSelected ? "#1B1633" : "#FFFFFF",
                color: isSelected ? "#FFFFFF" : "#4A4A57",
                boxShadow: isSelected
                  ? "0 8px 20px -6px rgba(18, 18, 21, 0.32)"
                  : "0 2px 6px rgba(18, 18, 21, 0.04)",
              }}
            >
              {niche.label}
            </button>
          );
        })}
      </motion.div>

      <figure
        aria-label={`Demonstração interativa do NomeGo para ${activeNiche.label}: cliente agendando pelo WhatsApp com a recepcionista IA e agenda atualizada automaticamente`}
        style={{ margin: 0, width: "100%" }}
      >
        {/* Modo Mobile (< 768px): card flutuante no espaço bege livre entre a última mensagem e "Mensagem" + seta pontilhada até a Agenda */}
        <div className="lp-showcase-mobile max-w-md mx-auto flex flex-col gap-4">
          <div
            style={{
              position: "relative",
              width: "100%",
              maxWidth: "320px",
              margin: "0 auto",
              paddingBottom: "22px",
            }}
          >
            <ClientPhone niche={activeNiche} desktop={false} reducedMotion={reducedMotion} />
            <div
              style={{
                position: "absolute",
                top: "65%",
                left: "0px",
                width: "264px",
                zIndex: 25,
              }}
            >
              <ConfirmedCard
                detail={activeNiche.confirmedDetail}
                desktop={false}
                reducedMotion={reducedMotion}
                overlayOnMobile
              />
            </div>
            {/* Linha pontilhada SVG violeta saindo da base do card flutuante até o topo da Agenda abaixo */}
            <svg
              aria-hidden="true"
              viewBox="0 0 24 132"
              fill="none"
              style={{
                position: "absolute",
                left: "132px",
                top: "348px",
                width: "24px",
                height: "132px",
                transform: "translateX(-50%)",
                zIndex: 20,
                pointerEvents: "none",
              }}
            >
              <motion.path
                d="M12 2v118"
                stroke="#6D45F5"
                strokeWidth="2.2"
                strokeDasharray="4 4"
                strokeLinecap="round"
                initial={reducedMotion ? { opacity: 1 } : { pathLength: 0, opacity: 0.4 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{
                  duration: reducedMotion ? 0 : 0.55,
                  delay: reducedMotion ? 0 : 0.45,
                  ease: LANDING_EASE,
                }}
              />
              <motion.path
                d="m7 118 5 9 5-9z"
                fill="#6D45F5"
                initial={{ opacity: reducedMotion ? 1 : 0 }}
                animate={{ opacity: 1 }}
                transition={{
                  duration: reducedMotion ? 0 : 0.18,
                  delay: reducedMotion ? 0 : 0.9,
                }}
              />
            </svg>
          </div>
          <MobileAgenda niche={activeNiche} reducedMotion={reducedMotion} />
          <ReminderCard detail={activeNiche.reminderDetail} desktop={false} reducedMotion={reducedMotion} />
        </div>

        {/* Modo Tablet (768px até 1023px): celular reto e agenda compacta lado a lado */}
        <div
          className="lp-showcase-tablet md:grid-cols-[270px_1fr] md:gap-5 md:items-center max-w-[720px] mx-auto relative"
          style={{
            gridTemplateColumns: "270px minmax(0, 1fr)",
            gap: "20px",
            alignItems: "center",
            maxWidth: "720px",
            margin: "0 auto",
            position: "relative",
          }}
        >
          {/* Coluna esquerda: smartphone reto (270px) */}
          <div style={{ position: "relative", width: "270px" }}>
            <ClientPhone niche={activeNiche} desktop={false} tablet reducedMotion={reducedMotion} />
          </div>

          {/* Coluna direita: Agenda compacta (5 horários) + Lembrete enviado abaixo */}
          <div style={{ display: "flex", flexDirection: "column", gap: "12px", minWidth: 0 }}>
            <MobileAgenda niche={activeNiche} reducedMotion={reducedMotion} />
            <ReminderCard detail={activeNiche.reminderDetail} desktop={false} reducedMotion={reducedMotion} />
          </div>

          {/* Card "Agendamento confirmado!" no espaço bege livre entre a última mensagem da IA e o campo "Mensagem" */}
          <div
            style={{
              position: "absolute",
              left: "14px",
              top: "66%",
              bottom: "auto",
              width: "264px",
              zIndex: 25,
            }}
          >
            <ConfirmedCard
              detail={activeNiche.confirmedDetail}
              desktop={false}
              reducedMotion={reducedMotion}
            />
          </div>

          {/* Seta pontilhada SVG violeta apontando direto para a borda esquerda do 2º card ("Via IA") na Agenda */}
          <svg
            aria-hidden="true"
            viewBox="0 0 720 480"
            fill="none"
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              zIndex: 20,
              pointerEvents: "none",
            }}
          >
            <motion.path
              d="M278 345 C286 345 282 152 294 152"
              stroke="#6D45F5"
              strokeWidth="2.2"
              strokeDasharray="4 4"
              strokeLinecap="round"
              initial={reducedMotion ? { opacity: 1 } : { pathLength: 0, opacity: 0.4 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{
                duration: reducedMotion ? 0 : 0.55,
                delay: reducedMotion ? 0 : 0.42,
                ease: LANDING_EASE,
              }}
            />
            <motion.path
              d="m289 147 9 5-9 5z"
              fill="#6D45F5"
              initial={{ opacity: reducedMotion ? 1 : 0 }}
              animate={{ opacity: 1 }}
              transition={{
                duration: reducedMotion ? 0 : 0.18,
                delay: reducedMotion ? 0 : 0.85,
              }}
            />
          </svg>
        </div>

        {/* Modo Desktop (>= 1024px): celular do cliente à esquerda + Agenda expandida + Agendamento confirmado e Lembrete à direita */}
        <div className="lp-showcase-desktop">
          <div style={desktopStage}>
            <ClientPhone niche={activeNiche} desktop reducedMotion={reducedMotion} />
            <ClientVoiceNote niche={activeNiche} reducedMotion={reducedMotion} />
            <DesktopAgenda niche={activeNiche} reducedMotion={reducedMotion} />
            <ConfirmedCard
              detail={activeNiche.confirmedDetail}
              desktop
              reducedMotion={reducedMotion}
            />
            <ReminderCard
              detail={activeNiche.reminderDetail}
              desktop
              reducedMotion={reducedMotion}
            />

            {/* Seta pontilhada violeta com animação de traço pathLength: cliente -> agendamento em destaque na linha 19:00 */}
            <svg
              aria-hidden="true"
              viewBox="0 0 1080 590"
              fill="none"
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                zIndex: 30,
                pointerEvents: "none",
              }}
            >
              <motion.path
                d="M551 228 C606 228 628 306 676 306"
                stroke="#6D45F5"
                strokeWidth="2.4"
                strokeDasharray="4 5"
                initial={reducedMotion ? { opacity: 1 } : { pathLength: 0, opacity: 0.4 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{
                  duration: reducedMotion ? 0 : 0.6,
                  delay: reducedMotion ? 0 : 0.52,
                  ease: LANDING_EASE,
                }}
              />
              <motion.path
                d="m667 300 11 6-11 6z"
                fill="#6D45F5"
                initial={{ opacity: reducedMotion ? 1 : 0 }}
                animate={{ opacity: 1 }}
                transition={{
                  duration: reducedMotion ? 0 : 0.18,
                  delay: reducedMotion ? 0 : 1.0,
                }}
              />
            </svg>
          </div>
        </div>
      </figure>
    </div>
  );
}

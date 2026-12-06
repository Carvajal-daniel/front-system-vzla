"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Menu, X } from "lucide-react";
import { BRAND_NAME, LANDING_NAV } from "@/src/constants/landing-data";
import { poppins } from "./landing-fonts";
import {
  LANDING_EASE,
  scrollToLandingSection,
  useLandingReducedMotion,
} from "./motion-utils";

const MENU_EASE = [0.22, 1, 0.36, 1] as const;

export function LandingNavbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const reducedMotion = useLandingReducedMotion();

  useEffect(() => {
    if (!mobileOpen) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileOpen(false);
      }
    }

    function onPointerDown(event: PointerEvent) {
      if (
        headerRef.current &&
        !headerRef.current.contains(event.target as Node)
      ) {
        setMobileOpen(false);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [mobileOpen]);

  function handleNavClick(targetId: string) {
    setMobileOpen(false);
    scrollToLandingSection(targetId, reducedMotion);
  }

  const listVariants = {
    hidden: {},
    visible: {
      transition: reducedMotion
        ? { duration: 0 }
        : { staggerChildren: 0.035, delayChildren: 0.04 },
    },
  };

  const itemVariants = {
    hidden: reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: reducedMotion ? 0.14 : 0.2,
        ease: MENU_EASE,
      },
    },
  };

  return (
    <>
      {/* Backdrop sutil atrás da navbar/dropdown que fecha o menu ao tocar fora */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{
              duration: reducedMotion ? 0.14 : 0.18,
              ease: MENU_EASE,
            }}
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 z-40 bg-zinc-950/10 backdrop-blur-[2px] lg:hidden"
          />
        )}
      </AnimatePresence>

      <motion.header
        ref={headerRef}
        initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          duration: reducedMotion ? 0.18 : 0.45,
          ease: MENU_EASE,
        }}
        className="sticky top-0 z-50 border-b backdrop-blur-md"
        style={{
          position: "sticky",
          top: 0,
          zIndex: 50,
          backgroundColor: "rgba(248, 247, 252, 0.92)",
          borderColor: "rgba(18, 18, 21, 0.08)",
        }}
      >
        <style>{`
          .lp-nav-tactile {
            transition:
              transform 160ms cubic-bezier(0.23, 1, 0.32, 1),
              background-color 150ms ease,
              color 150ms ease,
              border-color 150ms ease;
          }
          .lp-nav-tactile:active {
            transform: scale(0.97);
          }
          @media (hover: hover) and (pointer: fine) {
            .lp-nav-tactile:hover {
              transform: translateY(-1px);
            }
            .lp-nav-tactile:active {
              transform: scale(0.97);
            }
          }
          @media (prefers-reduced-motion: reduce) {
            .lp-nav-tactile,
            .lp-nav-tactile:hover,
            .lp-nav-tactile:active {
              transform: none;
            }
          }
        `}</style>

        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <nav
            aria-label="Navegação principal"
            className="flex items-center justify-between gap-3"
            style={{ height: "58px" }}
          >
            {/* Marca NomeGo by iLevenGo */}
            <Link
              href="/"
              className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full px-1 py-1 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
            >
              <span
                className="flex h-7 w-7 items-center justify-center rounded-lg text-xs font-bold text-white"
                style={{
                  background:
                    "linear-gradient(135deg, #7C3AED 0%, #EC4899 55%, #F97316 100%)",
                }}
                aria-hidden="true"
              >
                N
              </span>
              <span
                className={`${poppins.className} text-[17px] font-bold tracking-tight`}
                style={{ color: "#121215" }}
              >
                {BRAND_NAME}
              </span>
              <span
                className="hidden text-xs font-medium min-[420px]:inline"
                style={{ color: "#6D6D7A" }}
              >
                {LANDING_NAV.brandByLabel}
              </span>
            </Link>

            {/* Links centrais compactos no desktop */}
            <ul className="hidden items-center lg:flex" style={{ gap: "20px" }}>
              {LANDING_NAV.items.map((item) => (
                <li key={item.targetId}>
                  <button
                    type="button"
                    onClick={() => handleNavClick(item.targetId)}
                    className="lp-nav-tactile inline-flex cursor-pointer items-center py-1 text-[#52525B] hover:text-[#111827] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
                    style={{
                      fontSize: "13px",
                      fontWeight: 500,
                      letterSpacing: "-0.01em",
                    }}
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>

            {/* Direita desktop: Entrar e Testar grátis com feedback tátil Framer Motion */}
            <div className="hidden items-center gap-2 md:flex">
              <motion.div
                whileHover={reducedMotion ? undefined : { scale: 1.03 }}
                whileTap={reducedMotion ? undefined : { scale: 0.97 }}
                transition={{ duration: 0.16, ease: MENU_EASE }}
              >
                <Link
                  href={LANDING_NAV.loginHref}
                  className="inline-flex cursor-pointer items-center justify-center rounded-full text-zinc-700 transition-colors hover:bg-zinc-100 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
                  style={{
                    fontSize: "14.5px",
                    fontWeight: 600,
                    padding: "8px 16px",
                  }}
                >
                  {LANDING_NAV.loginLabel}
                </Link>
              </motion.div>
              <motion.div
                whileHover={reducedMotion ? undefined : { scale: 1.03 }}
                whileTap={reducedMotion ? undefined : { scale: 0.97 }}
                transition={{ duration: 0.16, ease: MENU_EASE }}
              >
                <Link
                  href={LANDING_NAV.ctaHref}
                  className="inline-flex cursor-pointer items-center justify-center bg-[#121215] text-white transition-colors hover:bg-zinc-800 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
                  style={{
                    backgroundColor: "#121215",
                    color: "#FFFFFF",
                    fontSize: "14px",
                    fontWeight: 600,
                    padding: "10px 22px",
                    borderRadius: "9999px",
                    lineHeight: 1.2,
                  }}
                >
                  {LANDING_NAV.ctaLabel}
                </Link>
              </motion.div>
            </div>

            {/* Mobile: CTA em destaque + botão hambúrguer/fechar com morph suave */}
            <div className="flex shrink-0 items-center gap-2 lg:hidden">
              <motion.div
                className="md:hidden"
                whileHover={reducedMotion ? undefined : { scale: 1.03 }}
                whileTap={reducedMotion ? undefined : { scale: 0.97 }}
                transition={{ duration: 0.16, ease: MENU_EASE }}
              >
                <Link
                  href={LANDING_NAV.ctaHref}
                  className="inline-flex cursor-pointer items-center justify-center bg-[#121215] text-white transition-colors hover:bg-zinc-800 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
                  style={{
                    backgroundColor: "#121215",
                    color: "#FFFFFF",
                    fontSize: "14px",
                    fontWeight: 600,
                    padding: "10px 22px",
                    borderRadius: "9999px",
                    lineHeight: 1.2,
                  }}
                >
                  {LANDING_NAV.ctaLabel}
                </Link>
              </motion.div>
              <motion.button
                type="button"
                aria-expanded={mobileOpen}
                aria-controls="landing-mobile-nav"
                aria-label={
                  mobileOpen
                    ? "Fechar menu de navegação"
                    : "Abrir menu de navegação"
                }
                onClick={() => setMobileOpen((prev) => !prev)}
                whileTap={reducedMotion ? undefined : { scale: 0.94 }}
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-zinc-200/80 bg-white text-[#121215] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
                style={{
                  width: "36px",
                  height: "36px",
                }}
              >
                <AnimatePresence mode="wait" initial={false}>
                  {mobileOpen ? (
                    <motion.span
                      key="close"
                      initial={
                        reducedMotion
                          ? { opacity: 0 }
                          : { opacity: 0, rotate: -90, scale: 0.75 }
                      }
                      animate={{ opacity: 1, rotate: 0, scale: 1 }}
                      exit={
                        reducedMotion
                          ? { opacity: 0 }
                          : { opacity: 0, rotate: 90, scale: 0.75 }
                      }
                      transition={{
                        duration: reducedMotion ? 0.12 : 0.16,
                        ease: MENU_EASE,
                      }}
                      className="flex items-center justify-center"
                    >
                      <X className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                    </motion.span>
                  ) : (
                    <motion.span
                      key="menu"
                      initial={
                        reducedMotion
                          ? { opacity: 0 }
                          : { opacity: 0, rotate: 90, scale: 0.75 }
                      }
                      animate={{ opacity: 1, rotate: 0, scale: 1 }}
                      exit={
                        reducedMotion
                          ? { opacity: 0 }
                          : { opacity: 0, rotate: -90, scale: 0.75 }
                      }
                      transition={{
                        duration: reducedMotion ? 0.12 : 0.16,
                        ease: MENU_EASE,
                      }}
                      className="flex items-center justify-center"
                    >
                      <Menu
                        className="h-4 w-4"
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.button>
            </div>
          </nav>
        </div>

        {/* Dropdown mobile flutuante com entrada/saída assimétrica e stagger nos itens */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              id="landing-mobile-nav"
              initial={
                reducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, y: -10, scale: 0.97 }
              }
              animate={{
                opacity: 1,
                y: 0,
                scale: 1,
                transition: {
                  duration: reducedMotion ? 0.16 : 0.22,
                  ease: MENU_EASE,
                },
              }}
              exit={
                reducedMotion
                  ? { opacity: 0, transition: { duration: 0.14 } }
                  : {
                      opacity: 0,
                      y: -8,
                      scale: 0.98,
                      transition: { duration: 0.16, ease: MENU_EASE },
                    }
              }
              className="origin-top lg:hidden"
              style={{
                position: "absolute",
                top: "100%",
                left: 0,
                right: 0,
                zIndex: 50,
                transformOrigin: "top center",
              }}
            >
              <motion.div
                variants={listVariants}
                initial="hidden"
                animate="visible"
                className="mx-4 mt-2 rounded-2xl border border-zinc-200/80 bg-white/95 px-4 py-4 shadow-xl backdrop-blur-xl"
                style={{
                  backgroundColor: "rgba(255, 255, 255, 0.96)",
                }}
              >
                <div className="flex flex-col items-center gap-1 text-center">
                  {LANDING_NAV.items.map((item) => (
                    <motion.button
                      key={item.targetId}
                      type="button"
                      variants={itemVariants}
                      whileTap={reducedMotion ? undefined : { scale: 0.97 }}
                      onClick={() => handleNavClick(item.targetId)}
                      className="w-full cursor-pointer rounded-xl py-2.5 text-center text-[14.5px] font-medium text-zinc-700 transition-colors hover:bg-zinc-100/70 hover:text-zinc-950 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
                    >
                      {item.label}
                    </motion.button>
                  ))}
                </div>

                <motion.div
                  variants={itemVariants}
                  className="mt-2 flex w-full justify-center border-t border-zinc-100 pt-3"
                >
                  <motion.div
                    whileTap={reducedMotion ? undefined : { scale: 0.97 }}
                  >
                    <Link
                      href={LANDING_NAV.loginHref}
                      onClick={() => setMobileOpen(false)}
                      className="inline-flex cursor-pointer items-center justify-center rounded-full border border-zinc-200/90 bg-white px-6 py-2 text-[14px] font-semibold text-zinc-900 transition-colors hover:bg-zinc-50 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
                    >
                      {LANDING_NAV.loginLabel}
                    </Link>
                  </motion.div>
                </motion.div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.header>
    </>
  );
}

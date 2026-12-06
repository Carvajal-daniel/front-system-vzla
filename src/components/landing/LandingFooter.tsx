"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { BRAND_NAME, FOOTER_CONTENT } from "@/src/constants/landing-data";
import { poppins } from "./landing-fonts";
import {
  scrollToLandingSection,
  useLandingReducedMotion,
} from "./motion-utils";

export function LandingFooter() {
  const reducedMotion = useLandingReducedMotion();

  return (
    <footer
      className="w-full overflow-hidden pt-16 text-white sm:pt-20"
      style={{ backgroundColor: "#121215", color: "#FFFFFF" }}
    >
      <div className="lp-container">
        <div
          className="lp-footer-grid border-b pb-12"
          style={{ borderColor: "rgba(255, 255, 255, 0.12)" }}
        >
          {/* Esquerda: Headline + botão pílula gradiente vibrante */}
          <div>
            <h2
              className={`${poppins.className} lp-h2-light max-w-md text-balance font-medium`}
            >
              Gestão inteligente{" "}
              <span style={{ color: "#C4B5FD" }}>começa no WhatsApp.</span>
            </h2>

            <div className="mt-7">
              <Link
                href={FOOTER_CONTENT.ctaHref}
                className="lp-btn-gradient focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
              >
                {FOOTER_CONTENT.ctaLabel}
                <ArrowRight
                  className="h-4 w-4"
                  strokeWidth={2}
                  aria-hidden="true"
                />
              </Link>
            </div>
          </div>

          {/* Direita: Colunas organizadas */}
          <div className="lp-footer-cols">
            {FOOTER_CONTENT.columns.map((column) => (
              <div key={column.title}>
                <h3
                  className={`${poppins.className} text-xs font-medium uppercase tracking-wider`}
                  style={{ color: "#A1A1AA" }}
                >
                  {column.title}
                </h3>
                <ul className="mt-4 space-y-2.5">
                  {column.links.map((link) => (
                    <li key={link.label}>
                      {link.targetId ? (
                        <button
                          type="button"
                          onClick={() =>
                            scrollToLandingSection(
                              link.targetId!,
                              reducedMotion,
                            )
                          }
                          className="inline-flex min-h-8 cursor-pointer items-center text-[14px] text-zinc-300 transition-colors duration-150 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
                        >
                          {link.label}
                        </button>
                      ) : (
                        <Link
                          href={link.href}
                          className="inline-flex min-h-8 cursor-pointer items-center text-[14px] text-zinc-300 transition-colors duration-150 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
                        >
                          {link.label}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div
          className="flex flex-col items-center justify-between gap-2 py-6 text-center text-xs sm:flex-row sm:text-left"
          style={{ color: "#A1A1AA" }}
        >
          <p>{`© 2026 ${BRAND_NAME}. Todos os direitos reservados.`}</p>
          <p>WhatsApp 24h · Gestão por Áudio · API Oficial da Meta</p>
        </div>
      </div>

      {/* Marca gigante NomeGo na base */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none overflow-hidden px-2 pt-2 text-center"
      >
        <p
          className={`${poppins.className} lp-footer-wordmark whitespace-nowrap`}
        >
          {BRAND_NAME}
        </p>
      </div>
    </footer>
  );
}

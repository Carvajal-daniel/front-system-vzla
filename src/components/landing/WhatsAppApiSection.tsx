import { AlertTriangle, Check, QrCode, ShieldCheck } from "lucide-react";
import { WHATSAPP_API_CONTENT } from "@/src/constants/landing-data";
import { poppins } from "./landing-fonts";

export function WhatsAppApiSection() {
  return (
    <section
      id={WHATSAPP_API_CONTENT.sectionId}
      aria-labelledby="whatsapp-api-heading"
      className="lp-section w-full border-y py-20 sm:py-24"
      style={{
        backgroundColor: "#FDF6EE",
        borderColor: "#F4E5D4",
      }}
    >
      <div className="lp-container">
        <div className="mx-auto max-w-2xl text-center">
          <h2
            id="whatsapp-api-heading"
            className={`${poppins.className} lp-h2 text-balance font-medium`}
          >
            Como funciona a conexão{" "}
            <span style={{ color: "#15803D" }}>com o WhatsApp.</span>
          </h2>
          <p
            className="mt-4 text-pretty text-[16px] leading-relaxed"
            style={{ color: "#4A4A57" }}
          >
            {WHATSAPP_API_CONTENT.subtitle}
          </p>
        </div>

        <div className="lp-grid-2 mt-12">
          {WHATSAPP_API_CONTENT.options.map((option) => {
            const isOfficial = Boolean(option.isRecommended);
            return (
              <article
                key={option.id}
                className="lp-card flex flex-col p-6 sm:p-8"
                style={
                  isOfficial
                    ? {
                        borderColor: "#7C3AED",
                        borderWidth: "2px",
                        backgroundColor: "#FFFFFF",
                        boxShadow: "0 18px 44px rgba(124, 58, 237, 0.12)",
                      }
                    : {
                        borderColor: "#FDBA74",
                        borderWidth: "2px",
                        backgroundColor: "#FFFFFF",
                        boxShadow: "0 14px 36px rgba(249, 115, 22, 0.08)",
                      }
                }
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold"
                    style={
                      isOfficial
                        ? {
                            background:
                              "linear-gradient(90deg, #10B981 0%, #7C3AED 100%)",
                            color: "#FFFFFF",
                          }
                        : {
                            backgroundColor: "#FFF7ED",
                            color: "#C2410C",
                            border: "1px solid #FDBA74",
                          }
                    }
                  >
                    {isOfficial ? (
                      <ShieldCheck
                        className="h-3.5 w-3.5"
                        strokeWidth={1.85}
                        aria-hidden="true"
                      />
                    ) : (
                      <QrCode
                        className="h-3.5 w-3.5"
                        strokeWidth={1.85}
                        aria-hidden="true"
                      />
                    )}
                    {option.badge}
                  </span>

                  <span
                    className="text-xs font-semibold"
                    style={{ color: isOfficial ? "#15803D" : "#C2410C" }}
                  >
                    {option.planAvailability}
                  </span>
                </div>

                <h3 className={`${poppins.className} lp-h3 mt-5`}>
                  {option.title}
                </h3>

                <p
                  className="mt-2.5 text-[15px] leading-relaxed"
                  style={{ color: "#4A4A57" }}
                >
                  {option.summary}
                </p>

                <p
                  className="mt-3 text-sm font-semibold"
                  style={{ color: "#121215" }}
                >
                  {option.recommendedFor}
                </p>

                <ul
                  className="mt-5 flex-1 space-y-3 border-t pt-5"
                  style={{
                    borderColor: isOfficial ? "#EDE9FE" : "#FFEDD5",
                  }}
                >
                  {option.points.map((point) => (
                    <li
                      key={point.label}
                      className="flex items-start gap-2.5 text-[14px] leading-snug"
                      style={{ color: "#4A4A57" }}
                    >
                      {point.warning ? (
                        <AlertTriangle
                          className="mt-0.5 h-4 w-4 shrink-0"
                          strokeWidth={1.9}
                          style={{ color: "#F59E0B" }}
                          aria-hidden="true"
                        />
                      ) : (
                        <Check
                          className="mt-0.5 h-4 w-4 shrink-0"
                          strokeWidth={2.2}
                          style={{
                            color: isOfficial ? "#10B981" : "#F97316",
                          }}
                          aria-hidden="true"
                        />
                      )}
                      <span>{point.label}</span>
                    </li>
                  ))}
                </ul>

                <div
                  className="mt-6 rounded-2xl border p-4 text-xs leading-relaxed font-medium"
                  style={
                    isOfficial
                      ? {
                          backgroundColor: "#ECFDF5",
                          borderColor: "#A7F3D0",
                          color: "#065F46",
                        }
                      : {
                          backgroundColor: "#FFFBEB",
                          borderColor: "#FDE68A",
                          color: "#92400E",
                        }
                  }
                >
                  {option.transparencyNote}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

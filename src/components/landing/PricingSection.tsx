import Link from "next/link";
import { Check, ShieldCheck } from "lucide-react";
import { PRICING_CONTENT } from "@/src/constants/landing-data";
import { poppins } from "./landing-fonts";

export function PricingSection() {
  return (
    <section
      id={PRICING_CONTENT.sectionId}
      aria-labelledby="pricing-heading"
      className="lp-section w-full py-20 sm:py-24"
      style={{ backgroundColor: "#FFFFFF" }}
    >
      <div className="lp-container">
        <div className="mx-auto max-w-2xl text-center">
          <h2
            id="pricing-heading"
            className={`${poppins.className} lp-h2 text-balance font-medium`}
          >
            Simples de contratar.{" "}
            <span style={{ color: "#7C3AED" }}>Fácil de começar.</span>
          </h2>
          <p
            className="mt-4 text-pretty text-[16px] leading-relaxed"
            style={{ color: "#4A4A57" }}
          >
            {PRICING_CONTENT.subtitle}
          </p>
        </div>

        <div className="lp-grid-3 mt-12">
          {PRICING_CONTENT.plans.map((plan) => {
            const isPro = plan.id === "pro";
            const isScale = plan.id === "scale";

            const ctaClass = isPro
              ? "lp-btn-plan-pro"
              : isScale
                ? "lp-btn-plan-scale"
                : "lp-btn-plan-essencial";

            const accentColor = isPro
              ? "#7C3AED"
              : isScale
                ? "#F97316"
                : "#121215";

            return (
              <article
                key={plan.id}
                className="lp-card relative flex flex-col rounded-3xl p-6 sm:p-8"
                style={
                  isPro
                    ? {
                        backgroundColor: "#FFFFFF",
                        borderColor: "#7C3AED",
                        borderWidth: "2px",
                        boxShadow: "0 24px 56px rgba(124, 58, 237, 0.14)",
                      }
                    : {
                        backgroundColor: "#FFFFFF",
                        borderColor: "#E6E3F0",
                        borderWidth: "1px",
                      }
                }
              >
                <div className="flex items-center justify-between gap-2">
                  <h3
                    className={`${poppins.className} lp-h3`}
                    style={{ color: "#121215" }}
                  >
                    {plan.name}
                  </h3>

                  {plan.badge && (
                    <span
                      className="rounded-full px-3 py-1 text-xs font-semibold text-white"
                      style={{ backgroundColor: "#7C3AED" }}
                    >
                      {plan.badge}
                    </span>
                  )}
                </div>

                <p
                  className="mt-2.5 text-[15px] leading-relaxed"
                  style={{ color: "#4A4A57" }}
                >
                  {plan.description}
                </p>

                <div
                  className="mt-6 border-b pb-6"
                  style={{ borderColor: "#E6E3F0" }}
                >
                  <div className="flex items-baseline gap-1">
                    <span
                      className={`${poppins.className} text-3xl font-bold tabular-nums sm:text-4xl`}
                      style={{ color: "#121215" }}
                    >
                      {plan.price}
                    </span>
                    <span className="text-sm" style={{ color: "#6D6D7A" }}>
                      {plan.period}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <span
                      className="rounded-full px-3 py-1 text-xs font-medium"
                      style={{
                        backgroundColor: "#F4F4F5",
                        color: "#121215",
                      }}
                    >
                      {plan.professionalsLimit}
                    </span>

                    <span
                      className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold"
                      style={
                        isPro
                          ? { backgroundColor: "#F3F0FF", color: "#7C3AED" }
                          : isScale
                            ? { backgroundColor: "#FFF4ED", color: "#EA580C" }
                            : { backgroundColor: "#FFFBEB", color: "#B45309" }
                      }
                    >
                      <ShieldCheck
                        className="h-3.5 w-3.5"
                        strokeWidth={1.85}
                        aria-hidden="true"
                      />
                      {plan.apiBadge}
                    </span>
                  </div>
                </div>

                <ul className="mt-6 flex-1 space-y-3">
                  {plan.features.map((feature) => (
                    <li
                      key={feature}
                      className="flex items-start gap-2.5 text-[14px] leading-snug"
                      style={{ color: "#4A4A57" }}
                    >
                      <Check
                        className="mt-0.5 h-4 w-4 shrink-0"
                        strokeWidth={2.2}
                        style={{ color: accentColor }}
                        aria-hidden="true"
                      />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-8">
                  <Link
                    href={plan.ctaHref}
                    className={`${ctaClass} w-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600`}
                  >
                    {plan.ctaLabel}
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

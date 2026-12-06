import { FACTS_ITEMS } from "@/src/constants/landing-data";
import { poppins } from "./landing-fonts";

export function HeroMetricsStrip() {
  return (
    <section
      aria-label="Métricas principais"
      className="w-full py-12 text-white sm:py-14"
      style={{ backgroundColor: "#121215" }}
    >
      <div className="lp-container">
        <div className="mx-auto grid max-w-5xl grid-cols-1 divide-y divide-white/10 md:grid-cols-3 md:divide-x md:divide-y-0">
          {FACTS_ITEMS.map((fact) => (
            <div
              key={fact.id}
              className="flex flex-col items-center justify-center px-6 py-5 text-center first:pt-0 last:pb-0 md:py-2"
            >
              <p
                className={`${poppins.className} text-3xl font-medium tracking-tight text-white tabular-nums sm:text-4xl`}
              >
                {fact.value}
              </p>
              <p
                className="mx-auto mt-2 max-w-[26ch] text-[13.5px] leading-snug"
                style={{ color: "#C8C8D2" }}
              >
                {fact.label}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

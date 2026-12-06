import { TESTIMONIALS_CONTENT } from "@/src/constants/landing-data";
import { poppins } from "./landing-fonts";

export function TestimonialsSection() {
  return (
    <section
      aria-label="Depoimento"
      className="w-full border-b py-16 sm:py-20"
      style={{ backgroundColor: "#FFFFFF", borderColor: "#ECEAF3" }}
    >
      <div className="lp-container">
        <div className="mx-auto max-w-3xl text-center">
          <blockquote
            className={`${poppins.className} text-xl leading-relaxed font-medium sm:text-2xl`}
            style={{ color: "#121215" }}
          >
            “{TESTIMONIALS_CONTENT.quote}”
          </blockquote>

          <div className="mt-6 flex items-center justify-center gap-3">
            <span
              aria-hidden="true"
              className="flex h-9 w-9 items-center justify-center rounded-full text-xs font-semibold text-white"
              style={{ backgroundColor: "#7C3AED" }}
            >
              MT
            </span>
            <div className="text-left">
              <p className="text-sm font-medium" style={{ color: "#121215" }}>
                {TESTIMONIALS_CONTENT.authorName}
              </p>
              <p className="text-xs" style={{ color: "#6D6D7A" }}>
                {TESTIMONIALS_CONTENT.authorRole}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

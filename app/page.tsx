import type { Metadata } from "next";
import { LANDING_METADATA } from "@/src/constants/landing-data";
import {
  instrumentSerif,
  poppins,
} from "@/src/components/landing/landing-fonts";
import "@/src/components/landing/landing.css";
import { LandingMotionProvider } from "@/src/components/landing/LandingMotionProvider";
import { LandingNavbar } from "@/src/components/landing/LandingNavbar";
import { HeroSection } from "@/src/components/landing/HeroSection";
import { HeroMetricsStrip } from "@/src/components/landing/HeroMetricsStrip";
import { SegmentsBar } from "@/src/components/landing/SegmentsBar";
import { OwnerVoiceFeature } from "@/src/components/landing/OwnerVoiceFeature";
import { FeaturesGrid } from "@/src/components/landing/FeaturesGrid";
import { HowItWorks } from "@/src/components/landing/HowItWorks";
import { SystemShowcase } from "@/src/components/landing/SystemShowcase";
import { WhatsAppApiSection } from "@/src/components/landing/WhatsAppApiSection";
import { TestimonialsSection } from "@/src/components/landing/TestimonialsSection";
import { PricingSection } from "@/src/components/landing/PricingSection";
import { FaqSection } from "@/src/components/landing/FaqSection";
import { LandingFooter } from "@/src/components/landing/LandingFooter";

export const metadata: Metadata = {
  title: LANDING_METADATA.title,
  description: LANDING_METADATA.description,
};

export default function HomePage() {
  return (
    <div
      className={`${poppins.className} ${poppins.variable} ${instrumentSerif.variable} lp-root min-h-dvh flex flex-col antialiased`}
    >
      <LandingMotionProvider>
        <LandingNavbar />
        <main className="flex-1">
          <HeroSection />
          <HeroMetricsStrip />
          <SegmentsBar />
          <OwnerVoiceFeature />
          <FeaturesGrid />
          <HowItWorks />
          <SystemShowcase />
          <WhatsAppApiSection />
          <TestimonialsSection />
          <PricingSection />
          <FaqSection />
        </main>
        <LandingFooter />
      </LandingMotionProvider>
    </div>
  );
}

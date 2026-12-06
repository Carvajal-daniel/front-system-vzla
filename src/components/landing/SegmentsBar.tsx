import {
  Eye,
  Flower2,
  HeartPulse,
  Palette,
  Scissors,
  Sparkles,
} from "lucide-react";
import { SEGMENTS_ITEMS } from "@/src/constants/landing-data";
import type { SegmentIconKey } from "@/src/constants/landing-data";

const SEGMENT_ICON_COLORS: Record<SegmentIconKey, string> = {
  sparkles: "#7C3AED",
  scissors: "#F97316",
  "heart-pulse": "#EC4899",
  palette: "#10B981",
  eye: "#F59E0B",
  flower: "#8B5CF6",
};

function SegmentIcon({ iconKey }: { iconKey: SegmentIconKey }) {
  const iconClass = "h-4 w-4 shrink-0";
  const style = { color: SEGMENT_ICON_COLORS[iconKey] };
  switch (iconKey) {
    case "sparkles":
      return (
        <Sparkles
          className={iconClass}
          style={style}
          strokeWidth={1.85}
          aria-hidden="true"
        />
      );
    case "scissors":
      return (
        <Scissors
          className={iconClass}
          style={style}
          strokeWidth={1.85}
          aria-hidden="true"
        />
      );
    case "heart-pulse":
      return (
        <HeartPulse
          className={iconClass}
          style={style}
          strokeWidth={1.85}
          aria-hidden="true"
        />
      );
    case "palette":
      return (
        <Palette
          className={iconClass}
          style={style}
          strokeWidth={1.85}
          aria-hidden="true"
        />
      );
    case "eye":
      return (
        <Eye
          className={iconClass}
          style={style}
          strokeWidth={1.85}
          aria-hidden="true"
        />
      );
    case "flower":
      return (
        <Flower2
          className={iconClass}
          style={style}
          strokeWidth={1.85}
          aria-hidden="true"
        />
      );
  }
}

function SegmentItemChip({
  label,
  iconKey,
}: {
  label: string;
  iconKey: SegmentIconKey;
}) {
  return (
    <div
      className="inline-flex shrink-0 items-center gap-2.5 text-[15px] font-medium"
      style={{ color: "#4A4A57" }}
    >
      <SegmentIcon iconKey={iconKey} />
      <span className="whitespace-nowrap">{label}</span>
      <span
        aria-hidden="true"
        className="ml-4 h-1.5 w-1.5 rounded-full"
        style={{ backgroundColor: "#DDD6FE" }}
      />
    </div>
  );
}

export function SegmentsBar() {
  return (
    <section
      aria-label="Segmentos atendidos"
      className="border-b py-6"
      style={{
        backgroundColor: "#FFFFFF",
        borderColor: "#EFECE8",
      }}
    >
      <div className="lp-marquee-viewport">
        <div className="lp-marquee-track">
          {SEGMENTS_ITEMS.map((item) => (
            <SegmentItemChip
              key={item.id}
              label={item.label}
              iconKey={item.iconKey}
            />
          ))}
          <div className="flex gap-[28px]" aria-hidden="true">
            {SEGMENTS_ITEMS.map((item) => (
              <SegmentItemChip
                key={`dup-${item.id}`}
                label={item.label}
                iconKey={item.iconKey}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

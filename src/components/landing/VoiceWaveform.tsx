"use client";

import { motion, useReducedMotion } from "framer-motion";

const BAR_HEIGHTS = [34, 70, 52, 92, 64, 86, 46, 96, 58, 80, 42, 84, 56, 68];

interface VoiceWaveformProps {
  color?: string;
}

/**
 * Ondas de áudio animadas com alturas determinísticas para evitar mismatch de hidratação.
 */
export function VoiceWaveform({ color = "#15803D" }: VoiceWaveformProps) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div
      aria-hidden="true"
      className="flex items-center gap-[3px]"
      style={{ height: "26px" }}
    >
      {BAR_HEIGHTS.map((height, idx) => (
        <motion.span
          key={idx}
          style={{
            width: "3px",
            height: `${height}%`,
            borderRadius: "9999px",
            backgroundColor: color,
            display: "block",
          }}
          animate={
            shouldReduceMotion
              ? undefined
              : { scaleY: [0.42, 1, 0.55, 0.9, 0.42] }
          }
          transition={
            shouldReduceMotion
              ? undefined
              : {
                  duration: 1.35,
                  repeat: Infinity,
                  delay: idx * 0.06,
                  ease: "easeInOut",
                }
          }
        />
      ))}
    </div>
  );
}

"use client";

import type { ReactNode } from "react";
import { MotionConfig } from "framer-motion";

interface LandingMotionProviderProps {
  children: ReactNode;
}

/**
 * Garante respeito global a prefers-reduced-motion em toda a árvore da Landing Page.
 */
export function LandingMotionProvider({
  children,
}: LandingMotionProviderProps) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

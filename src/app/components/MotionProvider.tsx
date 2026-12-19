"use client";

import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";

export function MotionProvider({ children }: { readonly children: ReactNode }) {
  return (
    <MotionConfig
      reducedMotion="user"
      transition={{ type: "spring", stiffness: 360, damping: 30, mass: 0.85 }}
    >
      {children}
    </MotionConfig>
  );
}

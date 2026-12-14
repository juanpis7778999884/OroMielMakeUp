"use client"

import { MotionConfig } from "framer-motion"
import type { ReactNode } from "react"

/** Hace que todas las animaciones de framer-motion respeten "reducir movimiento". */
export function MotionSettings({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>
}

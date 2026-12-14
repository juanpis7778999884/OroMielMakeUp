"use client"

import { motion } from "framer-motion"
import { cn } from "@/lib/utils"
import { ease } from "@/lib/animation"

/** Línea dorada fina que se dibuja al entrar en pantalla. */
export function GoldLine({ className, delay = 0 }: { className?: string; delay?: number }) {
  return (
    <motion.span
      aria-hidden="true"
      initial={{ scaleX: 0 }}
      whileInView={{ scaleX: 1 }}
      viewport={{ once: true }}
      transition={{ duration: 1.3, delay, ease }}
      className={cn("block h-px origin-left bg-gradient-to-r from-gold via-honey to-transparent", className)}
    />
  )
}

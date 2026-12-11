"use client"

import { AnimatePresence, motion } from "framer-motion"
import { Check, X } from "lucide-react"
import { useCart } from "@/components/cart/cart-provider"

export function CartFeedback() {
  const { notice, dismissNotice } = useCart()
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[95] flex justify-center px-4 sm:bottom-28">
      <AnimatePresence>
        {notice && (
          <motion.div
            key={notice}
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.22 }}
            role="status"
            aria-live="polite"
            className="pointer-events-auto flex max-w-[min(92vw,26rem)] items-center gap-3 border border-border/70 bg-background/95 px-4 py-3 shadow-luxe backdrop-blur-xl"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-gold/15 text-gold"><Check className="size-4" /></span>
            <span className="min-w-0 flex-1 text-sm text-foreground">{notice}</span>
            <button type="button" onClick={dismissNotice} aria-label="Cerrar aviso" className="p-1 text-muted-foreground hover:text-foreground"><X className="size-4" /></button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

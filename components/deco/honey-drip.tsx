import { cn } from "@/lib/utils"

/** Borde que gotea desde la sección anterior. El color se pasa con `text-*`. */
export function HoneyDrip({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("honey-drip", className)} />
}

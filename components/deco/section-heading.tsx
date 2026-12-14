import type { ReactNode } from "react"
import { GoldLine } from "@/components/deco/gold-line"
import { Reveal } from "@/components/reveal"
import { cn } from "@/lib/utils"

/** Título editorial de sección: serif grande, trazo dorado y, a la derecha, una acción. */
export function SectionHeading({
  title,
  note,
  action,
  className,
}: {
  title: ReactNode
  note?: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cn("mb-10 sm:mb-14", className)}>
      <Reveal className="flex flex-col items-start gap-4 sm:flex-row sm:items-end sm:justify-between sm:gap-8">
        <div className="min-w-0">
          <h2 className="text-balance font-serif text-[2.6rem] font-light leading-[0.98] tracking-[-0.02em] sm:text-6xl lg:text-7xl">
            {title}
          </h2>
          {note && <p className="mt-3 max-w-md text-[0.95rem] font-light leading-relaxed opacity-75">{note}</p>}
        </div>
        {action}
      </Reveal>
      <GoldLine className="mt-6 w-full" />
    </div>
  )
}

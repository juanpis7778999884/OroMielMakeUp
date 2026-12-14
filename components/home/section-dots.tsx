"use client"

import { useEffect, useState } from "react"
import { cn } from "@/lib/utils"

/** Puntos laterales de navegación, solo en escritorio con mouse. */
export function SectionDots({ sections }: { sections: { id: string; label: string }[] }) {
  const [active, setActive] = useState(sections[0]?.id)

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) setActive(entry.target.id)
      },
      // la sección activa es la que cruza el centro de la pantalla
      { rootMargin: "-50% 0px -50% 0px" },
    )
    for (const { id } of sections) {
      const node = document.getElementById(id)
      if (node) observer.observe(node)
    }
    return () => observer.disconnect()
  }, [sections])

  return (
    <nav aria-label="Secciones de la página" className="fixed right-1 top-1/2 z-40 hidden -translate-y-1/2 flex-col [@media(min-width:1024px)_and_(pointer:fine)]:flex">
      {sections.map(({ id, label }) => (
        <a key={id} href={`#${id}`} aria-current={active === id ? "true" : undefined} className="group relative flex h-7 w-9 items-center justify-center">
          <span className={cn("size-2 rotate-45 border border-gold bg-background/60 transition-transform duration-300", active === id && "scale-150 bg-gold")} />
          <span className="pointer-events-none absolute right-9 whitespace-nowrap rounded-full bg-espresso px-3 py-1 text-xs text-espresso-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
            {label}
          </span>
        </a>
      ))}
    </nav>
  )
}

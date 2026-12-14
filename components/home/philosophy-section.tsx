"use client"

import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { Reveal } from "@/components/reveal"
import { GoldLine } from "@/components/deco/gold-line"

const points = [
  { k: "Curaduría", v: "Cada producto elegido a mano por su calidad." },
  { k: "Cercanía", v: "Atención humana y asesoría real, no un catálogo frío." },
]

export function PhilosophySection() {
  return (
    <section id="filosofia" className="relative isolate overflow-hidden bg-background">
      <div aria-hidden="true" className="honeycomb fade-radial pointer-events-none absolute left-1/2 top-0 -z-10 h-full w-full max-w-5xl -translate-x-1/2" />
      <div className="mx-auto max-w-5xl px-5 py-20 text-center sm:px-8 sm:py-32">
        <Reveal>
          <h2 className="text-balance font-serif text-[2.9rem] font-light leading-[1.02] tracking-[-0.025em] sm:text-7xl lg:text-[5.5rem]">
            Belleza pensada para <em className="text-gold">ti</em>, no para el molde.
          </h2>
        </Reveal>
        <Reveal delay={0.15}>
          <p className="mx-auto mt-8 max-w-xl text-pretty text-base font-light leading-[1.9] text-muted-foreground">
            En Oromiel creemos que realzar tu belleza empieza por cuidarte. Seleccionamos cada producto con
            cariño y te acompañamos en cada paso, desde el primer mensaje hasta que tu pedido llega a tus manos.
          </p>
        </Reveal>

        <dl className="mx-auto mt-14 grid max-w-3xl gap-10 text-left sm:grid-cols-2">
          {points.map((point, i) => (
            <div key={point.k}>
              <GoldLine delay={i * 0.2} />
              <dt className="mt-5 font-serif text-3xl italic">{point.k}</dt>
              <dd className="mt-2 text-sm font-light leading-relaxed text-muted-foreground">{point.v}</dd>
            </div>
          ))}
        </dl>

        <Link href="/nosotros" className="group mt-12 inline-flex min-h-11 items-center gap-2 text-[0.85rem] font-medium text-gold-ink">
          <span className="link-underline">Conoce nuestra historia</span>
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" strokeWidth={1.5} />
        </Link>
      </div>
    </section>
  )
}

"use client"

import { Droplet, Sparkles, Heart, Truck } from "lucide-react"
import { Reveal } from "@/components/reveal"
import { GoldLine } from "@/components/deco/gold-line"

const values = [
  { icon: Sparkles, title: "Calidad premium", desc: "Productos seleccionados para resaltar tu belleza natural." },
  { icon: Droplet, title: "Cuidado de la piel", desc: "Skincare para mantener tu piel sana y radiante." },
  { icon: Heart, title: "Asesoría personalizada", desc: "Te guiamos para encontrar lo que necesitas." },
  { icon: Truck, title: "Entregas locales", desc: "Coordina tu pedido fácilmente por WhatsApp." },
]

const HEXAGON = "polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%)"

export function ValuesStrip() {
  return (
    <section id="esencia" aria-label="Por qué elegirnos" className="bg-background">
      <div className="mx-auto max-w-[1600px] px-5 py-16 sm:px-8 sm:py-24 lg:px-14">
        <GoldLine />
        <ul className="grid grid-cols-2 gap-x-5 gap-y-10 pt-10 lg:grid-cols-4 lg:gap-10">
          {values.map((value, i) => (
            <li key={value.title} className="group min-w-0">
              <Reveal delay={i * 0.09}>
                <span className="flex h-14 w-12 items-center justify-center bg-gold/15 text-gold-ink transition-all duration-500 group-hover:-translate-y-1 group-hover:bg-gold group-hover:text-white group-hover:shadow-luxe" style={{ clipPath: HEXAGON }}>
                  <value.icon className="size-5" strokeWidth={1.4} />
                </span>
                <h3 className="mt-4 font-serif text-2xl font-normal leading-tight transition-colors duration-300 group-hover:text-gold-ink">{value.title}</h3>
                <p className="mt-2 max-w-[18rem] text-sm font-light leading-relaxed text-muted-foreground">{value.desc}</p>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

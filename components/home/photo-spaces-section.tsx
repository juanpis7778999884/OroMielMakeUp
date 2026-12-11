"use client"

import { motion } from "framer-motion"
import { Camera } from "lucide-react"

const spaces = [
  { title: "Nuestro espacio", note: "Próximamente, fotos de nuestro negocio." },
  { title: "Detalles que inspiran", note: "Un vistazo a la experiencia Oromiel." },
  { title: "Belleza de cerca", note: "Aquí irán nuestras fotografías." },
]

export function PhotoSpacesSection() {
  return (
    <section className="mx-auto max-w-[1600px] px-5 py-16 sm:px-8 sm:py-24 lg:px-14">
      <div className="mb-10 flex items-end justify-between gap-5 border-b border-border/50 pb-7">
        <div><span className="eyebrow">Oromiel en imágenes</span><h2 className="mt-3 font-serif text-3xl font-light sm:text-5xl">Un espacio para <span className="italic text-gold">conocernos</span></h2></div>
        <span className="hidden text-xs tracking-widest text-muted-foreground sm:block">GALERÍA</span>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {spaces.map((space, index) => (
          <motion.div key={space.title} initial={{ opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: index * 0.08 }} className="group relative flex aspect-[4/5] flex-col items-center justify-center overflow-hidden border border-dashed border-border bg-secondary/30 p-6 text-center sm:aspect-[3/4]">
            <div className="absolute inset-3 border border-border/50 transition-colors group-hover:border-gold/50" />
            <span className="mb-4 flex size-12 items-center justify-center rounded-full border border-border text-muted-foreground"><Camera className="size-5" /></span>
            <h3 className="font-serif text-2xl font-light">{space.title}</h3>
            <p className="mt-2 max-w-[15rem] text-xs leading-relaxed text-muted-foreground">{space.note}</p>
            <span className="mt-6 text-[0.58rem] tracking-[0.24em] text-gold">FOTO POR AGREGAR · 0{index + 1}</span>
          </motion.div>
        ))}
      </div>
    </section>
  )
}

"use client"

import Image from "next/image"
import { Reveal } from "@/components/reveal"
import { HoneyDrip } from "@/components/deco/honey-drip"
import { cn } from "@/lib/utils"

type HomeImage = { id: string; title: string; image_url: string }

const frames = [
  { box: "col-span-2 md:col-span-1 md:row-span-2", ratio: "aspect-[4/5]", shape: "arch", sizes: "(max-width: 768px) 90vw, 33vw" },
  { box: "md:mt-24", ratio: "aspect-[3/4]", shape: "rounded-[4px]", sizes: "(max-width: 768px) 45vw, 33vw" },
  { box: "mt-10 md:mt-0", ratio: "aspect-[3/4]", shape: "arch", sizes: "(max-width: 768px) 45vw, 33vw" },
]

/** Fotos del negocio que se suben en el admin (Inicio). */
export function PhotoSpacesSection({ images }: { images: HomeImage[] }) {
  return (
    <section id="fotos" className="relative bg-porcelain">
      <HoneyDrip className="text-background" />
      <div className="mx-auto max-w-[1300px] px-5 pb-20 pt-20 sm:px-8 sm:pb-28 sm:pt-28 lg:px-14">
        <Reveal className="mb-10 text-center sm:mb-14">
          <p className="font-script text-4xl text-gold-ink sm:text-5xl">nuestro rincón</p>
          <h2 className="mt-2 text-balance font-serif text-[2.6rem] font-light leading-[0.98] tracking-[-0.02em] sm:text-6xl">
            Un espacio para <em className="text-gold">conocernos</em>
          </h2>
        </Reveal>

        <div className="grid grid-cols-2 items-start gap-3 sm:gap-5 md:grid-cols-3 lg:gap-8">
          {frames.map((frame, index) => {
            const photo = images[index]
            const caption = photo?.title && photo.title !== "Imagen de inicio" ? photo.title : null
            return (
              <Reveal key={index} delay={index * 0.12} y={32} className={frame.box}>
                <figure>
                  <div className={cn("relative overflow-hidden", frame.ratio, frame.shape, photo ? "bg-muted shadow-luxe" : "honeycomb border border-dashed border-gold/60 bg-background")}>
                    {photo ? (
                      <Image src={photo.image_url} alt={caption ?? "Fotografía de Oromiel Makeup"} fill sizes={frame.sizes} className="object-cover" />
                    ) : (
                      <div className="flex size-full items-center justify-center p-4 text-center">
                        <p className="max-w-[11rem] font-serif text-lg italic text-muted-foreground">Pronto, una foto de nuestro negocio.</p>
                      </div>
                    )}
                  </div>
                  {caption && <figcaption className="mt-3 text-center font-serif text-lg italic">{caption}</figcaption>}
                </figure>
              </Reveal>
            )
          })}
        </div>
      </div>
    </section>
  )
}

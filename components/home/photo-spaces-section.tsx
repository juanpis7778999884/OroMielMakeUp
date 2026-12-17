"use client"

import Image from "next/image"
import { Reveal } from "@/components/reveal"
import { HoneyDrip } from "@/components/deco/honey-drip"
import { cornerShape } from "@/lib/home-images"
import { cn } from "@/lib/utils"

type HomeImage = { id: string; title: string; image_url: string }

/** Cada foto del admin crea su propio marco (arco, recto, arco...). Sin fotos, la sección no se muestra. */
export function PhotoSpacesSection({ images }: { images: HomeImage[] }) {
  if (!images.length) return null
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

        <div className="flex flex-wrap items-start justify-center gap-3 sm:gap-5 lg:gap-8">
          {images.map((photo, index) => {
            const shape = cornerShape(index)
            const caption = photo.title && photo.title !== "Imagen de inicio" ? photo.title : null
            return (
              <Reveal
                key={photo.id}
                delay={(index % 3) * 0.12}
                y={32}
                className={cn(
                  "w-[calc(50%-0.375rem)] sm:w-[calc(50%-0.625rem)] md:w-[calc(33.333%-1.4rem)] lg:w-[calc(33.333%-1.4rem)]",
                  index % 3 === 0 && "max-sm:w-[78%]",
                  index % 3 === 1 && "md:mt-16",
                  index % 3 === 2 && "mt-10 md:mt-0",
                )}
              >
                <figure>
                  <div className={cn("relative overflow-hidden bg-muted shadow-luxe", shape === "arch" ? "arch aspect-[4/5]" : "aspect-[3/4] rounded-[4px]")}>
                    <Image src={photo.image_url} alt={caption ?? "Fotografía de Oromiel Makeup"} fill sizes="(max-width: 768px) 78vw, 33vw" className="object-cover" />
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

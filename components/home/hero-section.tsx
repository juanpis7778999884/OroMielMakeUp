import Link from "next/link"
import Image from "next/image"
import { ArrowRight } from "lucide-react"
import { GoldGlow } from "@/components/deco/gold-glow"
import type { Product } from "@/lib/types"
import { pickSideFallback, productPhotos } from "@/lib/home-images"

type HomeImage = { id: string; title: string; image_url: string }

export function HeroSection({
  title,
  subtitle,
  products = [],
  homepageImages = [],
}: {
  title?: string | null
  subtitle?: string | null
  products?: Product[]
  homepageImages?: HomeImage[]
}) {
  // Las fotos del admin mandan: la 1.ª es la portada y la 2.ª la tarjeta pequeña.
  // Si faltan, se usan fotos del catálogo.
  const [first, second] = homepageImages.filter((item) => item.image_url)
  const photos = productPhotos(products)
  const main = first
    ? { src: first.image_url, alt: first.title || "Fotografía de Oromiel Makeup", href: null as string | null, cover: true }
    : photos[0]
      ? { src: photos[0].url, alt: photos[0].title, href: `/producto/${products.find((p) => p.id === photos[0].id)?.slug}`, cover: false }
      : null
  const sideFallback = pickSideFallback(photos, main?.src)
  const side = second
    ? { src: second.image_url, alt: second.title || "Fotografía de Oromiel Makeup", href: null as string | null, cover: true }
    : sideFallback
      ? { src: sideFallback.url, alt: sideFallback.title, href: `/producto/${products.find((p) => p.id === sideFallback.id)?.slug}`, cover: false }
      : null
  const words = (title?.trim() || "Belleza que te hace brillar").split(/\s+/)

  const mainPicture = main && (
    <Image
      src={main.src}
      alt={main.alt}
      fill
      priority
      sizes="(max-width: 1024px) 86vw, 40vw"
      className={main.cover ? "hero-image-drift object-cover" : "hero-image-drift object-contain p-3 pt-10"}
    />
  )

  return (
    <section id="inicio" className="relative isolate overflow-hidden bg-background">
      <div aria-hidden="true" className="honeycomb fade-radial pointer-events-none absolute -right-1/4 -top-1/4 -z-10 h-[90%] w-[90%]" />
      <GoldGlow />

      <div className="relative z-10 mx-auto grid max-w-[1600px] grid-cols-1 items-center gap-12 px-5 pb-20 pt-10 sm:px-8 sm:pt-16 lg:grid-cols-[1.15fr_0.85fr] lg:gap-16 lg:px-14 lg:pb-28 lg:pt-20">
        <div className="min-w-0">
          <p className="arch-in font-script text-[2.1rem] leading-tight text-gold-ink sm:text-5xl">
            desde El Carmen de Chucurí
          </p>
          <h1 className="mt-3 break-words font-serif text-[clamp(3.4rem,15.5vw,6.5rem)] font-light leading-[0.93] tracking-[-0.03em] text-foreground lg:text-[clamp(4.5rem,7.6vw,8.5rem)]">
            {words.map((word, index) => (
              <span key={`${word}-${index}`}>
                <span className="word-mask">
                  <span
                    style={{ animationDelay: `${0.1 + index * 0.09}s` }}
                    className={index === words.length - 1 ? "italic text-gold" : undefined}
                  >
                    {word}
                  </span>
                </span>{" "}
              </span>
            ))}
          </h1>
          <span aria-hidden="true" className="draw-line mt-7 block h-px w-full max-w-xl bg-gradient-to-r from-gold via-honey to-transparent" style={{ animationDelay: "0.5s" }} />
          <p className="arch-in mt-6 max-w-md text-pretty text-base font-light leading-[1.85] text-muted-foreground" style={{ animationDelay: "0.45s" }}>
            {subtitle || "Tu nuevo lugar favorito para realzar tu belleza y cuidar tu piel."}
          </p>
          <div className="arch-in mt-8 flex flex-col gap-3 sm:flex-row" style={{ animationDelay: "0.6s" }}>
            <Link href="/catalogo" className="button-luxe group inline-flex min-h-13 items-center justify-center gap-3 rounded-full bg-espresso px-8 text-[0.85rem] font-medium text-espresso-foreground transition-all duration-500 hover:bg-gold hover:text-espresso">
              Ver el catálogo
              <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" strokeWidth={1.5} />
            </Link>
            <Link href="/promociones" className="button-outline-luxe inline-flex min-h-13 items-center justify-center rounded-full border border-gold/60 px-8 text-[0.85rem] font-medium text-foreground transition-all duration-500 hover:bg-gold/10">
              Ver promociones
            </Link>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[30rem] pb-10 lg:max-w-none">
          <div aria-hidden="true" className="arch pointer-events-none absolute inset-x-[7%] bottom-16 top-[-14px] border border-gold/50" />
          <div className="arch-in relative ml-auto aspect-[4/5] w-[88%]" style={{ animationDelay: "0.25s" }}>
            <div className="hero-image-frame arch relative size-full overflow-hidden bg-porcelain shadow-luxe-lg">
              {!main ? (
                <div className="honeycomb flex size-full flex-col items-center justify-center gap-3 px-8 text-center">
                  <span className="font-script text-4xl text-gold-ink">muy pronto</span>
                  <span className="max-w-[14rem] text-sm font-light text-muted-foreground">Aquí irá una foto de nuestro negocio.</span>
                </div>
              ) : main.href ? (
                <Link href={main.href} className="absolute inset-0">{mainPicture}</Link>
              ) : (
                mainPicture
              )}
            </div>
          </div>
          {side && (() => {
            const className = "arch-in absolute bottom-0 left-0 block w-[38%] rounded-t-full border-[6px] border-background bg-porcelain shadow-luxe"
            const inner = (
              <>
                <span className="relative block aspect-[3/4] overflow-hidden rounded-t-full">
                  <Image src={side.src} alt={side.alt} fill sizes="(max-width: 1024px) 34vw, 16vw" className={side.cover ? "object-cover" : "object-contain p-3 pt-8"} />
                </span>
                <span className="block truncate px-3 pb-2 text-center font-serif text-base italic">{side.alt}</span>
              </>
            )
            return side.href ? (
              <Link href={side.href} className={className} style={{ animationDelay: "0.55s" }}>{inner}</Link>
            ) : (
              <div className={className} style={{ animationDelay: "0.55s" }}>{inner}</div>
            )
          })()}
        </div>
      </div>
    </section>
  )
}

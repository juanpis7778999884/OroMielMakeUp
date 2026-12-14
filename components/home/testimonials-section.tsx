"use client"

import { Star } from "lucide-react"
import { Reveal } from "@/components/reveal"
import { SectionHeading } from "@/components/deco/section-heading"
import type { Testimonial } from "@/lib/types"

function Stars({ rating }: { rating: number }) {
  const total = Math.max(0, Math.min(5, Math.round(rating)))
  return (
    <div role="img" aria-label={`${total} de 5 estrellas`} className="flex gap-1 text-gold">
      {Array.from({ length: total }, (_, i) => <Star key={i} className="size-4 fill-current" />)}
    </div>
  )
}

function Author({ testimonial }: { testimonial: Testimonial }) {
  return (
    <figcaption className="mt-5 text-sm">
      <span className="font-medium">{testimonial.author}</span>
      {testimonial.role && <span className="text-muted-foreground">, {testimonial.role}</span>}
    </figcaption>
  )
}

export function TestimonialsSection({ testimonials }: { testimonials: Testimonial[] }) {
  if (!testimonials.length) return null
  const [lead, ...rest] = testimonials

  return (
    <section id="opiniones" className="bg-background">
      <div className="mx-auto max-w-[1600px] px-5 pb-24 pt-16 sm:px-8 sm:py-28 lg:px-14">
        <SectionHeading title={<>Lo que dicen nuestras <em className="text-gold">clientas</em></>} />

        <Reveal>
          <figure className="relative max-w-4xl">
            <span aria-hidden="true" className="pointer-events-none absolute -left-1 -top-8 font-serif text-[9rem] leading-none text-gold/20">“</span>
            <div className="relative">
              <Stars rating={lead.rating} />
              <blockquote className="mt-5 text-pretty font-serif text-3xl font-light italic leading-[1.3] sm:text-5xl">
                {lead.content}
              </blockquote>
              <Author testimonial={lead} />
            </div>
          </figure>
        </Reveal>

        {rest.length > 0 && (
          <ul className="no-scrollbar -mx-5 mt-14 flex snap-x snap-mandatory scroll-px-5 gap-4 overflow-x-auto px-5 sm:-mx-8 sm:scroll-px-8 sm:px-8 lg:mx-0 lg:grid lg:grid-cols-3 lg:gap-10 lg:overflow-visible lg:px-0">
            {rest.slice(0, 3).map((testimonial, i) => (
              <li key={testimonial.id} className="w-[82%] max-w-sm shrink-0 snap-start border-t border-gold/40 pt-6 lg:w-auto lg:max-w-none">
                <Reveal delay={i * 0.1}>
                  <figure>
                    <Stars rating={testimonial.rating} />
                    <blockquote className="mt-4 line-clamp-6 font-serif text-xl italic leading-snug">{testimonial.content}</blockquote>
                    <Author testimonial={testimonial} />
                  </figure>
                </Reveal>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}

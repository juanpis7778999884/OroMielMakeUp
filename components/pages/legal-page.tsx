import Link from "next/link"
import type { ReactNode } from "react"
import { Reveal } from "@/components/reveal"

export type LegalSection = {
  title: string
  body: ReactNode
}

export function LegalPage({
  eyebrow,
  title,
  updated,
  intro,
  sections,
}: {
  eyebrow: string
  title: string
  updated: string
  intro: string
  sections: LegalSection[]
}) {
  return (
    <section className="mx-auto max-w-3xl px-5 py-16 sm:px-8 sm:py-24">
      <Reveal>
        <div className="mb-12 border-b border-border/40 pb-10">
          <span className="text-[0.66rem] font-light tracking-[0.3em] uppercase text-gold">
            {eyebrow}
          </span>
          <h1 className="mt-3 font-serif text-3xl font-light tracking-[-0.01em] text-foreground sm:text-5xl">
            {title}
          </h1>
          <p className="mt-4 text-[0.72rem] font-light tracking-[0.12em] uppercase text-muted-foreground">
            Última actualización: {updated}
          </p>
          <p className="mt-6 text-[0.9rem] font-light leading-[1.85] text-muted-foreground">
            {intro}
          </p>
        </div>
      </Reveal>

      <div className="space-y-10">
        {sections.map((section, i) => (
          <Reveal key={section.title} delay={0.03}>
            <section>
              <h2 className="font-serif text-xl font-light text-foreground sm:text-2xl">
                {i + 1}. {section.title}
              </h2>
              <div className="mt-3 space-y-3 text-[0.88rem] font-light leading-[1.85] text-muted-foreground [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1.5">
                {section.body}
              </div>
            </section>
          </Reveal>
        ))}
      </div>

      <div className="mt-16 border-t border-border/40 pt-8 text-[0.78rem] font-light text-muted-foreground">
        <Link
          href="/"
          className="border-b border-foreground/30 pb-0.5 uppercase tracking-[0.12em] text-foreground transition-colors duration-300 hover:border-foreground/60"
        >
          Volver al inicio
        </Link>
      </div>
    </section>
  )
}

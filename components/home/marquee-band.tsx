const words = ["Oro Miel", "Belleza", "Cuidado de la piel", "El Carmen de Chucurí"]

/** Banda de texto en contorno que se desplaza. */
export function MarqueeBand() {
  return (
    <div className="relative overflow-hidden border-y border-gold/30 bg-porcelain py-5 sm:py-7">
      <p className="sr-only">{words.join(" · ")}</p>
      <div aria-hidden="true" className="marquee-track">
        {[0, 1].map((copy) => (
          <div key={copy} className="flex shrink-0 items-center">
            {[...words, ...words].map((word, i) => (
              <span key={i} className="flex items-center">
                <span className="text-outline-gold whitespace-nowrap px-5 font-serif text-5xl italic leading-none sm:px-8 sm:text-7xl">{word}</span>
                <svg viewBox="0 0 20 22" className="size-4 shrink-0 fill-gold"><path d="M10 0 20 5.5v11L10 22 0 16.500v-11Z" /></svg>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

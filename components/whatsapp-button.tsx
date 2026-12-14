"use client"

import { FaWhatsapp } from "react-icons/fa"

type Props = {
  url: string
  productId: string
  productName: string
}

export function WhatsAppButton({ url, productId, productName }: Props) {
  function handleClick() {
    const blob = new Blob(
      [JSON.stringify({ productId, type: "whatsapp" })],
      { type: "application/json" },
    )
    navigator.sendBeacon?.("/api/track", blob)
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={handleClick}
      aria-label={`Consultar ${productName} por WhatsApp`}
      className="flex size-11 shrink-0 items-center justify-center rounded-full border border-border text-foreground transition-colors hover:border-gold hover:text-gold-ink"
    >
      <FaWhatsapp className="size-[1.1rem]" aria-hidden="true" />
    </a>
  )
}

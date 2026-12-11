import { formatPrice } from "./format"

const WHATSAPP_NUMBER = "573223719868"
const INSTAGRAM_URL = "https://www.instagram.com/oromiel_make.up/"

function clean(_phone: string | null | undefined): string {
  return WHATSAPP_NUMBER
}

/** Builds the official Oromiel WhatsApp link with an optional prefilled message. */
export function whatsappUrl(phone: string | null | undefined, message?: string): string {
  const number = clean(phone)
  const text = message ?? "Hola Oromiel Makeup, quiero más información sobre sus productos."
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`
}

export function buildProductWhatsAppUrl(
  phone: string | null | undefined,
  productName: string,
  price?: number | null,
): string {
  const priceLine = typeof price === "number" ? `\nPrecio: ${formatPrice(price)}` : ""
  const message = `Hola Oromiel Makeup, me interesa este producto:\n\n*${productName}*${priceLine}\n\n¿Está disponible?`
  return whatsappUrl(phone, message)
}

export function buildWhatsAppUrl(phone: string | null | undefined, message?: string): string {
  return whatsappUrl(phone, message)
}

/** Returns the official Instagram profile regardless of how the setting was stored. */
export function instagramUrl(_handle: string | null | undefined): string {
  return INSTAGRAM_URL
}

/** Kept for compatibility with older imports; Facebook is no longer displayed. */
export function facebookUrl(_handle: string | null | undefined): string {
  return ""
}

import { formatPrice } from "./format"

const DEFAULT_MESSAGE = "Hola Oromiel Makeup! Quiero mas informacion sobre sus productos."

function clean(phone: string | null | undefined): string {
  return (phone ?? "").replace(/[^0-9]/g, "")
}

/** Build a wa.me link from a phone and an optional message. */
export function whatsappUrl(phone: string | null | undefined, message?: string): string {
  const number = clean(phone)
  const base = number ? `https://wa.me/3154967711${number}` : "https://wa.me/3154967711"
  const text = message ?? DEFAULT_MESSAGE
  return `${base}?text=${encodeURIComponent(text)}`
}

/** Build a product-specific WhatsApp inquiry link. */
export function buildProductWhatsAppUrl(
  phone: string | null | undefined,
  productName: string,
  price?: number | null,
): string {
  const priceLine = typeof price === "number" ? `\nPrecio: ${formatPrice(price)}` : ""
  const message = `Hola Oromiel Makeup! Me interesa este producto:\n\n*${productName}*${priceLine}\n\nEsta disponible?`
  return whatsappUrl(phone, message)
}

/** Build a general inquiry WhatsApp link. */
export function buildWhatsAppUrl(phone: string | null | undefined, message?: string): string {
  return whatsappUrl(phone, message)
}

/** Instagram profile url from a handle or full url. */
export function instagramUrl(handle: string | null | undefined): string {
  if (!handle) return "https://www.instagram.com/oromiel_make.up?utm_source=ig_web_button_share_sheet&avpt=ZDNlZDc0MzIxNw=="
  if (handle.startsWith("http")) return handle
  return `https://www.instagram.com/oromiel_make.up?utm_source=ig_web_button_share_sheet&avpt=ZDNlZDc0MzIxNw==/${handle.replace(/^@/, "")}`
}

/** Facebook page url from a handle or full url. */
export function facebookUrl(handle: string | null | undefined): string {
  if (!handle) return "https://facebook.com"
  if (handle.startsWith("http")) return handle
  return `https://facebook.com/${handle.replace(/^@/, "")}`
}

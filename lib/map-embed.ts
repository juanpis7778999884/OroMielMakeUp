/**
 * Devuelve una URL segura de Google Maps para incrustar en un <iframe>,
 * o null si el valor no es válido.
 *
 * Acepta:
 *  - la URL directa  https://www.google.com/maps/embed?pb=...
 *  - el código <iframe ... src="https://www.google.com/maps/embed?pb=..."> que
 *    entrega Google Maps ("Compartir" > "Insertar un mapa")
 *
 * Nunca se renderiza HTML arbitrario: solo se extrae la URL y se valida.
 */
export function getSafeMapSrc(value: string | null | undefined): string | null {
  if (!value) return null
  const raw = value.trim()
  if (!raw) return null

  let candidate = raw
  if (raw.startsWith("<")) {
    const match = raw.match(/<iframe[^>]*\ssrc\s*=\s*["']([^"']+)["']/i)
    if (!match) return null
    candidate = match[1].trim()
  }

  try {
    const url = new URL(candidate)
    const isGoogle = url.hostname === "www.google.com" || url.hostname === "maps.google.com"
    if (url.protocol === "https:" && isGoogle && url.pathname.startsWith("/maps/embed")) {
      return url.toString()
    }
  } catch {
    // URL inválida
  }
  return null
}

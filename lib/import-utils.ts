import { slugify } from "@/lib/format"

const GENERIC_FILE_PREFIX = /^(img|dsc|dscn|image|imagen|photo|foto|whatsapp|pxl|screenshot|captura|mvimg|snap|picsart)\b/i

/**
 * Nombre legible a partir del nombre del archivo ("labial-rojo_mate.jpg" -> "Labial rojo mate").
 * Devuelve "" si el nombre del archivo no dice nada (IMG_2345.jpg, 20240101.png...).
 */
export function nameFromFilename(fileName: string): string {
  const base = fileName.replace(/\.[a-z0-9]+$/i, "")
  const cleaned = base.replace(/[_\-.]+/g, " ").replace(/\s+/g, " ").trim()
  if (!cleaned) return ""
  if (GENERIC_FILE_PREFIX.test(cleaned)) return ""
  const letters = cleaned.replace(/[^a-záéíóúüñ]/gi, "")
  if (letters.length < 3) return ""
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1)
}

/** ¿Dos nombres de categoría son "la misma" (labial / Labiales / base / Bases)? */
export function sameCategory(a: string, b: string): boolean {
  const x = slugify(a)
  const y = slugify(b)
  if (!x || !y) return false
  return x === y || x + "s" === y || x + "es" === y || y + "s" === x || y + "es" === x
}

/** Extrae solo dígitos de un precio escrito a mano ("25.000" -> 25000). NaN si no hay. */
export function parsePrice(raw: string): number {
  const digits = raw.replace(/[^\d]/g, "")
  return digits ? parseInt(digits, 10) : NaN
}

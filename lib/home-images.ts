import type { Product } from "@/lib/types"

export type HomePhotoOption = { id: string; title: string; url: string }

/** Fotos de catálogo que se pueden agregar al inicio como fotos propias. */
export function productPhotos(products: Product[]): HomePhotoOption[] {
  return products
    .filter((product) => product.product_images?.[0]?.url)
    .map((product) => ({ id: product.id, title: product.name, url: product.product_images![0].url }))
}

/** Marco de cada foto de "Nuestro rincón": arco, recto, arco y vuelve a empezar. */
export const CORNER_SHAPES = ["arch", "rect", "arch"] as const
export function cornerShape(position: number) {
  return CORNER_SHAPES[position % CORNER_SHAPES.length]
}

/** Nombre del lugar que ocupa cada foto activa, según su posición. */
export function homeSlotLabel(position: number) {
  if (position === 0) return "Portada principal"
  if (position === 1) return "Portada pequeña"
  const n = position - 1
  return `Nuestro rincón · ${n} (${cornerShape(n - 1) === "arch" ? "marco en arco" : "marco recto"})`
}

import type { Product } from "@/lib/types"

/** Cuántas fotos del inicio se usan en total: 2 de portada + 3 de "Nuestro rincón". */
export const HOME_IMAGE_LIMIT = 5

export type HomePhotoOption = { id: string; title: string; url: string }

/** Fotos de catálogo que el inicio usa mientras no haya una foto propia en ese espacio. */
export function productPhotos(products: Product[]): HomePhotoOption[] {
  return products
    .filter((product) => product.product_images?.[0]?.url)
    .map((product) => ({ id: product.id, title: product.name, url: product.product_images![0].url }))
}

/** Foto de catálogo para la tarjeta pequeña de la portada (nunca repite la foto principal). */
export function pickSideFallback<T extends { url: string }>(photos: T[], mainUrl?: string | null): T | undefined {
  return photos.find((photo) => photo.url !== mainUrl)
}

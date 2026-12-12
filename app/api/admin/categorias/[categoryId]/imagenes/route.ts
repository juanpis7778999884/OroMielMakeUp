import { NextResponse } from "next/server"
import { deflateRawSync } from "node:zlib"
import { createClient } from "@/lib/supabase/server"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const maxDuration = 60

const BUCKET = "product-images"
const MAX_FILES = 1000
const MAX_FILE_BYTES = 20 * 1024 * 1024
const MAX_TOTAL_BYTES = 150 * 1024 * 1024

type ImageRow = { id: string; url: string; sort_order: number | null }
type ProductRow = { id: string; name: string; product_images: ImageRow[] | null }

function safeName(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 100) || "producto"
}

function csvCell(value: string | number | null | undefined) {
  const text = String(value ?? "")
  return `"${text.replace(/"/g, '""')}"`
}

function imageExtension(url: string, contentType: string) {
  const pathname = new URL(url).pathname
  const match = pathname.match(/\.([a-z0-9]{2,5})$/i)
  const fromUrl = match?.[1]?.toLowerCase()
  if (fromUrl && ["jpg", "jpeg", "png", "webp", "gif", "avif"].includes(fromUrl)) return fromUrl
  const mime = contentType.toLowerCase()
  if (mime.includes("png")) return "png"
  if (mime.includes("webp")) return "webp"
  if (mime.includes("gif")) return "gif"
  if (mime.includes("avif")) return "avif"
  return "jpg"
}

const crcTable = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1)
    table[n] = c >>> 0
  }
  return table
})()

function crc32(data: Buffer) {
  let crc = 0xffffffff
  for (const byte of data) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

function dosDateTime(date: Date) {
  const year = Math.max(1980, date.getFullYear())
  return {
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2),
    date: ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
  }
}

function createZip(files: { name: string; data: Buffer }[]) {
  const localParts: Buffer[] = []
  const centralParts: Buffer[] = []
  let offset = 0
  const stamp = dosDateTime(new Date())

  for (const file of files) {
    const name = Buffer.from(file.name, "utf8")
    const compressed = deflateRawSync(file.data)
    const checksum = crc32(file.data)

    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(20, 4)
    local.writeUInt16LE(0x0800, 6)
    local.writeUInt16LE(8, 8)
    local.writeUInt16LE(stamp.time, 10)
    local.writeUInt16LE(stamp.date, 12)
    local.writeUInt32LE(checksum, 14)
    local.writeUInt32LE(compressed.length, 18)
    local.writeUInt32LE(file.data.length, 22)
    local.writeUInt16LE(name.length, 26)
    local.writeUInt16LE(0, 28)
    localParts.push(local, name, compressed)

    const central = Buffer.alloc(46)
    central.writeUInt32LE(0x02014b50, 0)
    central.writeUInt16LE(20, 4)
    central.writeUInt16LE(20, 6)
    central.writeUInt16LE(0x0800, 8)
    central.writeUInt16LE(8, 10)
    central.writeUInt16LE(stamp.time, 12)
    central.writeUInt16LE(stamp.date, 14)
    central.writeUInt32LE(checksum, 16)
    central.writeUInt32LE(compressed.length, 20)
    central.writeUInt32LE(file.data.length, 24)
    central.writeUInt16LE(name.length, 28)
    central.writeUInt16LE(0, 30)
    central.writeUInt16LE(0, 32)
    central.writeUInt16LE(0, 34)
    central.writeUInt16LE(0, 36)
    central.writeUInt32LE(0, 38)
    central.writeUInt32LE(offset, 42)
    centralParts.push(central, name)

    offset += local.length + name.length + compressed.length
  }

  const centralDirectory = Buffer.concat(centralParts)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(0, 4)
  end.writeUInt16LE(0, 6)
  end.writeUInt16LE(files.length, 8)
  end.writeUInt16LE(files.length, 10)
  end.writeUInt32LE(centralDirectory.length, 12)
  end.writeUInt32LE(offset, 16)
  end.writeUInt16LE(0, 20)

  return Buffer.concat([...localParts, centralDirectory, end])
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ categoryId: string }> },
) {
  const { categoryId } = await params
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(categoryId)) {
    return NextResponse.json({ error: "La categoría indicada no es válida." }, { status: 400 })
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "No autorizado." }, { status: 401 })

  const { data: canManageCatalog, error: permissionError } = await supabase.rpc(
    "admin_has_permission",
    { p_permission: "manage_catalog" },
  )
  if (permissionError || !canManageCatalog) {
    return NextResponse.json({ error: "No tienes permiso para descargar imágenes del catálogo." }, { status: 403 })
  }

  const [{ data: category, error: categoryError }, { data: products, error: productsError }] = await Promise.all([
    supabase.from("categories").select("id,name").eq("id", categoryId).maybeSingle(),
    supabase.from("products")
      .select("id,name,product_images(id,url,sort_order)")
      .eq("category_id", categoryId)
      .order("created_at", { ascending: true }),
  ])

  if (categoryError || !category) {
    return NextResponse.json({ error: "No se encontró la categoría solicitada." }, { status: 404 })
  }
  if (productsError) {
    return NextResponse.json({ error: "No fue posible consultar los productos de la categoría." }, { status: 500 })
  }

  const rows = (products ?? []) as ProductRow[]
  const entries = rows.flatMap((product) =>
    (product.product_images ?? [])
      .filter((image) => typeof image.url === "string" && image.url.length > 0)
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
      .map((image, index) => ({ productName: product.name, productId: product.id, productImageId: image.id, sortOrder: image.sort_order, index: index + 1, url: image.url })),
  )

  if (entries.length === 0) {
    return NextResponse.json({ error: "Esta categoría todavía no tiene fotografías de productos." }, { status: 404 })
  }
  if (entries.length > MAX_FILES) {
    return NextResponse.json({ error: `La categoría supera el límite de ${MAX_FILES} imágenes por descarga. Divide la descarga en varias categorías.` }, { status: 413 })
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!supabaseUrl) return NextResponse.json({ error: "La configuración de Supabase no está disponible." }, { status: 500 })
  const allowedHost = new URL(supabaseUrl).host

  const zipFiles: { name: string; data: Buffer }[] = []
  const failures: string[] = []
  let totalBytes = 0

  const downloaded: ({ name: string; data: Buffer } | null)[] = new Array(entries.length).fill(null)
  let nextIndex = 0

  async function downloadWorker() {
    while (true) {
      const currentIndex = nextIndex++
      if (currentIndex >= entries.length) return
      const entry = entries[currentIndex]
      try {
        const imageUrl = new URL(entry.url)
        if (imageUrl.protocol !== "https:" || imageUrl.host !== allowedHost ||
            !imageUrl.pathname.includes(`/storage/v1/object/public/${BUCKET}/`)) {
          throw new Error("URL de imagen fuera del almacenamiento esperado")
        }

        const response = await fetch(imageUrl, { signal: AbortSignal.timeout(20000), cache: "no-store" })
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        const declaredLength = Number(response.headers.get("content-length") ?? 0)
        if (declaredLength > MAX_FILE_BYTES) throw new Error("La imagen supera 20 MB")

        const data = Buffer.from(await response.arrayBuffer())
        if (data.length === 0 || data.length > MAX_FILE_BYTES) throw new Error("Tamaño de imagen no válido")
        if (totalBytes + data.length > MAX_TOTAL_BYTES) {
          failures.push(`${entry.productName} (límite total de 150 MB alcanzado)`)
          continue
        }
        totalBytes += data.length

        const ext = imageExtension(entry.url, response.headers.get("content-type") ?? "")
        const fileName = `${String(currentIndex + 1).padStart(3, "0")}.${ext}`
        downloaded[currentIndex] = { name: fileName, data }
      } catch (error) {
        failures.push(`${entry.productName}: ${error instanceof Error ? error.message : "error desconocido"}`)
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(6, entries.length) }, () => downloadWorker()))
  const successfulEntries = entries.flatMap((entry, index) => {
    const file = downloaded[index]
    return file ? [{ entry, file, number: index + 1 }] : []
  })
  zipFiles.push(...successfulEntries.map(({ file }) => file))

  if (zipFiles.length === 0) {
    return NextResponse.json({ error: "No se pudo descargar ninguna imagen de esta categoría.", details: failures.slice(0, 20) }, { status: 502 })
  }

  const csvRows = [
    ["numero", "archivo", "producto_id", "producto", "product_image_id", "sort_order", "url_original"].map(csvCell).join(","),
    ...successfulEntries.map(({ entry, file, number }) => [String(number).padStart(3, "0"), file.name, entry.productId, entry.productName, entry.productImageId, entry.sortOrder ?? "", entry.url].map(csvCell).join(",")),
  ]
  zipFiles.push({ name: "MAPA_IMAGENES.csv", data: Buffer.from(csvRows.join("\r\n"), "utf8") })

  const report = [`Categoría: ${category.name}`, `Productos consultados: ${rows.length}`, `Imágenes encontradas: ${entries.length}`, `Imágenes descargadas: ${successfulEntries.length}`, `Imágenes con error: ${failures.length}`, "", "Los archivos están numerados según el orden de productos y sort_order.", "MAPA_IMAGENES.csv relaciona cada número con su producto y registro original.", "", ...(failures.length ? ["Imágenes que no se pudieron incluir:", ...failures] : ["Todas las imágenes se descargaron correctamente."]), "", "Las fotografías originales de Supabase no fueron modificadas."].join("\n")
  zipFiles.push({ name: "LEEME_Reporte.txt", data: Buffer.from(report, "utf8") })

  const archive = createZip(zipFiles)
  const filename = `OroMiel_${safeName(category.name)}_imagenes.zip`
  return new NextResponse(new Uint8Array(archive), {
    status: 200,
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Content-Length": String(archive.length),
      "Cache-Control": "private, no-store, max-age=0",
    },
  })
}

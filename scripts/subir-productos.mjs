#!/usr/bin/env node
// ============================================================
// Oromiel Makeup — Carga masiva de productos con IA
// ------------------------------------------------------------
// Toma todas las fotos de una carpeta y, por cada una:
//   1. La optimiza (WebP, máx. 1200 px) para que pese poco.
//   2. Le pide a Gemini nombre, marca, descripción y categoría.
//   3. Crea el producto en Supabase con precio 0 y stock 0
//      (OCULTO al público: la tienda solo muestra stock > 0).
//   4. Sube la foto al bucket "product-images".
//
// Luego entras a /admin/productos/precios, pones precio y
// cantidad, y el producto queda publicado.
//
// Uso (desde la raíz del proyecto):
//   node --env-file=.env.local scripts/subir-productos.mjs "C:\ruta\a\fotos" --prueba
//   node --env-file=.env.local scripts/subir-productos.mjs "C:\ruta\a\fotos" --limite 3
//   node --env-file=.env.local scripts/subir-productos.mjs "C:\ruta\a\fotos"
//
//   --prueba     No sube nada: solo muestra lo que la IA propone.
//   --limite N   Procesa solo N fotos nuevas.
//
// Se puede detener (Ctrl+C) y volver a correr: las fotos ya subidas
// quedan anotadas en "_subidas.json" dentro de la carpeta y se saltan.
//
// Variables necesarias en .env.local (NUNCA las subas a GitHub):
//   NEXT_PUBLIC_SUPABASE_URL=...
//   SUPABASE_SERVICE_ROLE_KEY=...   (Supabase > Project Settings > API > service_role)
//   GEMINI_API_KEY=...              (https://aistudio.google.com/apikey)
//   GEMINI_MODEL=gemini-flash-lite-latest   (opcional)
//   ESPERA_MS=4500                         (opcional, pausa entre fotos)
// ============================================================

import fs from "node:fs/promises"
import path from "node:path"
import sharp from "sharp"
import { GoogleGenAI, Type } from "@google/genai"
import { createClient } from "@supabase/supabase-js"

// ── Configuración ───────────────────────────────────────────

const BUCKET = "product-images"
const EXTENSIONES = new Set([".jpg", ".jpeg", ".png", ".webp", ".heic", ".heif", ".avif"])
const MODELO = process.env.GEMINI_MODEL || "gemini-flash-lite-latest"
const ESPERA_MS = Number(process.env.ESPERA_MS || 4500)
const MAX_REINTENTOS = 5

const args = process.argv.slice(2)
const carpeta = args.find((a) => !a.startsWith("--"))
const modoPrueba = args.includes("--prueba")
const iLimite = args.indexOf("--limite")
const limite = iLimite >= 0 ? Number(args[iLimite + 1]) : Infinity

function salir(msg) {
  console.error(`\n✖ ${msg}\n`)
  process.exit(1)
}

if (args.includes("--modelos")) {
  if (!process.env.GEMINI_API_KEY) salir("Falta GEMINI_API_KEY en .env.local")
  const g = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
  console.log("\nModelos disponibles con tu llave (que aceptan imágenes/texto):\n")
  const pager = await g.models.list()
  for await (const m of pager) {
    if (m.supportedActions?.includes("generateContent") && /flash|pro/i.test(m.name)) {
      console.log(`  ${m.name.replace("models/", "")}`)
    }
  }
  console.log("\nPara usar uno, agrega en .env.local:  GEMINI_MODEL=nombre-del-modelo\n")
  process.exit(0)
}

if (!carpeta) salir('Falta la carpeta. Ej: node --env-file=.env.local scripts/subir-productos.mjs "./fotos" --prueba')

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY
const GEMINI_KEY = process.env.GEMINI_API_KEY

if (!GEMINI_KEY) salir("Falta GEMINI_API_KEY en .env.local")
if (!SUPABASE_URL) salir("Falta NEXT_PUBLIC_SUPABASE_URL en .env.local")
if (!SERVICE_KEY && !modoPrueba) salir("Falta SUPABASE_SERVICE_ROLE_KEY en .env.local")

const supabase = createClient(SUPABASE_URL, SERVICE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
  auth: { persistSession: false },
})
const ai = new GoogleGenAI({ apiKey: GEMINI_KEY })

// ── Utilidades ──────────────────────────────────────────────

const dormir = (ms) => new Promise((r) => setTimeout(r, ms))

// Igual que slugify() de lib/format.ts
function slugify(text) {
  return text
    .toString()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
}

async function slugUnico(nombre) {
  const base = slugify(nombre) || "producto"
  let candidato = base
  for (let n = 1; n < 200; n++) {
    const { count, error } = await supabase
      .from("products")
      .select("id", { count: "exact", head: true })
      .eq("slug", candidato)
    if (error) throw new Error(`Revisando slug: ${error.message}`)
    if (!count) return candidato
    candidato = `${base}-${n + 1}`
  }
  return `${base}-${Date.now()}`
}

async function leerRegistro(archivo) {
  try {
    return JSON.parse(await fs.readFile(archivo, "utf8"))
  } catch {
    return {}
  }
}

// ── IA ──────────────────────────────────────────────────────

function construirPrompt(categorias) {
  const lista = categorias.map((c) => `- ${c.slug} (${c.name})`).join("\n")
  return `Eres el encargado del catálogo de "Oromiel Makeup", una tienda de maquillaje y cuidado de la piel en Colombia.
Mira la foto de UN producto y devuelve sus datos en español.

Reglas:
- "nombre": nombre comercial corto y claro, como aparecería en una tienda (máx. 60 caracteres).
  Incluye el tipo de producto y, si se lee en el empaque, la marca y el tono/color. Ej: "Labial Mate Ruby Rose Tono 12".
- "marca": SOLO si se lee claramente en el empaque. Si no estás seguro, devuelve "".
- "tono": tono, color o número SOLO si se lee en el empaque. Si no, "".
- "descripcion": 2 o 3 frases atractivas (máx. 350 caracteres) sobre qué es y cómo se usa.
  NO inventes beneficios que no se vean en el empaque (nada de "hipoalergénico", "a prueba de agua",
  "24 horas", "vegano", etc. a menos que esté escrito en la foto).
- "categoria": el slug de la lista que mejor encaje, o "ninguna" si ninguna encaja:
${lista || "- (no hay categorías creadas)"}
- "confianza": "alta" si el producto se identifica bien, "baja" si la foto es borrosa, hay varios productos o no estás seguro.`
}

function esquema(categorias) {
  return {
    type: Type.OBJECT,
    properties: {
      nombre: { type: Type.STRING },
      marca: { type: Type.STRING },
      tono: { type: Type.STRING },
      descripcion: { type: Type.STRING },
      categoria: { type: Type.STRING, enum: [...categorias.map((c) => c.slug), "ninguna"] },
      confianza: { type: Type.STRING, enum: ["alta", "baja"] },
    },
    required: ["nombre", "marca", "tono", "descripcion", "categoria", "confianza"],
    propertyOrdering: ["nombre", "marca", "tono", "descripcion", "categoria", "confianza"],
  }
}

async function analizarConIA(jpegBuffer, prompt, schema) {
  for (let intento = 1; intento <= MAX_REINTENTOS; intento++) {
    try {
      const res = await ai.models.generateContent({
        model: MODELO,
        contents: [
          { inlineData: { mimeType: "image/jpeg", data: jpegBuffer.toString("base64") } },
          { text: prompt },
        ],
        config: {
          responseMimeType: "application/json",
          responseSchema: schema,
          temperature: 0.4,
        },
      })
      const datos = JSON.parse(res.text)
      if (!datos.nombre?.trim()) throw new Error("La IA no devolvió nombre")
      return datos
    } catch (err) {
      const msg = String(err?.message || err)
      const esLimite = /\b429\b|RESOURCE_EXHAUSTED|quota/i.test(msg)
      const esDiario = /per.?day|PerDay|daily/i.test(msg)
      const esFatal = /\b(400|401|403|404)\b|API_KEY_INVALID|PERMISSION_DENIED|NOT_FOUND|not found|INVALID_ARGUMENT/i.test(msg)
      if (esFatal && !esLimite) {
        throw Object.assign(new Error(`Gemini rechazó la petición (no es por límite):\n   ${msg.slice(0, 500)}\n   → Revisa GEMINI_API_KEY o prueba otro modelo con:  node --env-file=.env.local scripts/subir-productos.mjs --modelos`), { fatal: true })
      }
      if (esLimite && esDiario) {
        throw Object.assign(new Error(`Se acabó el cupo diario gratis de Gemini. Vuelve a correr el script mañana: seguirá donde quedó.\n   ${msg.slice(0, 300)}`), { fatal: true })
      }
      if (intento === MAX_REINTENTOS) throw err
      const espera = esLimite ? 30_000 * intento : 3_000 * intento
      console.log(`   … ${esLimite ? "límite de Gemini" : "error de IA"}, reintento ${intento}/${MAX_REINTENTOS - 1} en ${espera / 1000}s`)
      console.log(`     (${msg.replace(/\s+/g, " ").slice(0, 300)})`)
      await dormir(espera)
    }
  }
}

// ── Supabase ────────────────────────────────────────────────

async function crearProducto(datos, categorias, webpBuffer) {
  const categoria = categorias.find((c) => c.slug === datos.categoria)
  const nombre = datos.nombre.trim().slice(0, 120)
  const slug = await slugUnico(nombre)

  const { data: producto, error } = await supabase
    .from("products")
    .insert({
      name: nombre,
      slug,
      description: datos.descripcion?.trim() || null,
      brand: datos.marca?.trim() || null,
      price: 0,
      stock: 0, // stock 0 = oculto en la tienda hasta que pongas precio y cantidad
      category_id: categoria?.id ?? null,
      status: "nuevo",
    })
    .select("id, slug")
    .single()

  if (error || !producto) throw new Error(`Creando producto: ${error?.message}`)

  const rand = Math.random().toString(36).slice(2, 8)
  const ruta = `${producto.id}/${Date.now()}-0-${rand}.webp`

  const { error: errSubida } = await supabase.storage
    .from(BUCKET)
    .upload(ruta, webpBuffer, { contentType: "image/webp", upsert: false })

  if (errSubida) {
    await supabase.from("products").delete().eq("id", producto.id)
    throw new Error(`Subiendo foto: ${errSubida.message}`)
  }

  const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(ruta)

  const { error: errImg } = await supabase
    .from("product_images")
    .insert({ product_id: producto.id, url: pub.publicUrl, sort_order: 0 })

  if (errImg) {
    await supabase.storage.from(BUCKET).remove([ruta])
    await supabase.from("products").delete().eq("id", producto.id)
    throw new Error(`Guardando imagen: ${errImg.message}`)
  }

  return producto
}

// ── Principal ───────────────────────────────────────────────

async function main() {
  const dir = path.resolve(carpeta)
  const archivoRegistro = path.join(dir, "_subidas.json")
  const registro = await leerRegistro(archivoRegistro)

  const todas = (await fs.readdir(dir))
    .filter((f) => EXTENSIONES.has(path.extname(f).toLowerCase()))
    .sort((a, b) => a.localeCompare(b, "es", { numeric: true }))

  const pendientes = todas.filter((f) => !registro[f]).slice(0, limite)

  const { data: categorias, error: errCat } = await supabase
    .from("categories")
    .select("id, name, slug")
    .order("sort_order")
  if (errCat) salir(`No pude leer las categorías: ${errCat.message}`)
  if (!categorias.length) {
    salir("No hay categorías en Supabase. Créalas primero en Admin → Categorías (ej: Labiales, Bases, Sombras, Skincare…) para que la IA pueda clasificar cada producto.")
  }

  console.log(`\nOromiel — carga masiva ${modoPrueba ? "(MODO PRUEBA: no se sube nada)" : ""}`)
  console.log(`Carpeta: ${dir}`)
  console.log(`Fotos: ${todas.length} en total, ${todas.length - Object.keys(registro).length} sin subir, procesando ${pendientes.length}`)
  console.log(`Categorías: ${categorias.map((c) => c.name).join(", ") || "(ninguna)"}`)
  console.log(`Modelo: ${MODELO}\n`)

  const prompt = construirPrompt(categorias)
  const schema = esquema(categorias)
  let ok = 0
  let fallos = 0
  const dudosos = []

  for (let i = 0; i < pendientes.length; i++) {
    const archivo = pendientes[i]
    const etiqueta = `[${i + 1}/${pendientes.length}] ${archivo}`
    try {
      const original = await fs.readFile(path.join(dir, archivo))
      const base = sharp(original).rotate() // respeta la orientación del celular

      const webp = await base.clone()
        .resize(1200, 1200, { fit: "inside", withoutEnlargement: true })
        .webp({ quality: 80 })
        .toBuffer()

      const paraIA = await base.clone()
        .resize(768, 768, { fit: "inside", withoutEnlargement: true })
        .jpeg({ quality: 80 })
        .toBuffer()

      const datos = await analizarConIA(paraIA, prompt, schema)

      if (modoPrueba) {
        console.log(`${etiqueta}\n   → ${datos.nombre} | ${datos.categoria} | marca: ${datos.marca || "-"} | confianza: ${datos.confianza}\n   ${datos.descripcion}\n   (foto: ${(original.length / 1024).toFixed(0)} KB → ${(webp.length / 1024).toFixed(0)} KB)`)
      } else {
        const producto = await crearProducto(datos, categorias, webp)
        registro[archivo] = { id: producto.id, nombre: datos.nombre, confianza: datos.confianza }
        await fs.writeFile(archivoRegistro, JSON.stringify(registro, null, 2))
        console.log(`${etiqueta}\n   ✔ ${datos.nombre}${datos.confianza === "baja" ? "  ⚠ revisar" : ""}`)
      }

      if (datos.confianza === "baja") dudosos.push(`${archivo} → ${datos.nombre}`)
      ok++
    } catch (err) {
      fallos++
      console.log(`${etiqueta}\n   ✖ ${err.message}`)
      if (err.fatal) break
    }

    if (i < pendientes.length - 1) await dormir(ESPERA_MS)
  }

  console.log(`\nListo: ${ok} correctas, ${fallos} con error.`)
  if (dudosos.length) {
    console.log(`\n⚠ La IA no estaba segura con estas (revisa nombre/foto al poner el precio):`)
    dudosos.forEach((d) => console.log(`   - ${d}`))
  }
  if (!modoPrueba && ok) console.log(`\nAhora entra a /admin/productos/precios para ponerles precio.\n`)
}

main().catch((err) => salir(err.message))
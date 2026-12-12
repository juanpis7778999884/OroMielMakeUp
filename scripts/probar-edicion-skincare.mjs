#!/usr/bin/env node
// OroMiel Makeup — prueba segura de eliminación de manos en fotos de Skincare.
// Descarga únicamente las 3 imágenes seleccionadas, las edita con Gemini y
// guarda resultados locales. NO modifica Supabase ni reemplaza imágenes.

import fs from "node:fs/promises"
import path from "node:path"
import sharp from "sharp"
import { GoogleGenAI } from "@google/genai"

const MODELO = process.env.GEMINI_IMAGE_MODEL || "gemini-2.5-flash-image"
const API_KEY = process.env.GEMINI_API_KEY
const SALIDA = path.resolve("previews-skincare")

const productos = [
  {
    id: "1cdfb774-a10a-4aa3-b521-2d9f5ed2f2dd",
    nombre: "Mantequilla Corporal Choco Vibes Purpure",
    url: "https://xyrybwlvelbrfirvgpkf.supabase.co/storage/v1/object/public/product-images/1cdfb774-a10a-4aa3-b521-2d9f5ed2f2dd/1796940800137-0-7b5uhe.webp",
  },
  {
    id: "119ec143-b378-4f93-b8cf-8ea66a8458c3",
    nombre: "Crema para el Contorno de Ojos Rice Raw Pulp Bioaqua",
    url: "https://xyrybwlvelbrfirvgpkf.supabase.co/storage/v1/object/public/product-images/119ec143-b378-4f93-b8cf-8ea66a8458c3/1796939669907-0-fyjyp4.webp",
  },
  {
    id: "6ae56ec0-6c40-4314-a33b-67e8b507342a",
    nombre: "Anti-Acne Facial Serum Disaar",
    url: "https://xyrybwlvelbrfirvgpkf.supabase.co/storage/v1/object/public/product-images/6ae56ec0-6c40-4314-a33b-67e8b507342a/1796939541655-0-lur5qx.webp",
  },
]

if (!API_KEY) {
  console.error("Falta GEMINI_API_KEY en .env.local")
  process.exit(1)
}

const ai = new GoogleGenAI({ apiKey: API_KEY })

function slug(text) {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
}

async function editar(producto) {
  console.log("\nProcesando: " + producto.nombre)

  const response = await fetch(producto.url)
  if (!response.ok) throw new Error("No se pudo descargar la foto: HTTP " + response.status)

  const original = Buffer.from(await response.arrayBuffer())
  const preparada = await sharp(original).rotate().resize(1400, 1400, {
    fit: "inside", withoutEnlargement: true,
  }).png().toBuffer()

  const resultado = await ai.models.generateContent({
    model: MODELO,
    contents: [{
      role: "user",
      parts: [
        {
          inlineData: {
            mimeType: "image/png",
            data: preparada.toString("base64"),
          },
        },
        {
          text: `Edita esta fotografía real de un producto cosmético para catálogo de e-commerce.
OBJETIVO ÚNICO: elimina por completo la mano y los dedos que sostienen el producto.
Reconstruye de forma natural únicamente la zona que queda detrás de la mano, continuando
el fondo original. Conserva exactamente el envase, tapa, etiqueta, logotipo, textos impresos,
colores, proporciones, reflejos y detalles del producto. No rediseñes ni inventes letras.
Mantén el mismo fondo, encuadre, perspectiva, iluminación, sombras y aspecto fotográfico.
El producto debe quedar completo, centrado y apoyado de forma natural si corresponde.
No agregues manos, personas, accesorios, texto, marcas de agua ni elementos nuevos.
Si una parte de la etiqueta está tapada por la mano, reconstruye lo mínimo posible y
prioriza no alterar las partes visibles del empaque. Devuelve solo la imagen editada.`,
        },
      ],
    }],
    config: {
      responseModalities: ["TEXT", "IMAGE"],
    },
  })

  const partes = response.candidates?.[0]?.content?.parts ?? []
  const imagen = partes.find((parte) => parte.inlineData?.data)
  if (!imagen) {
    const mensaje = partes.map((parte) => parte.text).filter(Boolean).join("\n")
    throw new Error("Gemini no devolvió una imagen. " + mensaje.slice(0, 500))
  }

  const extension = imagen.inlineData.mimeType?.includes("jpeg") ? "jpg" : "png"
  const archivo = path.join(SALIDA, slug(producto.nombre) + "." + extension)
  await fs.writeFile(archivo, Buffer.from(imagen.inlineData.data, "base64"))
  console.log("Vista previa guardada: " + archivo)
}

await fs.mkdir(SALIDA, { recursive: true })
console.log("Prueba de Skincare — 3 productos")
console.log("Modelo: " + MODELO)
console.log("Modo seguro: solo descarga y guarda copias; no escribe en Supabase.")

let errores = 0
for (const producto of productos) {
  try {
    await editar(producto)
  } catch (error) {
    errores++
    console.error("ERROR en " + producto.nombre + ": " + (error?.message || error))
  }
}

console.log(`\nFinalizado. Correctas: ${productos.length - errores}; errores: ${errores}.`)
console.log("Revisa la carpeta previews-skincare antes de aprobar cualquier reemplazo.")
if (errores) process.exitCode = 1

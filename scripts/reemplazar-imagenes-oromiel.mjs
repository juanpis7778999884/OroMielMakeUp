#!/usr/bin/env node
/**
 * OroMiel — reemplazo seguro de imágenes ya existentes.
 * Requiere una carpeta DESCOMPRIMIDA con:
 *   ASIGNACIONES.csv, MAPA_IMAGENES.csv y las imágenes aprobadas.
 *
 * Modos:
 *   node --env-file=.env.local scripts/reemplazar-imagenes-oromiel.mjs "C:\\ruta\\Bases" --prueba
 *   node --env-file=.env.local scripts/reemplazar-imagenes-oromiel.mjs "C:\\ruta\\Bases" --subir
 *
 * --prueba: consulta y valida Supabase; no sube ni modifica nada.
 * --subir: sube a rutas nuevas y actualiza SOLO product_images.url.
 * No borra imágenes anteriores ni crea/modifica productos.
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import sharp from 'sharp'
import { createClient } from '@supabase/supabase-js'

const BUCKET = 'product-images'
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const args = process.argv.slice(2)
const folderArg = args.find(x => !x.startsWith('--'))
const dryRun = args.includes('--prueba')
const doUpload = args.includes('--subir')

function fail(message) { console.error(`\nERROR: ${message}\n`); process.exit(1) }
function norm(s) { return String(s ?? '').replace(/^\uFEFF/, '').trim().toLowerCase() }
function base(s) { return path.basename(String(s ?? '').replaceAll('\\', '/')).trim() }

// CSV parser RFC4180 sencillo: respeta comillas, comas y saltos dentro de campos.
function parseCsv(text) {
  const rows = []
  let row = [], field = '', quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++ }
      else if (c === '"') quoted = false
      else field += c
    } else if (c === '"') quoted = true
    else if (c === ',') { row.push(field); field = '' }
    else if (c === '\n') { row.push(field.replace(/\r$/, '')); if (row.some(v => v.trim() !== '')) rows.push(row); row = []; field = '' }
    else field += c
  }
  row.push(field.replace(/\r$/, ''))
  if (row.some(v => v.trim() !== '')) rows.push(row)
  if (!rows.length) return []
  const headers = rows.shift().map(h => h.replace(/^\uFEFF/, '').trim())
  return rows.map(values => Object.fromEntries(headers.map((h, i) => [h, values[i] ?? ''])))
}

async function readCsv(file) {
  try { return parseCsv(await fs.readFile(file, 'utf8')) }
  catch { fail(`No pude leer ${path.basename(file)}. Verifica que esté en la carpeta.`) }
}

function findMapField(row, names) {
  const keys = Object.keys(row)
  for (const wanted of names) {
    const key = keys.find(k => norm(k) === norm(wanted))
    if (key && String(row[key]).trim()) return String(row[key]).trim()
  }
  return ''
}

async function main() {
  if (!folderArg || (!dryRun && !doUpload) || (dryRun && doUpload)) {
    fail('Uso: node --env-file=.env.local scripts/reemplazar-imagenes-oromiel.mjs "CARPETA_BASES" --prueba  (o --subir)')
  }
  const folder = path.resolve(folderArg)
  const st = await fs.stat(folder).catch(() => null)
  if (!st?.isDirectory()) fail(`La carpeta no existe: ${folder}`)

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) fail('Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en .env.local')
  const supabase = createClient(url, key, { auth: { persistSession: false } })

  const [mapRows, assignmentRows] = await Promise.all([
    readCsv(path.join(folder, 'MAPA_IMAGENES.csv')),
    readCsv(path.join(folder, 'ASIGNACIONES.csv')),
  ])
  if (!mapRows.length || !assignmentRows.length) fail('Los CSV están vacíos o no tienen filas de datos.')

  const mapped = mapRows.map((r, i) => ({
    line: i + 2,
    filename: findMapField(r, ['archivo']),
    productId: findMapField(r, ['producto_id', 'product_id']),
    productName: findMapField(r, ['producto', 'nombre_producto', 'product_name']),
    imageId: findMapField(r, ['product_image_id', 'id_imagen', 'id']),
    sortOrder: findMapField(r, ['sort_order']),
    originalUrl: findMapField(r, ['url_original', 'url']),
  }))

  const seenIds = new Set(), seenFiles = new Set()
  for (const m of mapped) {
    if (!m.filename || !m.productId || !m.imageId || !m.originalUrl) fail(`MAPA_IMAGENES.csv línea ${m.line}: falta archivo, producto_id, product_image_id o url_original.`)
    if (!UUID_RE.test(m.productId) || !UUID_RE.test(m.imageId)) fail(`Línea ${m.line}: UUID inválido.`)
    if (seenIds.has(m.imageId) || seenFiles.has(norm(m.filename))) fail(`MAPA_IMAGENES.csv tiene IDs o nombres de archivo repetidos: ${m.filename}`)
    seenIds.add(m.imageId); seenFiles.add(norm(m.filename))
  }

  // ASIGNACIONES.csv del comparador tiene columnas explícitas:
  // archivo_original = nombre numerado del MAPA; archivo_resultado = imagen
  // aprobada dentro de esta carpeta. archivo_gemini es solo el nombre fuente
  // y NO debe buscarse aquí porque la imagen fue normalizada/renombrada.
  const assignmentByOriginal = new Map()
  for (const row of assignmentRows) {
    const originalValue = findMapField(row, ['archivo_original'])
    const resultValue = findMapField(row, ['archivo_resultado'])
    const original = base(originalValue)
    const result = base(resultValue)
    if (!original || !result) fail('ASIGNACIONES.csv: faltan las columnas archivo_original o archivo_resultado.')
    if (!seenFiles.has(norm(original))) fail(`ASIGNACIONES.csv contiene un archivo_original que no existe en MAPA_IMAGENES.csv: ${original}`)
    if (!/\.(jpg|jpeg|png|webp|avif|heic|heif)$/i.test(result)) fail(`ASIGNACIONES.csv: archivo_resultado no parece una imagen: ${result}`)
    if (assignmentByOriginal.has(norm(original))) fail(`ASIGNACIONES.csv repite la asignación de ${original}.`)
    assignmentByOriginal.set(norm(original), result)
  }

  const plans = []
  for (const m of mapped) {
    const cleanName = assignmentByOriginal.get(norm(base(m.filename)))
    if (!cleanName) fail(`No hay asignación aprobada para ${m.filename}.`)
    const imagePath = path.join(folder, cleanName)
    const imageStat = await fs.stat(imagePath).catch(() => null)
    if (!imageStat?.isFile()) fail(`No encuentro la imagen aprobada: ${cleanName}`)
    plans.push({ ...m, cleanName, imagePath })
  }
  if (assignmentByOriginal.size !== mapped.length) fail(`Hay ${assignmentByOriginal.size} asignaciones reconocidas y ${mapped.length} filas en el mapa. No continúo para evitar cruces.`)

  // Validación en BD: coincidencia exacta de ID, producto y URL actual.
  const imageIds = plans.map(p => p.imageId)
  const { data: dbImages, error: imageError } = await supabase
    .from('product_images').select('id,product_id,url,sort_order').in('id', imageIds)
  if (imageError) fail(`Error consultando product_images: ${imageError.message}`)
  if (!dbImages || dbImages.length !== plans.length) fail(`Supabase devolvió ${dbImages?.length ?? 0} registros; esperaba ${plans.length}. No se modifica nada.`)
  const dbById = new Map(dbImages.map(r => [r.id, r]))
  const productIds = [...new Set(plans.map(p => p.productId))]
  const { data: dbProducts, error: productError } = await supabase.from('products').select('id,name').in('id', productIds)
  if (productError) fail(`Error consultando products: ${productError.message}`)
  const productById = new Map((dbProducts ?? []).map(p => [p.id, p]))

  for (const p of plans) {
    const db = dbById.get(p.imageId)
    if (!db) fail(`No existe product_image_id ${p.imageId} en Supabase.`)
    if (db.product_id !== p.productId) fail(`Asociación incorrecta para ${p.cleanName}: el product_id no coincide.`)
    if (db.url !== p.originalUrl) fail(`La URL actual cambió para ${p.cleanName}. El ZIP podría estar desactualizado; no continúo.`)
    const product = productById.get(p.productId)
    if (!product) fail(`No existe el producto ${p.productId}.`)
    if (p.productName && norm(product.name) !== norm(p.productName)) fail(`El nombre no coincide para ${p.cleanName}: CSV="${p.productName}" / BD="${product.name}".`)
    if (String(db.sort_order) !== String(p.sortOrder)) fail(`sort_order no coincide para ${p.cleanName}.`)
    p.db = db
    p.productName = product.name
  }

  console.log('\nOROMIEL — VALIDACIÓN DE REEMPLAZO')
  console.log(`Carpeta: ${folder}`)
  console.log(`Bucket: ${BUCKET}`)
  console.log(`Imágenes validadas: ${plans.length}`)
  console.log('IDs, producto, nombre, sort_order y URL original: OK')
  console.log('Las imágenes anteriores NO se borrarán.')
  console.log('\nARCHIVOS QUE SE PROCESARÁN:')
  for (const p of plans) console.log(` • ${p.cleanName}  →  ${p.productName} [${p.imageId}]`)

  if (dryRun) {
    console.log('\nMODO PRUEBA: no se subió ninguna imagen y no se modificó Supabase.')
    console.log('Si todo coincide, vuelve a ejecutar exactamente la misma ruta con --subir.')
    return
  }

  // Preparar y subir todos los objetos primero. Ninguna URL de BD cambia
  // hasta que todas las cargas hayan terminado correctamente.
  const uploaded = []
  try {
    for (let i = 0; i < plans.length; i++) {
      const p = plans[i]
      const webp = await sharp(p.imagePath).rotate().webp({ quality: 90, effort: 5 }).toBuffer()
      const storagePath = `${p.productId}/gemini-${Date.now()}-${randomUUID()}.webp`
      const { error: uploadError } = await supabase.storage.from(BUCKET).upload(storagePath, webp, {
        contentType: 'image/webp', upsert: false, cacheControl: '31536000',
      })
      if (uploadError) throw new Error(`Falló la subida de ${p.cleanName}: ${uploadError.message}`)
      const { data: publicData } = supabase.storage.from(BUCKET).getPublicUrl(storagePath)
      p.newUrl = publicData.publicUrl
      p.storagePath = storagePath
      uploaded.push(p)
      console.log(`[${i + 1}/${plans.length}] Subida OK: ${p.cleanName}`)
    }
  } catch (e) {
    console.error(`\n${e.message}`)
    console.error(`Se alcanzaron a subir ${uploaded.length} archivos nuevos, pero NO se cambió ninguna URL de product_images.`)
    console.error('Las imágenes originales siguen intactas. Los archivos nuevos cargados quedan sin asociar y se pueden revisar manualmente.')
    process.exit(1)
  }

  const updated = []
  try {
    for (const p of uploaded) {
      const { data, error } = await supabase.from('product_images')
        .update({ url: p.newUrl })
        .eq('id', p.imageId)
        .eq('product_id', p.productId)
        .eq('url', p.originalUrl)
        .select('id')
      if (error) throw new Error(`Falló actualización de ${p.imageId}: ${error.message}`)
      if (!data || data.length !== 1 || data[0].id !== p.imageId) throw new Error(`La actualización de ${p.imageId} no afectó exactamente un registro.`)
      updated.push(p)
      console.log(`URL actualizada: ${p.productName}`)
    }
  } catch (e) {
    console.error(`\n${e.message}`)
    console.error('Intentando restaurar las URL originales de los registros ya actualizados...')
    let rollbackFailed = false
    for (const p of [...updated].reverse()) {
      const { error } = await supabase.from('product_images').update({ url: p.originalUrl })
        .eq('id', p.imageId).eq('product_id', p.productId).eq('url', p.newUrl)
      if (error) { rollbackFailed = true; console.error(`ROLLBACK FALLÓ para ${p.imageId}: ${error.message}`) }
    }
    console.error(rollbackFailed ? 'ATENCIÓN: revisa manualmente los registros indicados arriba.' : 'Rollback de las URL completado.')
    console.error('No se borraron objetos del Storage; las imágenes originales permanecen allí.')
    process.exit(1)
  }

  const reportHeader = ['product_image_id','product_id','producto','archivo_limpio','url_anterior','url_nueva','estado']
  const csvEscape = v => `"${String(v ?? '').replaceAll('"','""')}"`
  const report = [reportHeader, ...updated.map(p => [p.imageId,p.productId,p.productName,p.cleanName,p.originalUrl,p.newUrl,'ACTUALIZADA'])]
    .map(row => row.map(csvEscape).join(',')).join('\r\n')
  await fs.writeFile(path.join(folder, 'REPORTE_REEMPLAZO.csv'), '\uFEFF' + report, 'utf8')
  console.log(`\nÉXITO: ${updated.length}/${plans.length} imágenes reemplazadas.`)
  console.log('Se actualizó únicamente product_images.url. sort_order y product_id quedaron intactos.')
  console.log('Las imágenes anteriores siguen en Storage. Reporte: REPORTE_REEMPLAZO.csv')
}

main().catch(e => fail(e?.stack || e?.message || String(e)))

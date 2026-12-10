export const dynamic = "force-dynamic"

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? ""
  const info = {
    urlDefinida: !!url,
    urlLargo: url.length,
    urlEmpiezaHttps: url.startsWith("https://"),
    urlTerminaSupabaseCo: url.endsWith(".supabase.co"),
    urlTieneEspaciosOComillas: /\s|"|'/.test(url),
    keyDefinida: !!key,
    keyLargo: key.length,
    keyTieneEspaciosOComillas: /\s|"|'/.test(key),
  }
  let conexion: string
  try {
    const r = await fetch(`${url.trim()}/auth/v1/health`, {
      headers: { apikey: key.trim() },
    })
    conexion = `HTTP ${r.status}`
  } catch (e: unknown) {
    const err = e as { message?: string; cause?: { code?: string; message?: string } }
    conexion = `FALLO: ${err?.message} | causa: ${err?.cause?.code ?? err?.cause?.message ?? "n/a"}`
}
  return Response.json({ ...info, conexion })
}
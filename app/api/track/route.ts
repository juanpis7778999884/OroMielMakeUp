import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

// Incrementa contadores públicos de interacción (vistas / clics de WhatsApp)
// mediante la función RPC `increment_product_metric`.

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Límite simple en memoria: máx. 30 eventos por minuto por IP y por instancia.
// No es perfecto en serverless (cada instancia tiene su propio contador),
// pero frena el spam básico sin depender de servicios externos.
const WINDOW_MS = 60_000
const MAX_EVENTS = 30
const hits = new Map<string, { count: number; resetAt: number }>()

function rateLimited(ip: string): boolean {
  const now = Date.now()
  if (hits.size > 5000) {
    for (const [key, v] of hits) if (v.resetAt < now) hits.delete(key)
  }
  const entry = hits.get(ip)
  if (!entry || entry.resetAt < now) {
    hits.set(ip, { count: 1, resetAt: now + WINDOW_MS })
    return false
  }
  entry.count++
  return entry.count > MAX_EVENTS
}

export async function POST(request: Request) {
  try {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown"
    if (rateLimited(ip)) {
      return NextResponse.json({ ok: false }, { status: 429 })
    }

    const { productId, type } = await request.json()
    if (typeof productId !== "string" || !UUID_RE.test(productId) || !["view", "whatsapp"].includes(type)) {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 })
    }

    const supabase = await createClient()
    const column: "views" | "whatsapp_clicks" = type === "view" ? "views" : "whatsapp_clicks"
    // @supabase/ssr v0.12 doesn't propagate Database Functions generics to rpc()
    await supabase.rpc("increment_product_metric", { p_id: productId, p_column: column } as never)

    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 })
  }
}


import { NextResponse } from "next/server"
import { createClient } from "@supabase/supabase-js"

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const WINDOW_MS = 60_000
const MAX_EVENTS = 30

const hits = new Map<string, { count: number; resetAt: number }>()

function rateLimited(ip: string): boolean {
  const now = Date.now()

  if (hits.size > 5000) {
    for (const [key, value] of hits) {
      if (value.resetAt < now) hits.delete(key)
    }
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
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      "unknown"

    if (rateLimited(ip)) {
      return NextResponse.json(
        { ok: false },
        { status: 429 }
      )
    }

    const { productId, type } = await request.json()

    if (
      typeof productId !== "string" ||
      !UUID_RE.test(productId) ||
      !["view", "whatsapp"].includes(type)
    ) {
      return NextResponse.json(
        { error: "Invalid payload" },
        { status: 400 }
      )
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

    if (!url || !serviceKey) {
      throw new Error("Falta configuración de Supabase")
    }

    const supabase = createClient(url, serviceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    })

    const column =
      type === "view" ? "views" : "whatsapp_clicks"

    const { error } = await supabase.rpc(
      "increment_product_metric",
      {
        p_id: productId,
        p_column: column,
      }
    )

    if (error) {
      throw error
    }

    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json(
      { ok: false },
      { status: 500 }
    )
  }
}

import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "No autorizado." }, { status: 401 })
  const { data: canManageInventory, error: permissionError } = await supabase.rpc("admin_has_permission", { p_permission: "manage_inventory" })
  if (permissionError || !canManageInventory) return NextResponse.json({ error: "No tienes permiso para gestionar inventario." }, { status: 403 })

  const body = await request.json().catch(() => null)
  const productId = body?.productId
  const quantityChange = Number(body?.quantityChange)
  const reason = typeof body?.reason === "string" ? body.reason.trim() : ""
  if (typeof productId !== "string" || !Number.isInteger(quantityChange) || quantityChange === 0 || !reason) {
    return NextResponse.json({ error: "Revisa el producto, la cantidad y el motivo." }, { status: 400 })
  }

  const { data, error } = await supabase.rpc("admin_adjust_product_stock", {
    p_product_id: productId,
    p_quantity_change: quantityChange,
    p_reason: reason,
  })
  if (error) return NextResponse.json({ error: error.message }, { status: 400 })
  return NextResponse.json({ stock: data })
}

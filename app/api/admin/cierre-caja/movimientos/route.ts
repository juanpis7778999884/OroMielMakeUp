import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "No autorizado." }, { status: 401 })
  const body = await request.json().catch(() => null)
  const businessDate = typeof body?.businessDate === "string" ? body.businessDate : ""
  const movementType = body?.movementType
  const category = typeof body?.category === "string" ? body.category.trim() : ""
  const description = typeof body?.description === "string" ? body.description.trim() : ""
  const amount = Number(body?.amount)
  const paymentMethod = body?.paymentMethod
  if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(businessDate) ||
      !["gasto","ingreso"].includes(movementType) ||
      !["efectivo","transferencia"].includes(paymentMethod) ||
      category.length < 2 || category.length > 80 ||
      description.length < 3 || description.length > 300 ||
      !Number.isFinite(amount) || amount <= 0 || amount > 999999999) {
    return NextResponse.json({ error: "Revisa los datos del movimiento." }, { status: 400 })
  }
  const { data, error } = await supabase.rpc("admin_add_cash_movement", {
    p_business_date: businessDate, p_movement_type: movementType,
    p_category: category, p_description: description, p_amount: amount,
    p_payment_method: paymentMethod,
  } as never)
  if (error) return NextResponse.json({ error: error.message }, { status: 400 })
  return NextResponse.json({ ok: true, id: data })
}

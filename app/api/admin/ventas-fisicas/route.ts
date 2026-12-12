import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { slugify } from "@/lib/format"

export const dynamic = "force-dynamic"

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "No autorizado." }, { status: 401 })

  const body = await request.json().catch(() => null)
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Solicitud inválida." }, { status: 400 })
  }

  if (body.action === "create_product") {
    const name = typeof body.name === "string" ? body.name.trim() : ""
    const price = Number(body.price)
    const stock = Number(body.stock)
    const categoryId = typeof body.categoryId === "string" && body.categoryId ? body.categoryId : null
    const description = typeof body.description === "string" ? body.description.trim() : null

    if (name.length < 2 || name.length > 120 || !Number.isFinite(price) || price < 0 ||
        !Number.isInteger(stock) || stock < 0 || stock > 100000) {
      return NextResponse.json({ error: "Revisa nombre, precio y existencias iniciales." }, { status: 400 })
    }

    const { data, error } = await supabase.rpc("admin_create_pos_product", {
      p_name: name,
      p_slug: slugify(name),
      p_price: price,
      p_stock: stock,
      p_category_id: categoryId,
      p_description: description,
    } as never)

    if (error) return NextResponse.json({ error: error.message }, { status: 400 })
    return NextResponse.json({ product: data })
  }

  if (body.action === "create_sale") {
    const items = Array.isArray(body.items) ? body.items : []
    const paymentMethod = body.paymentMethod
    const customerName = typeof body.customerName === "string" ? body.customerName.trim() : ""

    if (!["efectivo", "transferencia", "datáfono"].includes(paymentMethod) ||
        items.length < 1 || items.length > 50 ||
        items.some((item: { productId?: unknown; quantity?: unknown }) =>
          typeof item?.productId !== "string" || !Number.isInteger(item?.quantity) ||
          Number(item.quantity) < 1 || Number(item.quantity) > 10000
        )) {
      return NextResponse.json({ error: "Revisa los productos, cantidades y método de pago." }, { status: 400 })
    }

    const { data, error } = await supabase.rpc("admin_create_pos_sale", {
      p_customer_name: customerName,
      p_payment_method: paymentMethod,
      p_items: items.map((item: { productId: string; quantity: number }) => ({
        product_id: item.productId,
        quantity: item.quantity,
      })),
    } as never)

    if (error) return NextResponse.json({ error: error.message }, { status: 400 })
    return NextResponse.json({ sale: data })
  }

  return NextResponse.json({ error: "Acción no reconocida." }, { status: 400 })
}

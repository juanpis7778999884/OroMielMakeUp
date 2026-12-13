import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const PHONE_RE = /^[+\d\s().-]{10,20}$/

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const {
      customerName, customerPhone, customerDocument, deliveryMethod, department, city,
      neighborhood, address, reference, notes, items,
    } = body ?? {}

    if (
      typeof customerName !== "string" || customerName.trim().length < 3 ||
      typeof customerPhone !== "string" || !PHONE_RE.test(customerPhone) ||
      !Array.isArray(items) || items.length < 1 || items.length > 30 ||
      !["local", "national"].includes(deliveryMethod) ||
      typeof department !== "string" || typeof city !== "string" ||
      typeof address !== "string"
    ) {
      return NextResponse.json({ error: "Revisa los datos del formulario." }, { status: 400 })
    }

    const cleanItems = items.map((item: { productId?: string; quantity?: number }) => ({
      product_id: item.productId,
      quantity: item.quantity,
    }))
    if (cleanItems.some((item: { product_id?: string; quantity?: number }) =>
      typeof item.product_id !== "string" || !UUID_RE.test(item.product_id) ||
      !Number.isInteger(item.quantity) || (item.quantity ?? 0) < 1 || (item.quantity ?? 0) > 99
    )) {
      return NextResponse.json({ error: "Hay productos o cantidades inválidas en el carrito." }, { status: 400 })
    }

    const cleanDocument = typeof customerDocument === "string" ? customerDocument.replace(/\D/g, "") : ""
    if (cleanDocument && !/^\d{5,15}$/.test(cleanDocument)) {
      return NextResponse.json({ error: "La cédula debe contener entre 5 y 15 dígitos." }, { status: 400 })
    }

    const supabase = await createClient()
    const { data, error } = await supabase.rpc("create_customer_order_with_document", {
      p_customer_name: customerName.trim(),
      p_customer_phone: customerPhone.trim(),
      p_customer_document: cleanDocument || null,
      p_delivery_method: deliveryMethod,
      p_department: department.trim(),
      p_city: city.trim(),
      p_neighborhood: typeof neighborhood === "string" ? neighborhood.trim() : "",
      p_address: address.trim(),
      p_reference: typeof reference === "string" ? reference.trim() : "",
      p_notes: typeof notes === "string" ? notes.trim() : "",
      p_items: cleanItems,
    } as never)

    if (error || !data) {
      return NextResponse.json({ error: error?.message ?? "No se pudo registrar el pedido." }, { status: 400 })
    }
    return NextResponse.json({ ok: true, order: data })
  } catch {
    return NextResponse.json({ error: "No se pudo procesar el pedido. Inténtalo de nuevo." }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: "No autorizado." }, { status: 401 })

    const { data: canManageOrders, error: permissionError } = await supabase.rpc("admin_has_permission", { p_permission: "manage_orders" })
    if (permissionError || !canManageOrders) return NextResponse.json({ error: "No tienes permiso para gestionar pedidos." }, { status: 403 })

    const body = await request.json()
    if (typeof body?.orderId !== "string" || !UUID_RE.test(body.orderId) ||
        typeof body?.action !== "string") {
      return NextResponse.json({ error: "Solicitud inválida." }, { status: 400 })
    }

    let result
    if (body.action === "status") {
      if (typeof body.status !== "string") return NextResponse.json({ error: "Estado inválido." }, { status: 400 })
      result = await supabase.rpc("admin_update_order_status", {
        p_order_id: body.orderId,
        p_status: body.status,
        p_cancellation_reason: typeof body.cancellationReason === "string" ? body.cancellationReason : null,
      } as never)
    } else if (body.action === "archive") {
      result = await supabase.rpc("admin_archive_order", {
        p_order_id: body.orderId,
      } as never)
    } else if (body.action === "unarchive") {
      result = await supabase.rpc("admin_unarchive_order", { p_order_id: body.orderId } as never)
    } else if (body.action === "notification_prepared") {
      if (typeof body.status !== "string" || !["nuevo","confirmado","preparando","enviado","entregado","cancelado"].includes(body.status) ||
          typeof body.phone !== "string" || typeof body.message !== "string" || body.message.length > 5000) {
        return NextResponse.json({ error: "Notificación inválida." }, { status: 400 })
      }
      const { data: order } = await supabase.from("orders").select("status,customer_phone").eq("id",body.orderId).maybeSingle()
      if (!order || order.status !== body.status || order.customer_phone !== body.phone) {
        return NextResponse.json({ error: "El pedido cambió de estado. Actualiza la página." }, { status: 409 })
      }
      result = await supabase.from("order_notification_log").insert({
        order_id: body.orderId, order_status: body.status,
        phone: body.phone, message: body.message, prepared_by: user.id,
      })
    } else if (body.action === "edit_items") {
      if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 30 ||
          body.items.some((item: { productId?: string; quantity?: number }) =>
            typeof item.productId !== "string" || !UUID_RE.test(item.productId) ||
            !Number.isInteger(item.quantity) || (item.quantity ?? 0) < 1 || (item.quantity ?? 0) > 99
          )) {
        return NextResponse.json({ error: "La lista de productos no es válida." }, { status: 400 })
      }
      result = await supabase.rpc("admin_edit_order_items", {
        p_order_id: body.orderId,
        p_items: body.items.map((item: { productId: string; quantity: number }) => ({
          product_id: item.productId, quantity: item.quantity,
        })),
      } as never)
    } else if (body.action === "shipping") {
      const cost = Number(body.shippingCost)
      if (!Number.isFinite(cost) || cost < 0 || cost > 10000000) {
        return NextResponse.json({ error: "El costo de envío no es válido." }, { status: 400 })
      }
      result = await supabase.rpc("admin_update_order_shipping", {
        p_order_id: body.orderId,
        p_shipping_cost: cost,
      } as never)
    } else if (body.action === "payment") {
      if (body.paymentMethod !== "transferencia" ||
          !["pendiente", "cancelado", "verificado"].includes(body.paymentStatus)) {
        return NextResponse.json({ error: "Los pedidos en línea solo admiten transferencia y los estados pendiente, cancelado o ya pagó." }, { status: 400 })
      }
      result = await supabase.rpc("admin_update_order_payment", {
        p_order_id: body.orderId,
        p_payment_method: body.paymentMethod,
        p_payment_status: body.paymentStatus,
      } as never)
    } else {
      return NextResponse.json({ error: "Acción no reconocida." }, { status: 400 })
    }

    if (result.error) return NextResponse.json({ error: result.error.message }, { status: 400 })
    return NextResponse.json({ ok: true, ...(body.action === "edit_items" ? result.data : {}) })
  } catch {
    return NextResponse.json({ error: "No se pudo actualizar el pedido." }, { status: 500 })
  }
}

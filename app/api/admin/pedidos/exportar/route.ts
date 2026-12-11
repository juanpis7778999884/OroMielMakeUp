import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

function csvCell(value: unknown) {
  let text = value === null || value === undefined ? "" : String(value)
  // Prevent spreadsheet formula injection in user-controlled text fields.
  if (/^[=+@\-\t\r]/.test(text)) text = "'" + text
  return '"' + text.replace(/"/g, '""') + '"'
}

function csvDate(value: string | null) {
  return value ? new Date(value).toLocaleString("es-CO", { timeZone: "America/Bogota" }) : ""
}

export async function GET(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "No autorizado." }, { status: 401 })

  const { data: isAdmin, error: adminError } = await supabase.rpc("is_admin")
  if (adminError || !isAdmin) return NextResponse.json({ error: "No tienes permisos de administrador." }, { status: 403 })

  const url = new URL(request.url)
  const start = url.searchParams.get("start")
  const end = url.searchParams.get("end")
  const validDate = (value: string | null) => !!value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value + "T00:00:00Z"))
  if (!validDate(start) || !validDate(end) || start! > end!) {
    return NextResponse.json({ error: "Selecciona un rango de fechas válido." }, { status: 400 })
  }

  // Colombia uses UTC-5: include each selected local calendar day in full.\n  const startInclusive = start! + "T05:00:00.000Z"\n  const endExclusive = new Date(Date.parse(end! + "T05:00:00.000Z") + 86400000).toISOString()
  const { data: orders, error } = await supabase
    .from("orders")
    .select("order_number, created_at, updated_at, status, customer_name, customer_phone, delivery_method, department, city, neighborhood, address, reference, notes, subtotal, shipping_cost, total, payment_method, payment_status, cancellation_reason, cancelled_at, confirmed_at, delivered_at, archived_at, order_items(product_name, quantity, unit_price, line_total)")
    .gte("created_at", startInclusive)
    .lt("created_at", endExclusive)
    .order("created_at", { ascending: true })

  if (error) return NextResponse.json({ error: "No se pudieron consultar los pedidos." }, { status: 500 })

  const headers = [
    "Número de pedido","Fecha de creación","Última actualización","Estado","Cliente","Teléfono",
    "Tipo de entrega","Departamento","Ciudad","Barrio","Dirección","Referencia","Notas",
    "Producto","Cantidad","Precio unitario","Total línea","Subtotal","Costo de envío","Total pedido",
    "Método de pago","Estado de pago","Motivo de cancelación","Fecha de cancelación",
    "Fecha de confirmación","Fecha de entrega","Fecha de archivado",
  ]
  const rows: string[][] = [headers]
  for (const order of orders ?? []) {
    const items = order.order_items?.length ? order.order_items : [null]
    for (const item of items) {
      rows.push([
        order.order_number, csvDate(order.created_at), csvDate(order.updated_at), order.status,
        order.customer_name, order.customer_phone, order.delivery_method, order.department,
        order.city, order.neighborhood, order.address, order.reference, order.notes,
        item?.product_name ?? "", item?.quantity ?? "", item?.unit_price ?? "", item?.line_total ?? "",
        order.subtotal, order.shipping_cost, order.total, order.payment_method, order.payment_status,
        order.cancellation_reason, csvDate(order.cancelled_at), csvDate(order.confirmed_at),
        csvDate(order.delivered_at), csvDate(order.archived_at),
      ])
    }
  }

  const csv = "\uFEFF" + rows.map(row => row.map(csvCell).join(";")).join("\r\n")
  const filename = "oromiel-pedidos-" + start + "-a-" + end + ".csv"
  return new Response(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="' + filename + '"',
      "Cache-Control": "no-store",
    },
  })
}

import Link from "next/link"
import { ArrowLeft, ClipboardList, MapPin, Truck, MessageCircle, Archive } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { formatPrice } from "@/lib/format"
import { OrderStatusControl } from "@/components/admin/order-status-control"
import { OrderCommercialControls } from "@/components/admin/order-commercial-controls"
import { ArchiveOrderControl } from "@/components/admin/archive-order-control"
import { OrderItemsEditor } from "@/components/admin/order-items-editor"
import { OrderWhatsAppButton } from "@/components/admin/order-whatsapp-button"

export const revalidate = 0

const statusLabels: Record<string, string> = {
  nuevo: "Pendiente", confirmado: "Confirmado", preparando: "En proceso",
  enviado: "Enviado", entregado: "Entregado",
}

export default async function AdminOrdersPage() {
  const supabase = await createClient()
  const { data: orders, error } = await supabase
    .from("orders")
    .select("*, order_items(id, product_id, product_name, quantity, unit_price, line_total)")
    .neq("status", "cancelado")
    .is("archived_at", null)
    .order("created_at", { ascending: false })
    .limit(100)

  const { data: editableProducts } = await supabase.from("products").select("id,name,price,stock,status").order("name").limit(2000)

  const { count: newCount } = await supabase.from("orders").select("id", { count: "exact", head: true }).eq("status", "nuevo").is("archived_at", null)
  const { count: preparingCount } = await supabase.from("orders").select("id", { count: "exact", head: true }).in("status", ["confirmado", "preparando"]).is("archived_at", null)
  const { count: shippedCount } = await supabase.from("orders").select("id", { count: "exact", head: true }).eq("status", "enviado").is("archived_at", null)

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link href="/admin" className="mb-3 inline-flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground"><ArrowLeft className="size-3.5"/> Dashboard</Link>
          <p className="text-[0.62rem] tracking-[0.2em] uppercase text-gold">Operación de tienda</p>
          <h1 className="font-serif text-3xl font-light sm:text-4xl">Pedidos</h1>
          <p className="mt-2 text-sm text-muted-foreground">Administra las compras y coordina cada entrega.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/pedidos/reportes" className="inline-flex items-center gap-2 border border-border/60 px-3 py-2 text-xs text-muted-foreground hover:text-foreground">
            <ClipboardList className="size-4"/> Exportar a Excel
          </Link>
          <Link href="/admin/pedidos/archivados" className="inline-flex items-center gap-2 border border-border/60 px-3 py-2 text-xs text-muted-foreground hover:text-foreground">
            <Archive className="size-4"/> Pedidos archivados
          </Link>
          <Link href="/admin/pedidos/cancelados" className="inline-flex items-center gap-2 border border-border/60 px-3 py-2 text-xs text-muted-foreground hover:text-foreground">
            <Archive className="size-4"/> Historial de cancelados
          </Link>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Metric label="Pendientes" value={newCount ?? 0} detail="Pedidos recién registrados"/>
        <Metric label="En proceso" value={preparingCount ?? 0} detail="Confirmados o preparando"/>
        <Metric label="Enviados" value={shippedCount ?? 0} detail="En camino al cliente"/>
      </div>

      {error ? (
        <div className="border border-destructive/30 bg-destructive/5 p-5 text-sm text-destructive">No se pudieron cargar los pedidos. Comprueba la migración de gestión de pedidos.</div>
      ) : !orders?.length ? (
        <div className="border border-border/60 bg-background px-6 py-16 text-center">
          <ClipboardList className="mx-auto size-9 text-muted-foreground/40"/>
          <h2 className="mt-4 font-serif text-2xl font-light">Todavía no hay pedidos activos</h2>
          <p className="mt-2 text-sm text-muted-foreground">Los pedidos cancelados se conservan en el historial.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const date = new Date(order.created_at)
            const whatsapp = order.customer_phone.replace(/\D/g, "")
            const destination = order.delivery_method === "local"
              ? `Zona urbana · ${order.neighborhood ?? ""}, El Carmen de Chucurí`
              : `${order.city}, ${order.department}`
            return (
              <article key={order.id} className="overflow-hidden border border-border/60 bg-background">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 bg-secondary/20 px-4 py-4 sm:px-6">
                  <div>
                    <div className="flex flex-wrap items-center gap-2"><h2 className="font-serif text-xl">{order.order_number}</h2><span className="border border-border/70 px-2 py-1 text-[0.62rem] uppercase tracking-wide text-muted-foreground">{statusLabels[order.status] ?? order.status}</span></div>
                    <p className="mt-1 text-xs text-muted-foreground">{date.toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Bogota" })}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <OrderStatusControl orderId={order.id} status={order.status}/>
                    <OrderWhatsAppButton orderId={order.id} orderNumber={order.order_number} customerName={order.customer_name} phone={order.customer_phone} status={order.status} total={Number(order.total)} subtotal={Number(order.subtotal)} shippingCost={order.shipping_cost === null ? null : Number(order.shipping_cost)} items={(order.order_items ?? []).map((item: {product_name:string;quantity:number;line_total:number}) => ({name:item.product_name,quantity:item.quantity,lineTotal:Number(item.line_total)}))} city={order.city}/>
                    {order.status === "enviado" && <ArchiveOrderControl orderId={order.id}/>}
                  </div>
                </div>
                <div className="grid gap-5 p-4 sm:grid-cols-[1fr_1fr_auto] sm:p-6">
                  <div>
                    <p className="text-[0.62rem] tracking-[0.16em] uppercase text-muted-foreground">Cliente</p>
                    <p className="mt-2 font-medium">{order.customer_name}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{order.customer_phone}</p>
                    <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-2 text-xs text-[#159b50] hover:underline"><MessageCircle className="size-3.5"/> Abrir WhatsApp</a>
                  </div>
                  <div>
                    <p className="text-[0.62rem] tracking-[0.16em] uppercase text-muted-foreground">Entrega</p>
                    <p className="mt-2 flex items-center gap-2 text-sm">{order.delivery_method === "local" ? <MapPin className="size-4 text-gold"/> : <Truck className="size-4 text-gold"/>}{destination}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{order.address}</p>
                    {order.reference && <p className="mt-1 text-xs text-muted-foreground">Referencia: {order.reference}</p>}
                    {order.notes && <p className="mt-2 text-xs text-muted-foreground">Nota: {order.notes}</p>}
                  </div>
                  <div className="sm:text-right">
                    <p className="text-[0.62rem] tracking-[0.16em] uppercase text-muted-foreground">Total del pedido</p>
                    <p className="mt-1 font-serif text-2xl">{formatPrice(order.total)}</p>
                    <p className="text-xs text-muted-foreground">Productos: {formatPrice(order.subtotal)}</p>
                    <p className="text-xs text-muted-foreground">Envío: {order.shipping_cost === null ? "Por cotizar" : formatPrice(order.shipping_cost)}</p>
                  </div>
                </div>
                <div className="border-t border-border/50 px-4 py-4 sm:px-6">
                  <p className="mb-3 text-[0.62rem] tracking-[0.16em] uppercase text-muted-foreground">Productos del pedido</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {order.order_items?.map((item: {id:string;product_name:string;quantity:number;unit_price:number;line_total:number}) => (
                      <div key={item.id} className="flex justify-between gap-3 text-sm"><span className="min-w-0 text-muted-foreground">{item.product_name} <strong className="font-normal text-foreground">× {item.quantity}</strong></span><span className="shrink-0 tabular-nums">{formatPrice(item.line_total)}</span></div>
                    ))}
                  </div>
                </div>
                <OrderItemsEditor
                  orderId={order.id}
                  items={(order.order_items ?? []).map((item: {product_id:string|null;quantity:number}) => ({product_id:item.product_id,quantity:item.quantity}))}
                  products={(editableProducts ?? []).map(p => ({...p,price:Number(p.price)}))}
                  shippingCost={order.shipping_cost === null ? null : Number(order.shipping_cost)}
                  locked={["enviado","entregado","cancelado"].includes(order.status)}
                />
                <OrderCommercialControls
                  orderId={order.id}
                  subtotal={Number(order.subtotal)}
                  shippingCost={order.shipping_cost === null ? null : Number(order.shipping_cost)}
                  paymentMethod={order.payment_method}
                  paymentStatus={order.payment_status}
                  locked={["enviado","entregado","cancelado"].includes(order.status)}
                />
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}

function Metric({label,value,detail}:{label:string;value:number;detail:string}) {
  return <div className="border border-border/60 bg-background p-4"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 font-serif text-3xl">{value}</p><p className="mt-1 text-[0.68rem] text-muted-foreground">{detail}</p></div>
}

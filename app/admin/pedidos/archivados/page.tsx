import Link from "next/link"
import { ArrowLeft, Archive, MessageCircle } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { formatPrice } from "@/lib/format"
import { UnarchiveOrderControl } from "@/components/admin/unarchive-order-control"

export const revalidate = 0

export default async function ArchivedOrdersPage() {
  const supabase = await createClient()
  const { data: orders, error } = await supabase
    .from("orders")
    .select("id, order_number, customer_name, customer_phone, status, subtotal, shipping_cost, total, archived_at, created_at, order_items(id, product_name, quantity, line_total)")
    .not("archived_at", "is", null)
    .in("status", ["enviado", "entregado"])
    .order("archived_at", { ascending: false })
    .limit(200)

  return (
    <div className="space-y-7">
      <div>
        <Link href="/admin/pedidos" className="mb-3 inline-flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground"><ArrowLeft className="size-3.5"/> Pedidos activos</Link>
        <p className="text-[0.62rem] tracking-[0.2em] uppercase text-gold">Historial</p>
        <h1 className="font-serif text-3xl font-light sm:text-4xl">Pedidos archivados</h1>
        <p className="mt-2 text-sm text-muted-foreground">Aquí aparecen los pedidos enviados o entregados que archivaste. Se conservan en la base de datos y no se eliminan.</p>
      </div>

      {error ? (
        <div className="border border-destructive/30 bg-destructive/5 p-5 text-sm text-destructive">No se pudo cargar el archivo. Comprueba que ejecutaste la migración de archivado.</div>
      ) : !orders?.length ? (
        <div className="border border-border/60 px-6 py-16 text-center">
          <Archive className="mx-auto size-9 text-muted-foreground/40"/>
          <h2 className="mt-4 font-serif text-2xl font-light">Todavía no hay pedidos archivados</h2>
          <p className="mt-2 text-sm text-muted-foreground">Cuando archives un pedido enviado o entregado, aparecerá aquí.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => (
            <article key={order.id} className="grid gap-4 border border-border/60 bg-background p-4 sm:grid-cols-[1fr_auto] sm:p-5">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-serif text-xl">{order.order_number}</h2>
                  <span className="border border-border/70 px-2 py-1 text-[0.62rem]">{order.status === "entregado" ? "Entregado" : "Enviado"} · Archivado</span>
                </div>
                <p className="mt-2 text-sm">{order.customer_name} · {order.customer_phone}</p>
                <p className="mt-1 text-xs text-muted-foreground">Pedido: {new Date(order.created_at).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Bogota" })}</p>
                <p className="mt-1 text-xs text-muted-foreground">Archivado: {order.archived_at ? new Date(order.archived_at).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Bogota" }) : "Fecha no disponible"}</p>
                <a href={`https://wa.me/${order.customer_phone.replace(/\D/g, "")}`} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-2 text-xs text-[#159b50] hover:underline"><MessageCircle className="size-3.5"/> Contactar cliente</a>
              </div>
              <div className="flex flex-col items-start gap-3 sm:items-end sm:text-right">
                <p className="text-[0.62rem] uppercase tracking-wide text-muted-foreground">Valor del pedido</p>
                <p className="font-serif text-2xl">{formatPrice(order.total)}</p>
                <p className="text-xs text-muted-foreground">Productos: {formatPrice(order.subtotal)}</p>
                <p className="text-xs text-muted-foreground">Envío: {order.shipping_cost === null ? "Sin cotizar" : formatPrice(order.shipping_cost)}</p>
                <UnarchiveOrderControl orderId={order.id}/>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}

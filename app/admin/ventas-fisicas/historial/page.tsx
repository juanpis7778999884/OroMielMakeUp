import { redirect } from "next/navigation"
import { Store, ReceiptText } from "lucide-react"
import Link from "next/link"
import { createClient } from "@/lib/supabase/server"
import { formatPrice } from "@/lib/format"
import { Button } from "@/components/ui/button"

export const revalidate = 0

export default async function PhysicalSalesHistoryPage() {
  const supabase = await createClient()
  const { data: allowed } = await supabase.rpc("admin_has_permission", { p_permission: "manage_orders" })
  if (!allowed) redirect("/admin")

  const { data: sales } = await supabase
    .from("pos_sales")
    .select("id,sale_number,customer_name,payment_method,subtotal,total,created_at,pos_sale_items(product_name,quantity,unit_price,line_total)")
    .order("created_at", { ascending: false })
    .limit(200)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-light">Historial de ventas físicas</h1>
          <p className="mt-1 text-sm text-muted-foreground">{sales?.length ?? 0} ventas recientes</p>
        </div>
        <Button render={<Link href="/admin/ventas-fisicas" />}>
          <Store className="size-4" /> Abrir caja
        </Button>
      </div>

      {!sales?.length ? (
        <div className="border border-border/30 p-12 text-center">
          <ReceiptText className="mx-auto size-9 text-muted-foreground/40" />
          <p className="mt-4 text-sm text-muted-foreground">Todavía no hay ventas físicas registradas.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {sales.map((sale) => (
            <section key={sale.id} className="border border-border/30 bg-card p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-medium">{sale.sale_number}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {new Date(sale.created_at).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Bogota" })}
                    {sale.customer_name ? " · " + sale.customer_name : " · Venta de mostrador"}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-medium tabular-nums">{formatPrice(Number(sale.total))}</p>
                  <p className="text-xs capitalize text-muted-foreground">{sale.payment_method}</p>
                </div>
              </div>
              <div className="mt-4 space-y-2 border-t border-border/30 pt-3">
                {(sale.pos_sale_items ?? []).map((item, index) => (
                  <div key={index} className="flex justify-between gap-3 text-sm">
                    <span className="text-muted-foreground">{item.quantity} × {item.product_name}</span>
                    <span className="tabular-nums">{formatPrice(Number(item.line_total))}</span>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}

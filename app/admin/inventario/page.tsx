import { AlertTriangle, Package, TrendingDown, History } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { InventoryAdjustment } from "@/components/admin/inventory-adjustment"

export const revalidate = 0

export default async function AdminInventoryPage() {
  const supabase = await createClient()
  const [{ data: products, error: productsError }, { data: movements }] = await Promise.all([
    supabase.from("products").select("id, name, stock, sku").order("stock", { ascending: true }),
    supabase.from("inventory_movements").select("id, quantity_change, stock_before, stock_after, movement_type, reason, created_at, products(name)").order("created_at", { ascending: false }).limit(30),
  ])

  const allProducts = products ?? []
  const lowStock = allProducts.filter(product => Number(product.stock) <= 5)
  const outOfStock = allProducts.filter(product => Number(product.stock) <= 0)
  const stockUnits = allProducts.reduce((sum, product) => sum + Number(product.stock ?? 0), 0)
  const date = (value: string) => new Date(value).toLocaleString("es-CO", { dateStyle: "short", timeStyle: "short", timeZone: "America/Bogota" })

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[0.65rem] uppercase tracking-[0.22em] text-muted-foreground">Control de existencias</p>
        <h1 className="mt-1 font-serif text-2xl font-light text-foreground">Inventario</h1>
        <p className="mt-1.5 text-sm font-light text-muted-foreground">Consulta existencias, detecta productos por agotarse y registra entradas o salidas.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="border border-border/40 p-4"><div className="flex items-center gap-2 text-xs text-muted-foreground"><Package className="size-4"/> Productos registrados</div><p className="mt-2 font-serif text-2xl">{allProducts.length}</p></div>
        <div className="border border-border/40 p-4"><div className="flex items-center gap-2 text-xs text-muted-foreground"><AlertTriangle className="size-4"/> Stock bajo (≤ 5)</div><p className="mt-2 font-serif text-2xl">{lowStock.length}</p></div>
        <div className="border border-border/40 p-4"><div className="flex items-center gap-2 text-xs text-muted-foreground"><TrendingDown className="size-4"/> Agotados</div><p className="mt-2 font-serif text-2xl">{outOfStock.length}</p></div>
      </div>

      <section className="space-y-3">
        <div><h2 className="font-serif text-lg">Existencias por producto</h2><p className="text-xs text-muted-foreground">Unidades disponibles en total: {stockUnits}</p></div>
        {productsError ? <p className="border border-destructive/30 p-4 text-sm text-destructive">No se pudo cargar el inventario. Ejecuta primero la migración de esta fase.</p> : (
          <div className="overflow-x-auto border border-border/40">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-secondary/50 text-xs text-muted-foreground"><tr><th className="p-3 font-normal">Producto</th><th className="p-3 font-normal">Existencias</th><th className="p-3 font-normal">Estado</th><th className="p-3 font-normal">Registrar entrada / salida</th></tr></thead>
              <tbody className="divide-y divide-border/30">
                {allProducts.map(product => <tr key={product.id}>
                  <td className="p-3"><p>{product.name}</p>{product.sku && <p className="text-xs text-muted-foreground">{product.sku}</p>}</td>
                  <td className="p-3 tabular-nums">{product.stock}</td>
                  <td className="p-3">{Number(product.stock) <= 0 ? <span className="text-destructive">Agotado</span> : Number(product.stock) <= 5 ? <span className="text-amber-700">Stock bajo</span> : <span className="text-emerald-700">Disponible</span>}</td>
                  <td className="p-3"><InventoryAdjustment productId={product.id}/></td>
                </tr>)}
                {!allProducts.length && <tr><td colSpan={4} className="p-8 text-center text-muted-foreground">No hay productos registrados.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <div className="flex items-center gap-2"><History className="size-4"/><h2 className="font-serif text-lg">Historial de movimientos</h2></div>
        <div className="overflow-x-auto border border-border/40">
          <table className="w-full min-w-[620px] text-left text-sm">
            <thead className="bg-secondary/50 text-xs text-muted-foreground"><tr><th className="p-3 font-normal">Fecha</th><th className="p-3 font-normal">Producto</th><th className="p-3 font-normal">Movimiento</th><th className="p-3 font-normal">Antes</th><th className="p-3 font-normal">Después</th><th className="p-3 font-normal">Motivo</th></tr></thead>
            <tbody className="divide-y divide-border/30">
              {(movements ?? []).map((movement: any) => <tr key={movement.id}>
                <td className="p-3 text-xs text-muted-foreground">{date(movement.created_at)}</td>
                <td className="p-3">{Array.isArray(movement.products) ? movement.products[0]?.name : movement.products?.name ?? "Producto eliminado"}</td>
                <td className="p-3"><span className={movement.quantity_change > 0 ? "text-emerald-700" : "text-destructive"}>{movement.quantity_change > 0 ? "+" : ""}{movement.quantity_change} · {movement.movement_type}</span></td>
                <td className="p-3 tabular-nums">{movement.stock_before}</td><td className="p-3 tabular-nums">{movement.stock_after}</td><td className="p-3 text-xs text-muted-foreground">{movement.reason}</td>
              </tr>)}
              {!movements?.length && <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">Aún no hay movimientos registrados. Los movimientos nuevos aparecerán aquí.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}

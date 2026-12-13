import Link from "next/link"
import type { ReactNode } from "react"
import { Search, Users, UserRoundCheck, Crown, UserPlus } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { formatPrice } from "@/lib/format"

export const revalidate = 0

export default async function AdminCustomersPage({ searchParams }: { searchParams: Promise<{ q?: string; segment?: string }> }) {
  const { q: searchQuery, segment: selectedSegment } = await searchParams
  const supabase = await createClient()
  const [{ data: customers, error }, { count: totalCount }] = await Promise.all([
    supabase.from("customers").select("id, full_name, phone, national_id, city, department, last_order_at, tags, orders(id,total,status,created_at)").order("last_order_at", { ascending: false, nullsFirst: false }).limit(1000),
    supabase.from("customers").select("id", { count: "exact", head: true }),
  ])
  const q = (searchQuery ?? "").trim().toLocaleLowerCase("es")
  const segment = selectedSegment ?? "todos"
  const enriched = (customers ?? []).map(customer => {
    const validOrders = (customer.orders ?? []).filter((order: any) => order.status !== "cancelado")
    const spent = validOrders.reduce((sum: number, order: any) => sum + Number(order.total ?? 0), 0)
    const orderedDates = validOrders.map((order: any) => order.created_at).sort()
    const last = orderedDates[orderedDates.length - 1] ?? customer.last_order_at
    const days = last ? Math.floor((Date.now() - new Date(last).getTime()) / 86400000) : 99999
    const group = validOrders.length >= 5 ? "frecuente" : validOrders.length >= 2 ? "recurrente" : days > 90 ? "inactivo" : "nuevo"
    return { ...customer, orderCount: validOrders.length, spent, group, last }
  }).filter(customer => {
    const matches = !q || [customer.full_name, customer.phone, customer.national_id, customer.city, customer.department].some(value => String(value ?? "").toLocaleLowerCase("es").includes(q))
    return matches && (segment === "todos" || customer.group === segment)
  }).sort((a,b) => b.spent - a.spent)

  const repeat = enriched.filter(c => c.orderCount >= 2).length
  const highValue = enriched.filter(c => c.spent >= 500000).length
  const newCustomers = enriched.filter(c => c.orderCount <= 1).length

  return <div className="space-y-7">
    <div><p className="text-[0.62rem] uppercase tracking-[0.2em] text-gold">Relación con clientes</p><h1 className="font-serif text-3xl font-light sm:text-4xl">CRM · Clientes</h1><p className="mt-2 text-sm text-muted-foreground">Perfiles, compras, segmentación y seguimiento comercial.</p></div>
    {error ? <div className="border border-destructive/30 p-5 text-sm text-destructive">No se pudo cargar el CRM. Comprueba que ejecutaste la migración de clientes.</div> : <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric icon={<Users className="size-4"/>} label="Clientes registrados" value={totalCount ?? 0}/>
        <Metric icon={<UserRoundCheck className="size-4"/>} label="Clientes recurrentes" value={repeat}/>
        <Metric icon={<Crown className="size-4"/>} label="Alto valor (≥ $500.000)" value={highValue}/>
        <Metric icon={<UserPlus className="size-4"/>} label="Una compra o menos" value={newCustomers}/>
      </div>
      <form action="/admin/clientes#resultados" className="flex flex-wrap gap-2 border border-border/50 p-3">
        <div className="flex min-w-[220px] flex-1 items-center gap-2 border border-border px-3"><Search className="size-4 text-muted-foreground"/><input name="q" defaultValue={searchQuery} placeholder="Buscar nombre, cédula, teléfono o ciudad..." className="h-10 w-full bg-transparent text-sm outline-none"/></div>
        <select name="segment" defaultValue={segment} className="h-10 border border-border bg-background px-3 text-sm"><option value="todos">Todos los segmentos</option><option value="nuevo">Nuevos</option><option value="recurrente">Recurrentes</option><option value="frecuente">Frecuentes</option><option value="inactivo">Inactivos (+90 días)</option></select>
        <button className="h-10 bg-foreground px-4 text-xs text-background">Filtrar</button>
      </form>
      <div id="resultados" className="scroll-mt-24 flex items-center justify-between"><h2 className="font-serif text-xl">Directorio de clientes</h2><span className="text-xs text-muted-foreground">{enriched.length} resultados</span></div>
      <div className="overflow-x-auto border border-border/50"><table className="w-full min-w-[820px] text-left text-sm">
        <thead className="bg-secondary/40 text-xs text-muted-foreground"><tr><th className="p-3 font-normal">Cliente</th><th className="p-3 font-normal">Ubicación</th><th className="p-3 font-normal">Pedidos</th><th className="p-3 font-normal">Total comprado</th><th className="p-3 font-normal">Última compra</th><th className="p-3 font-normal">Segmento</th><th className="p-3"/></tr></thead>
        <tbody className="divide-y divide-border/30">{enriched.map(customer=><tr key={customer.id} className="hover:bg-secondary/20">
          <td className="p-3"><p className="font-medium">{customer.full_name}</p><p className="text-xs text-muted-foreground">{customer.phone}</p>{customer.national_id && <p className="text-xs text-muted-foreground">C.C. {customer.national_id}</p>}{customer.tags?.length>0&&<p className="mt-1 text-[0.65rem] text-gold">{customer.tags.join(" · ")}</p>}</td>
          <td className="p-3 text-xs text-muted-foreground">{[customer.city,customer.department].filter(Boolean).join(", ")||"Sin ubicación"}</td>
          <td className="p-3 tabular-nums">{customer.orderCount}</td><td className="p-3 tabular-nums">{formatPrice(customer.spent)}</td>
          <td className="p-3 text-xs text-muted-foreground">{customer.last?new Date(customer.last).toLocaleDateString("es-CO",{timeZone:"America/Bogota"}):"Sin compras"}</td>
          <td className="p-3"><span className="border border-border/60 px-2 py-1 text-[0.65rem] capitalize">{customer.group}</span></td>
          <td className="p-3"><Link href={"/admin/clientes/"+customer.id} className="text-xs underline underline-offset-4">Ver perfil</Link></td>
        </tr>)}{!enriched.length&&<tr><td colSpan={7} className="p-10 text-center text-muted-foreground">No hay clientes que coincidan con la búsqueda.</td></tr>}</tbody>
      </table></div>
    </>}
  </div>
}
function Metric({icon,label,value}:{icon:ReactNode;label:string;value:number}) { return <div className="border border-border/50 p-4"><div className="flex items-center gap-2 text-xs text-muted-foreground">{icon}{label}</div><p className="mt-2 font-serif text-3xl">{value}</p></div> }

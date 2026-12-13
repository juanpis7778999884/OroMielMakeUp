import Link from "next/link"
import type { ReactNode } from "react"
import { redirect } from "next/navigation"
import { ArrowLeft, ShoppingBag, Store, Wallet } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { formatPrice } from "@/lib/format"

export const revalidate = 0

export default async function AdminSalesPage() {
  const supabase = await createClient()
  const { data: allowed } = await supabase.rpc("admin_has_permission", { p_permission: "manage_orders" })
  if (!allowed) redirect("/admin")
  const since = new Date(Date.now() - 30 * 86400000).toISOString()
  const [{data:orders},{data:physical}] = await Promise.all([
    supabase.from("orders").select("id,order_number,customer_name,status,payment_method,payment_status,total,created_at").gte("created_at",since).neq("status","cancelado").order("created_at",{ascending:false}).limit(500),
    supabase.from("pos_sales").select("id,sale_number,customer_name,payment_method,total,created_at").gte("created_at",since).order("created_at",{ascending:false}).limit(500)
  ])
  const online = orders ?? []
  const inPerson = physical ?? []
  const onlinePaid = online.filter(x=>x.payment_status==="verificado").reduce((a,x)=>a+Number(x.total||0),0)
  const onlinePending = online.filter(x=>["pendiente","reportado"].includes(x.payment_status)).reduce((a,x)=>a+Number(x.total||0),0)
  const physicalTotal = inPerson.reduce((a,x)=>a+Number(x.total||0),0)
  const transactions = [
    ...online.map(x=>({...x,channel:"Pedido web",number:x.order_number,customer:x.customer_name,method:x.payment_method||"Por definir",paid:x.payment_status==="verificado"})),
    ...inPerson.map(x=>({...x,channel:"Venta física",number:x.sale_number,customer:x.customer_name||"Venta de mostrador",method:x.payment_method,paid:true}))
  ].sort((a,b)=>new Date(b.created_at).getTime()-new Date(a.created_at).getTime())
  return <div className="space-y-7">
    <div><Link href="/admin" className="mb-3 inline-flex items-center gap-2 text-xs text-muted-foreground"><ArrowLeft className="size-3.5"/> Dashboard</Link><p className="text-[0.62rem] uppercase tracking-[0.2em] text-gold">Administración financiera</p><h1 className="font-serif text-3xl font-light">Ventas</h1><p className="mt-1 text-sm text-muted-foreground">Resumen unificado de tienda virtual y punto de venta · últimos 30 días.</p></div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Metric title="Ingresos físicos" value={physicalTotal} detail={inPerson.length+" ventas"} icon={<Store className="size-4"/>}/>
      <Metric title="Ingresos virtuales verificados" value={onlinePaid} detail={online.filter(x=>x.payment_status==="verificado").length+" pedidos pagados"} icon={<ShoppingBag className="size-4"/>}/>
      <Metric title="Ingresos confirmados" value={physicalTotal+onlinePaid} detail="Físico + virtual verificado" icon={<Wallet className="size-4"/>}/>
      <Metric title="Pendiente por cobrar" value={onlinePending} detail={online.filter(x=>["pendiente","reportado"].includes(x.payment_status)).length+" pedidos" } icon={<Wallet className="size-4"/>}/>
    </div>
    <section className="overflow-hidden border border-border/50 bg-background">
      <div className="border-b border-border/50 px-4 py-4"><h2 className="font-serif text-xl">Movimientos recientes</h2><p className="mt-1 text-xs text-muted-foreground">{transactions.length} operaciones consultadas</p></div>
      {transactions.length ? <div className="divide-y divide-border/40">{transactions.map(x=><div key={x.id} className="grid gap-2 px-4 py-4 sm:grid-cols-[1.1fr_1fr_1fr_auto] sm:items-center">
        <div><p className="text-sm font-medium">{x.number}</p><p className="text-xs text-muted-foreground">{x.channel}</p></div>
        <div><p className="text-sm">{x.customer}</p><p className="text-xs text-muted-foreground">{new Date(x.created_at).toLocaleString("es-CO",{dateStyle:"medium",timeStyle:"short",timeZone:"America/Bogota"})}</p></div>
        <div><p className="text-sm capitalize">{x.method}</p><p className="text-xs text-muted-foreground">{x.channel==="Venta física"?"Registrada":(x.paid?"Pago verificado":"Pago pendiente")}</p></div>
        <p className="text-right text-sm tabular-nums">{formatPrice(Number(x.total))}</p>
      </div>)}</div> : <p className="p-12 text-center text-sm text-muted-foreground">Todavía no hay ventas en este periodo.</p>}
    </section>
    <div className="flex flex-wrap gap-3 text-xs"><Link className="underline underline-offset-4" href="/admin/ventas-fisicas/historial">Historial POS</Link><Link className="underline underline-offset-4" href="/admin/pedidos">Gestionar pedidos</Link><Link className="underline underline-offset-4" href="/admin/cierre-caja">Cierre de caja</Link></div>
  </div>
}
function Metric({title,value,detail,icon}:{title:string;value:number;detail:string;icon:ReactNode}) {
  return <div className="border border-border/50 bg-background p-4"><div className="flex items-center justify-between text-muted-foreground"><p className="text-xs">{title}</p>{icon}</div><p className="mt-2 font-serif text-2xl">{formatPrice(value)}</p><p className="mt-1 text-[0.68rem] text-muted-foreground">{detail}</p></div>
}

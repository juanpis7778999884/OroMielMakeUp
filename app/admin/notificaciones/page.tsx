import Link from "next/link"
import { Bell, Package, ShoppingBag, Users, AlertTriangle, CheckCircle2 } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { NotificationReadButton } from "@/components/admin/notification-read-button"

export const revalidate = 0

const iconByType: Record<string, typeof Bell> = {
  new_order: ShoppingBag, low_stock: Package, pending_order: AlertTriangle,
  inactive_customer: Users, system: Bell,
}
const labelByType: Record<string,string> = {
  new_order:"Pedido nuevo",low_stock:"Inventario",pending_order:"Seguimiento de pedido",
  inactive_customer:"CRM · Cliente inactivo",system:"Sistema",
}

export default async function AdminNotificationsPage() {
  const supabase = await createClient()
  const { error: generationError } = await supabase.rpc("admin_generate_automation_notifications")
  const [{ data: notifications, error }, { count: unread }] = await Promise.all([
    supabase.from("admin_notifications").select("*").order("created_at",{ascending:false}).limit(100),
    supabase.from("admin_notifications").select("id",{count:"exact",head:true}).is("read_at",null),
  ])
  const date = (value:string) => new Date(value).toLocaleString("es-CO",{dateStyle:"medium",timeStyle:"short",timeZone:"America/Bogota"})

  return <div className="space-y-7">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><p className="text-[0.65rem] uppercase tracking-[0.2em] text-muted-foreground">Centro de control</p><h1 className="mt-1 font-serif text-3xl font-light">Notificaciones</h1><p className="mt-2 text-sm text-muted-foreground">Alertas automáticas de pedidos, existencias y clientes.</p></div>
      <div className="border border-border px-4 py-3 text-sm"><span className="font-medium tabular-nums">{unread ?? 0}</span><span className="ml-2 text-muted-foreground">sin leer</span></div>
    </div>
    {generationError && <p className="border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-800">No se pudieron generar los recordatorios automáticos. Comprueba que ejecutaste la migración de automatizaciones.</p>}
    {error ? <p className="border border-destructive/30 p-4 text-sm text-destructive">No se pudieron cargar las notificaciones.</p> : !notifications?.length ? <div className="border border-border/60 p-12 text-center"><CheckCircle2 className="mx-auto size-8 text-emerald-700"/><h2 className="mt-3 font-serif text-xl">Todo está al día</h2><p className="mt-1 text-sm text-muted-foreground">Cuando ocurra algo importante aparecerá aquí.</p></div> :
      <div className="divide-y divide-border/50 border border-border/50">
        {notifications.map((item:any)=>{
          const Icon=iconByType[item.notification_type] ?? Bell
          const href=item.entity_type==="order"?"/admin/pedidos":item.entity_type==="customer"?"/admin/clientes":item.entity_type==="product"?"/admin/inventario":null
          return <article key={item.id} className={`flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between ${item.read_at?"opacity-65":"bg-secondary/20"}`}>
            <div className="flex min-w-0 gap-3"><div className="mt-1 rounded-full bg-secondary p-2"><Icon className="size-4"/></div><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className="text-[0.62rem] uppercase tracking-wide text-muted-foreground">{labelByType[item.notification_type] ?? item.notification_type}</span>{!item.read_at && <span className="size-1.5 rounded-full bg-amber-600"/>}</div><h2 className="mt-1 text-sm font-medium">{item.title}</h2><p className="mt-1 text-sm text-muted-foreground">{item.message}</p><p className="mt-2 text-[0.68rem] text-muted-foreground">{date(item.created_at)} {href && <>· <Link className="underline underline-offset-2" href={href}>Abrir módulo</Link></>}</p></div></div>
            <NotificationReadButton id={item.id} readAt={item.read_at}/>
          </article>
        })}
      </div>}
    <p className="text-xs text-muted-foreground">Los pedidos nuevos y el stock bajo generan alertas al instante. Los recordatorios de pedidos detenidos y clientes inactivos se calculan al abrir este centro.</p>
  </div>
}

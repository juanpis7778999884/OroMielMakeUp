import { Activity, ShieldCheck } from "lucide-react"
import { createClient } from "@/lib/supabase/server"

export const revalidate = 0

const labels:Record<string,string>={products:"Producto",orders:"Pedido",customers:"Cliente"}
const actionLabels:Record<string,string>={product_updated:"Producto modificado",order_updated:"Pedido modificado",customer_updated:"Cliente modificado",created:"Registro creado"}

export default async function AdminAuditPage() {
  const supabase=await createClient()
  const [{data:logs,error},{count}] = await Promise.all([
    supabase.from("admin_audit_logs").select("id,actor_id,entity_type,entity_id,action,before_data,after_data,created_at").order("created_at",{ascending:false}).limit(100),
    supabase.from("admin_audit_logs").select("id",{count:"exact",head:true}),
  ])
  const date=(value:string)=>new Date(value).toLocaleString("es-CO",{dateStyle:"medium",timeStyle:"short",timeZone:"America/Bogota"})
  return <div className="space-y-7">
    <div><p className="text-[0.65rem] uppercase tracking-[0.2em] text-muted-foreground">Seguridad y trazabilidad</p><h1 className="mt-1 font-serif text-3xl font-light">Auditoría</h1><p className="mt-2 text-sm text-muted-foreground">Historial de cambios importantes realizados en la tienda.</p></div>
    <div className="grid gap-3 sm:grid-cols-2"><div className="border border-border/50 p-4"><div className="flex items-center gap-2 text-xs text-muted-foreground"><Activity className="size-4"/> Eventos registrados</div><p className="mt-2 font-serif text-2xl tabular-nums">{count ?? 0}</p></div><div className="border border-border/50 p-4"><div className="flex items-center gap-2 text-xs text-muted-foreground"><ShieldCheck className="size-4"/> Cobertura</div><p className="mt-2 text-sm">Precios, existencias, datos de pedidos y perfiles CRM.</p></div></div>
    {error ? <p className="border border-destructive/30 p-4 text-sm text-destructive">No se pudo consultar la auditoría. Puede que tu rol no tenga permiso de lectura.</p> : !logs?.length ? <div className="border border-border/50 p-12 text-center text-sm text-muted-foreground">Todavía no hay cambios registrados. Las próximas modificaciones aparecerán aquí.</div> :
      <div className="space-y-3">{logs.map((log:any)=><article key={log.id} className="border border-border/50 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-sm font-medium">{actionLabels[log.action] ?? log.action} · {labels[log.entity_type] ?? log.entity_type}</p><p className="mt-1 break-all text-[0.68rem] text-muted-foreground">Registro: {log.entity_id ?? "—"} · Usuario: {log.actor_id ?? "Sistema"}</p></div><time className="text-[0.68rem] text-muted-foreground">{date(log.created_at)}</time></div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="min-w-0"><p className="mb-1 text-[0.62rem] uppercase tracking-wide text-muted-foreground">Antes</p><pre className="overflow-x-auto bg-secondary/40 p-3 text-[0.68rem]">{log.before_data?JSON.stringify(log.before_data,null,2):"—"}</pre></div>
          <div className="min-w-0"><p className="mb-1 text-[0.62rem] uppercase tracking-wide text-muted-foreground">Después</p><pre className="overflow-x-auto bg-secondary/40 p-3 text-[0.68rem]">{log.after_data?JSON.stringify(log.after_data,null,2):"—"}</pre></div>
        </div>
      </article>)}</div>}
  </div>
}

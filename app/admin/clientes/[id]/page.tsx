import Link from "next/link"
import type { ReactNode } from "react"
import { ArrowLeft, MapPin, Phone, ShoppingBag, Wallet, CalendarDays } from "lucide-react"
import { notFound } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { formatPrice } from "@/lib/format"
import { CustomerProfileEditor } from "@/components/admin/customer-profile-editor"

export const revalidate = 0

export default async function CustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const [{ data: customer }, { data: orders, error }] = await Promise.all([
    supabase.from("customers").select("*").eq("id", id).single(),
    supabase.from("orders").select("id, order_number, status, created_at, subtotal, shipping_cost, total, delivery_method, city, department, address, payment_method, payment_status, order_items(id,product_name,quantity,unit_price,line_total)").eq("customer_id", id).order("created_at", { ascending: false }).limit(200),
  ])
  if (!customer) notFound()
  const valid = (orders ?? []).filter(order=>order.status!=="cancelado")
  const spent = valid.reduce((sum,order)=>sum+Number(order.total??0),0)
  const avg = valid.length ? spent/valid.length : 0
  const whatsapp = customer.phone.replace(/\D/g,"")

  return <div className="space-y-7">
    <Link href="/admin/clientes" className="inline-flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground"><ArrowLeft className="size-3.5"/> Volver al CRM</Link>
    <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-[0.62rem] uppercase tracking-[0.2em] text-gold">Perfil 360°</p><h1 className="mt-1 font-serif text-3xl font-light">{customer.full_name}</h1><div className="mt-3 flex flex-wrap gap-4 text-xs text-muted-foreground"><span className="inline-flex items-center gap-1"><Phone className="size-3.5"/>{customer.phone}</span>{customer.national_id && <span className="text-xs">C.C. {customer.national_id}</span>}<span className="inline-flex items-center gap-1"><MapPin className="size-3.5"/>{[customer.city,customer.department].filter(Boolean).join(", ")}</span></div></div><a href={"https://wa.me/"+whatsapp} target="_blank" rel="noreferrer" className="border border-border px-4 py-2 text-xs">Contactar por WhatsApp</a></div>
    <div className="grid gap-3 sm:grid-cols-3"><Metric icon={<ShoppingBag className="size-4"/>} label="Pedidos válidos" value={String(valid.length)}/><Metric icon={<Wallet className="size-4"/>} label="Valor histórico" value={formatPrice(spent)}/><Metric icon={<CalendarDays className="size-4"/>} label="Ticket promedio" value={formatPrice(avg)}/></div>
    <div className="grid gap-6 xl:grid-cols-[1fr_0.8fr]">
      <section className="space-y-3"><h2 className="font-serif text-xl">Historial de compras</h2>{error?<p className="text-sm text-destructive">No se pudo cargar el historial.</p>:<div className="space-y-3">{(orders??[]).map(order=><article key={order.id} className="border border-border/50 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-medium">{order.order_number}</p><p className="mt-1 text-xs text-muted-foreground">{new Date(order.created_at).toLocaleString("es-CO",{dateStyle:"medium",timeStyle:"short",timeZone:"America/Bogota"})}</p></div><div className="text-right"><p className="font-serif text-xl">{formatPrice(order.total)}</p><p className="text-xs capitalize text-muted-foreground">{order.status}</p></div></div>
        <div className="mt-3 space-y-1 border-t border-border/30 pt-3">{order.order_items?.map((item:any)=><div key={item.id} className="flex justify-between gap-3 text-xs"><span className="text-muted-foreground">{item.product_name} × {item.quantity}</span><span>{formatPrice(item.line_total)}</span></div>)}</div>
        <p className="mt-3 text-[0.68rem] text-muted-foreground">{order.address} · {[order.city,order.department].filter(Boolean).join(", ")}</p>
      </article>)}{!orders?.length&&<div className="border border-border/50 p-8 text-center text-sm text-muted-foreground">Este cliente todavía no tiene pedidos relacionados.</div>}</div>}</section>
      <aside className="space-y-5"><section className="space-y-3"><h2 className="font-serif text-xl">Información de contacto</h2><div className="border border-border/50 p-4 text-sm space-y-2"><p>{customer.phone}</p>{customer.email&&<p>{customer.email}</p>}<p>{customer.address??"Sin dirección registrada"}</p><p className="text-muted-foreground">{[customer.neighborhood,customer.city,customer.department].filter(Boolean).join(", ")}</p><p className="pt-2 text-xs text-muted-foreground">Cliente desde {new Date(customer.created_at).toLocaleDateString("es-CO",{timeZone:"America/Bogota"})}</p></div></section><section className="space-y-3"><h2 className="font-serif text-xl">Seguimiento comercial</h2><CustomerProfileEditor customerId={customer.id} initialNationalId={customer.national_id ?? ""} initialNotes={customer.notes} initialTags={customer.tags??[]}/></section></aside>
    </div>
  </div>
}
function Metric({icon,label,value}:{icon:ReactNode;label:string;value:string}){return <div className="border border-border/50 p-4"><div className="flex items-center gap-2 text-xs text-muted-foreground">{icon}{label}</div><p className="mt-2 font-serif text-2xl">{value}</p></div>}

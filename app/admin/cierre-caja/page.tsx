import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { CashClosingPanel } from "@/components/admin/cash-closing-panel"

export const revalidate = 0

function dateInBogota() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date())
}

export default async function CashClosingPage() {
  const supabase = await createClient()
  const { data: allowed } = await supabase.rpc("admin_has_permission", { p_permission: "manage_orders" })
  if (!allowed) redirect("/admin")

  const date = dateInBogota()
  const start = new Date(date + "T05:00:00.000Z").toISOString()
  const end = new Date(Date.parse(start) + 86400000).toISOString()
  const [{ data: physical }, { data: virtual }, { data: closures }, { data: existing }, { data: movements }] = await Promise.all([
    supabase.from("pos_sales").select("total,payment_method").gte("created_at", start).lt("created_at", end),
    supabase.from("orders").select("total,payment_status,payment_method,status").gte("created_at", start).lt("created_at", end).neq("status", "cancelado"),
    supabase.from("pos_cash_closures").select("*").order("business_date", { ascending: false }).limit(30),
    supabase.from("pos_cash_closures").select("id").eq("business_date", date).maybeSingle(),
    supabase.from("pos_cash_movements").select("id,business_date,movement_type,category,description,amount,payment_method,created_at").eq("business_date",date).order("created_at",{ascending:false}),
  ])

  const physicalRows = physical ?? []
  const virtualRows = virtual ?? []
  const totals = {
    physical: physicalRows.reduce((sum, row) => sum + Number(row.total || 0), 0),
    virtualVerified: virtualRows.filter(row => row.payment_status === "verificado").reduce((sum, row) => sum + Number(row.total || 0), 0),
    virtualPending: virtualRows.filter(row => ["pendiente", "reportado"].includes(row.payment_status)).reduce((sum, row) => sum + Number(row.total || 0), 0),
    virtualCash: virtualRows.filter(row => row.payment_status === "verificado" && row.payment_method === "efectivo").reduce((sum,row)=>sum+Number(row.total||0),0),
    cashExpenses: (movements ?? []).filter(row=>row.movement_type==="gasto" && row.payment_method==="efectivo").reduce((sum,row)=>sum+Number(row.amount||0),0),
    cashIncome: (movements ?? []).filter(row=>row.movement_type==="ingreso" && row.payment_method==="efectivo").reduce((sum,row)=>sum+Number(row.amount||0),0),
    cash: physicalRows.filter(row => row.payment_method === "efectivo").reduce((sum, row) => sum + Number(row.total || 0), 0),
    transfer: physicalRows.filter(row => row.payment_method === "transferencia").reduce((sum, row) => sum + Number(row.total || 0), 0),
    card: physicalRows.filter(row => row.payment_method === "datáfono").reduce((sum, row) => sum + Number(row.total || 0), 0),
  }

  return <div className="space-y-6">
    <div><p className="text-[0.62rem] uppercase tracking-[0.2em] text-gold">Administración financiera</p><h1 className="font-serif text-3xl font-light">Cierre de caja</h1><p className="mt-1 text-sm text-muted-foreground">Cada fecha inicia una jornada nueva. Los cierres anteriores permanecen en el historial.</p></div>
    <CashClosingPanel date={date} totals={totals} closures={(closures ?? []) as never[]} alreadyClosed={!!existing} cashMovements={(movements ?? []) as never[]} openingBaseDefault={Number((closures ?? []).find(row => row.business_date < date)?.counted_cash ?? 0)}/>
  </div>
}

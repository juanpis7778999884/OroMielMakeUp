"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { formatPrice } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

type Totals = {
  physical: number
  virtualVerified: number
  virtualPending: number
  cash: number
  transfer: number
  card: number
  virtualCash: number
  cashExpenses: number
  cashIncome: number
}
type Closure = {
  id: string
  business_date: string
  closed_by_name: string
  opening_base: number
  physical_sales_total: number
  virtual_verified_total: number
  virtual_pending_total: number
  physical_cash_total: number
  physical_transfer_total: number
  physical_card_total: number
  expected_cash: number
  counted_cash: number
  cash_difference: number
  cash_expenses?: number | null
  cash_income?: number | null
  notes: string | null
  created_at: string
}
type CashMovement = { id:string; movement_type:string; category:string; description:string; amount:number; payment_method:string; created_at:string }

function money(value: number) { return formatPrice(Number(value || 0)) }

export function CashClosingPanel({ date, totals, closures, alreadyClosed, cashMovements, openingBaseDefault }: {
  date: string
  totals: Totals
  closures: Closure[]
  alreadyClosed: boolean
  cashMovements: CashMovement[]
  openingBaseDefault: number
}) {
  const router = useRouter()
  const [name, setName] = useState("")
  const [base, setBase] = useState(openingBaseDefault > 0 ? String(openingBaseDefault) : "")
  const [counted, setCounted] = useState("")
  const [notes, setNotes] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState(false)
  const [movementType, setMovementType] = useState("gasto")
  const [movementCategory, setMovementCategory] = useState("Otros")
  const [movementDescription, setMovementDescription] = useState("")
  const [movementAmount, setMovementAmount] = useState("")
  const [movementMethod, setMovementMethod] = useState("efectivo")
  const [movementBusy, setMovementBusy] = useState(false)
  const [movementError, setMovementError] = useState("")
  const expected = Number(base || 0) + totals.cash + totals.virtualCash + totals.cashIncome - totals.cashExpenses
  const difference = Number(counted || 0) - expected
  const totalSales = totals.physical + totals.virtualVerified

  async function addMovement() {
    setMovementError("")
    if (movementCategory.trim().length < 2 || movementDescription.trim().length < 3 || !Number.isFinite(Number(movementAmount)) || Number(movementAmount) <= 0) { setMovementError("Completa categoría, descripción y valor."); return }
    setMovementBusy(true)
    try {
      const response = await fetch("/api/admin/cierre-caja/movimientos",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({businessDate:date,movementType,category:movementCategory,description:movementDescription,amount:Number(movementAmount),paymentMethod:movementMethod})})
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "No se pudo registrar el movimiento.")
      setMovementDescription(""); setMovementAmount(""); router.refresh()
    } catch(e) { setMovementError(e instanceof Error ? e.message : "Error al registrar.") }
    finally { setMovementBusy(false) }
  }

  async function closeRegister() {
    setError("")
    if (name.trim().length < 2 || base.trim() === "" || !Number.isFinite(Number(base)) || Number(base) < 0 ||
        counted.trim() === "" || !Number.isFinite(Number(counted)) || Number(counted) < 0) {
      setError("Escribe el nombre, la base inicial y el efectivo contado para continuar.")
      return
    }
    setBusy(true)
    try {
      const response = await fetch("/api/admin/cierre-caja", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ businessDate: date, closedByName: name, openingBase: Number(base), countedCash: Number(counted), notes }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "No se pudo guardar el cierre.")
      setSuccess(true)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ocurrió un error.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-7">
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric title="Ventas físicas" value={money(totals.physical)} detail="Solo esta jornada"/>
        <Metric title="Ventas virtuales verificadas" value={money(totals.virtualVerified)} detail="Pagos confirmados hoy"/>
        <Metric title="Total de ventas" value={money(totalSales)} detail="Físicas + virtuales verificadas"/>
        <Metric title="Virtuales pendientes" value={money(totals.virtualPending)} detail="No suman al ingreso confirmado"/>
      </section>

      <Card>
        <CardHeader><CardTitle className="font-serif text-lg font-normal">Desglose de ventas físicas de hoy</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <Breakdown label="Ventas en efectivo" value={money(totals.cash)}/>
          <Breakdown label="Transferencias" value={money(totals.transfer)}/>
          <Breakdown label="Datáfono" value={money(totals.card)}/>
          <Breakdown label="Pedidos virtuales en efectivo verificados" value={money(totals.virtualCash)}/>
          <Breakdown label="Gastos en efectivo" value={money(totals.cashExpenses)}/>
          <Breakdown label="Ingresos adicionales en efectivo" value={money(totals.cashIncome)}/>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="font-serif text-lg font-normal">Movimientos de caja · {date}</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {alreadyClosed ? <p className="text-sm text-muted-foreground">La caja está cerrada; no se admiten nuevos movimientos.</p> : <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
            <select value={movementType} onChange={e=>setMovementType(e.target.value)} className="min-h-10 border border-border bg-background px-2 text-sm"><option value="gasto">Gasto / salida</option><option value="ingreso">Ingreso adicional</option></select>
            <input value={movementCategory} onChange={e=>setMovementCategory(e.target.value)} maxLength={80} placeholder="Categoría" className="min-h-10 border border-border bg-background px-3 text-sm"/>
            <input value={movementDescription} onChange={e=>setMovementDescription(e.target.value)} maxLength={300} placeholder="Descripción / motivo" className="min-h-10 border border-border bg-background px-3 text-sm"/>
            <input type="number" min="1" value={movementAmount} onChange={e=>setMovementAmount(e.target.value)} placeholder="Valor COP" className="min-h-10 border border-border bg-background px-3 text-sm"/>
            <div className="flex gap-2"><select value={movementMethod} onChange={e=>setMovementMethod(e.target.value)} className="min-h-10 min-w-0 flex-1 border border-border bg-background px-2 text-xs"><option value="efectivo">Efectivo</option><option value="transferencia">Transferencia</option></select><Button onClick={addMovement} disabled={movementBusy}>{movementBusy?"...":"Registrar"}</Button></div>
          </div>}
          {movementError&&<p className="text-sm text-destructive">{movementError}</p>}
          <div className="space-y-2">{cashMovements.map(m=><div key={m.id} className="flex flex-wrap justify-between gap-2 border-t border-border/30 pt-2 text-sm"><span>{m.movement_type==="gasto"?"Salida":"Ingreso"} · {m.category} — <span className="text-muted-foreground">{m.description}</span></span><span className={m.movement_type==="gasto"?"text-destructive":"text-emerald-700"}>{m.movement_type==="gasto"?"−":"+"}{money(Number(m.amount))} · {m.payment_method}</span></div>)}{!cashMovements.length&&<p className="text-xs text-muted-foreground">Sin movimientos adicionales en esta jornada.</p>}</div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="font-serif text-lg font-normal">Cierre de caja · {date}</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {alreadyClosed ? (
            <p className="border border-border/50 bg-secondary/30 p-4 text-sm">La jornada ya fue cerrada. Los movimientos de esta fecha quedan en el historial y la próxima fecha comienza con sus propios totales diarios.</p>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-3">
                <label className="space-y-1.5 text-xs text-muted-foreground">Nombre de quien realiza el cierre
                  <input value={name} onChange={e => setName(e.target.value)} maxLength={100} placeholder="Nombre completo" className="w-full border border-border bg-background px-3 py-2.5 text-sm text-foreground"/>
                </label>
                <label className="space-y-1.5 text-xs text-muted-foreground">Base con la que inició el día (COP)
                  <input type="number" min="0" step="1" value={base} onChange={e => setBase(e.target.value)} placeholder="Ej. 100000" className="w-full border border-border bg-background px-3 py-2.5 text-sm text-foreground"/>
                </label>
                <label className="space-y-1.5 text-xs text-muted-foreground">Efectivo total contado al cierre (COP)
                  <input type="number" min="0" step="1" value={counted} onChange={e => setCounted(e.target.value)} placeholder="Ej. 350000" className="w-full border border-border bg-background px-3 py-2.5 text-sm text-foreground"/>
                </label>
              </div>
              <div className="rounded-sm bg-secondary/40 p-4 text-sm">
                <div className="flex justify-between gap-3"><span className="text-muted-foreground">Base inicial</span><strong>{money(Number(base || 0))}</strong></div>
                <div className="mt-2 flex justify-between gap-3"><span className="text-muted-foreground">Ventas físicas en efectivo</span><strong>{money(totals.cash)}</strong></div>
                <div className="mt-2 flex justify-between gap-3"><span className="text-muted-foreground">Pedidos virtuales en efectivo verificados</span><strong>{money(totals.virtualCash)}</strong></div>
                <div className="mt-2 flex justify-between gap-3"><span className="text-muted-foreground">Ingresos adicionales − gastos</span><strong>{money(totals.cashIncome-totals.cashExpenses)}</strong></div>
                <div className="mt-2 flex justify-between gap-3 border-t border-border/50 pt-2"><span className="text-muted-foreground">Efectivo esperado</span><strong>{money(expected)}</strong></div>
                <div className="mt-2 flex justify-between gap-3"><span className="text-muted-foreground">Diferencia (contado − esperado)</span><strong className={counted && difference !== 0 ? difference > 0 ? "text-emerald-700" : "text-destructive" : ""}>{counted ? money(difference) : "—"}</strong></div>
              </div>
              <label className="block space-y-1.5 text-xs text-muted-foreground">Observaciones (opcional)
                <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={3} maxLength={1000} placeholder="Novedades, faltantes, sobrantes..." className="w-full border border-border bg-background px-3 py-2.5 text-sm text-foreground"/>
              </label>
              {error && <p className="text-sm text-destructive">{error}</p>}
              {success && <p className="text-sm text-emerald-700">Cierre guardado correctamente.</p>}
              <Button onClick={closeRegister} disabled={busy}>{busy ? "Guardando..." : "Guardar cierre de caja"}</Button>
              <p className="text-xs text-muted-foreground">El efectivo esperado incluye base inicial, ventas en efectivo, pedidos virtuales verificados en efectivo e ingresos, menos gastos. Transferencias y datáfono no se suman al efectivo físico.</p>
            </>
          )}
        </CardContent>
      </Card>

      <section className="space-y-3">
        <div><h2 className="font-serif text-xl">Historial de cierres</h2><p className="text-xs text-muted-foreground">Los registros anteriores no se borran ni se reinician.</p></div>
        {!closures.length ? <p className="border border-border/40 p-8 text-center text-sm text-muted-foreground">Todavía no hay cierres guardados.</p> :
          <div className="space-y-3">{closures.map(item => (
            <Card key={item.id}><CardContent className="grid gap-3 p-4 sm:grid-cols-4">
              <div><p className="text-xs text-muted-foreground">Fecha</p><p className="font-medium">{item.business_date}</p><p className="text-xs text-muted-foreground">{item.closed_by_name}</p></div>
              <div><p className="text-xs text-muted-foreground">Ventas físicas</p><p>{money(Number(item.physical_sales_total))}</p></div>
              <div><p className="text-xs text-muted-foreground">Ventas virtuales verificadas</p><p>{money(Number(item.virtual_verified_total))}</p></div>
              <div><p className="text-xs text-muted-foreground">Base · efectivo esperado</p><p>{money(Number(item.opening_base))} · {money(Number(item.expected_cash))}</p><p className="text-xs text-muted-foreground">Contado: {money(Number(item.counted_cash))} · Diferencia: {money(Number(item.cash_difference))}</p><p className="text-xs text-muted-foreground">Gastos: {money(Number(item.cash_expenses ?? 0))} · Ingresos extra: {money(Number(item.cash_income ?? 0))}</p></div>
              {item.notes && <p className="text-xs text-muted-foreground sm:col-span-4">Observaciones: {item.notes}</p>}
            </CardContent></Card>
          ))}</div>}
      </section>
    </div>
  )
}

function Metric({ title, value, detail }: { title: string; value: string; detail: string }) {
  return <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">{title}</p><p className="mt-2 font-serif text-xl">{value}</p><p className="mt-1 text-[0.68rem] text-muted-foreground">{detail}</p></CardContent></Card>
}
function Breakdown({ label, value }: { label: string; value: string }) {
  return <div className="border border-border/40 p-4"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-2 font-serif text-xl">{value}</p></div>
}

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
}
type Closure = {
  id: string
  business_date: string
  closed_by_name: string
  physical_sales_total: number
  virtual_verified_total: number
  virtual_pending_total: number
  physical_cash_total: number
  physical_transfer_total: number
  physical_card_total: number
  expected_cash: number
  counted_cash: number
  cash_difference: number
  notes: string | null
  created_at: string
}

function money(value: number) { return formatPrice(Number(value || 0)) }

export function CashClosingPanel({ date, totals, closures, alreadyClosed }: {
  date: string
  totals: Totals
  closures: Closure[]
  alreadyClosed: boolean
}) {
  const router = useRouter()
  const [name, setName] = useState("")
  const [counted, setCounted] = useState("")
  const [notes, setNotes] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState(false)
  const expected = totals.cash
  const difference = Number(counted || 0) - expected
  const totalSales = totals.physical + totals.virtualVerified

  async function closeRegister() {
    setError("")
    if (name.trim().length < 2 || counted.trim() === "" || !Number.isFinite(Number(counted)) || Number(counted) < 0) {
      setError("Escribe el nombre y el efectivo contado para continuar.")
      return
    }
    setBusy(true)
    try {
      const response = await fetch("/api/admin/cierre-caja", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ businessDate: date, closedByName: name, countedCash: Number(counted), notes }),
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
        <Metric title="Ventas físicas" value={money(totals.physical)} detail="Registradas en el punto de venta"/>
        <Metric title="Ventas virtuales verificadas" value={money(totals.virtualVerified)} detail="Pagos confirmados"/>
        <Metric title="Total de ventas" value={money(totalSales)} detail="Físicas + virtuales verificadas"/>
        <Metric title="Virtuales pendientes" value={money(totals.virtualPending)} detail="Pendientes o reportadas; no suman al ingreso"/>
      </section>

      <Card>
        <CardHeader><CardTitle className="font-serif text-lg font-normal">Desglose de ventas físicas</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <Breakdown label="Efectivo esperado en caja" value={money(totals.cash)}/>
          <Breakdown label="Transferencias" value={money(totals.transfer)}/>
          <Breakdown label="Datáfono" value={money(totals.card)}/>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="font-serif text-lg font-normal">Realizar cierre · {date}</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {alreadyClosed ? (
            <p className="border border-border/50 bg-secondary/30 p-4 text-sm">Ya existe un cierre guardado para esta fecha. Consulta el historial para ver el registro.</p>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-1.5 text-xs text-muted-foreground">Nombre de quien realiza el cierre
                  <input value={name} onChange={e => setName(e.target.value)} maxLength={100} placeholder="Nombre completo" className="w-full border border-border bg-background px-3 py-2.5 text-sm text-foreground"/>
                </label>
                <label className="space-y-1.5 text-xs text-muted-foreground">Efectivo contado en caja (COP)
                  <input type="number" min="0" step="1" value={counted} onChange={e => setCounted(e.target.value)} placeholder="0" className="w-full border border-border bg-background px-3 py-2.5 text-sm text-foreground"/>
                </label>
              </div>
              <div className="rounded-sm bg-secondary/40 p-4 text-sm">
                <div className="flex justify-between gap-3"><span className="text-muted-foreground">Efectivo esperado</span><strong>{money(expected)}</strong></div>
                <div className="mt-2 flex justify-between gap-3"><span className="text-muted-foreground">Diferencia (contado − esperado)</span><strong className={counted && difference !== 0 ? difference > 0 ? "text-emerald-700" : "text-destructive" : ""}>{counted ? money(difference) : "—"}</strong></div>
              </div>
              <label className="block space-y-1.5 text-xs text-muted-foreground">Observaciones (opcional)
                <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={3} maxLength={1000} placeholder="Novedades, faltantes, sobrantes..." className="w-full border border-border bg-background px-3 py-2.5 text-sm text-foreground"/>
              </label>
              {error && <p className="text-sm text-destructive">{error}</p>}
              {success && <p className="text-sm text-emerald-700">Cierre guardado correctamente.</p>}
              <Button onClick={closeRegister} disabled={busy}>{busy ? "Guardando..." : "Guardar cierre de caja"}</Button>
              <p className="text-xs text-muted-foreground">El efectivo esperado incluye únicamente ventas físicas pagadas en efectivo. Transferencias, datáfono y ventas virtuales se muestran por separado.</p>
            </>
          )}
        </CardContent>
      </Card>

      <section className="space-y-3">
        <div><h2 className="font-serif text-xl">Historial de cierres</h2><p className="text-xs text-muted-foreground">Últimos 30 cierres registrados.</p></div>
        {!closures.length ? <p className="border border-border/40 p-8 text-center text-sm text-muted-foreground">Todavía no hay cierres guardados.</p> :
          <div className="space-y-3">{closures.map(item => (
            <Card key={item.id}><CardContent className="grid gap-3 p-4 sm:grid-cols-4">
              <div><p className="text-xs text-muted-foreground">Fecha</p><p className="font-medium">{item.business_date}</p><p className="text-xs text-muted-foreground">{item.closed_by_name}</p></div>
              <div><p className="text-xs text-muted-foreground">Ventas físicas</p><p>{money(Number(item.physical_sales_total))}</p></div>
              <div><p className="text-xs text-muted-foreground">Ventas virtuales verificadas</p><p>{money(Number(item.virtual_verified_total))}</p></div>
              <div><p className="text-xs text-muted-foreground">Efectivo · diferencia</p><p>{money(Number(item.counted_cash))} · <span className={Number(item.cash_difference) < 0 ? "text-destructive" : ""}>{money(Number(item.cash_difference))}</span></p></div>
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

"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { ArrowLeft, Download, FileSpreadsheet } from "lucide-react"

function localDate(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

function weekStart(date: Date) {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const day = (result.getDay() + 6) % 7
  result.setDate(result.getDate() - day)
  return result
}

export default function OrderReportsPage() {
  const today = useMemo(() => new Date(), [])
  const [period, setPeriod] = useState<"daily" | "weekly" | "monthly" | "custom">("daily")
  const [start, setStart] = useState(localDate(today))
  const [end, setEnd] = useState(localDate(today))

  function choosePeriod(value: "daily" | "weekly" | "monthly" | "custom") {
    setPeriod(value)
    const now = new Date()
    if (value === "daily") {
      setStart(localDate(now)); setEnd(localDate(now))
    } else if (value === "weekly") {
      const first = weekStart(now)
      const last = new Date(first); last.setDate(last.getDate() + 6)
      setStart(localDate(first)); setEnd(localDate(last))
    } else if (value === "monthly") {
      setStart(localDate(new Date(now.getFullYear(), now.getMonth(), 1)))
      setEnd(localDate(new Date(now.getFullYear(), now.getMonth() + 1, 0)))
    }
  }

  const valid = !!start && !!end && start <= end
  const downloadUrl = valid ? `/api/admin/pedidos/exportar?start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}` : "#"

  return (
    <div className="mx-auto max-w-4xl space-y-7">
      <div>
        <Link href="/admin/pedidos" className="mb-3 inline-flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground"><ArrowLeft className="size-3.5"/> Volver a pedidos</Link>
        <p className="text-[0.62rem] tracking-[0.2em] uppercase text-gold">Informes de tienda</p>
        <h1 className="font-serif text-3xl font-light sm:text-4xl">Exportar pedidos</h1>
        <p className="mt-2 text-sm text-muted-foreground">Descarga un libro de Excel con formato profesional y filtros listos para usar.</p>
      </div>

      <section className="space-y-5 border border-border/60 bg-background p-5 sm:p-7">
        <div className="flex items-center gap-3">
          <FileSpreadsheet className="size-5 text-gold"/>
          <div><h2 className="font-serif text-xl">Selecciona el periodo</h2><p className="text-xs text-muted-foreground">Se incluyen pedidos activos, enviados, entregados, archivados y cancelados.</p></div>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {([
            ["daily","Hoy"],["weekly","Esta semana"],["monthly","Este mes"],["custom","Personalizado"],
          ] as const).map(([value,label]) => (
            <button key={value} type="button" onClick={() => choosePeriod(value)} className={`border px-3 py-3 text-xs transition-colors ${period === value ? "border-foreground bg-foreground text-background" : "border-border/60 hover:bg-secondary/50"}`}>{label}</button>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-2 text-xs text-muted-foreground">Desde<input type="date" value={start} max={end || undefined} onChange={event => {setStart(event.target.value);setPeriod("custom")}} className="block w-full border border-border bg-background px-3 py-2.5 text-sm text-foreground"/></label>
          <label className="space-y-2 text-xs text-muted-foreground">Hasta<input type="date" value={end} min={start || undefined} onChange={event => {setEnd(event.target.value);setPeriod("custom")}} className="block w-full border border-border bg-background px-3 py-2.5 text-sm text-foreground"/></label>
        </div>
        <a href={downloadUrl} aria-disabled={!valid} onClick={event => {if(!valid) event.preventDefault()}} className={`inline-flex min-h-11 items-center gap-2 px-5 text-sm ${valid ? "bg-foreground text-background hover:opacity-90" : "pointer-events-none bg-secondary text-muted-foreground"}`}>
          <Download className="size-4"/> Descargar archivo Excel (.xlsx)
        </a>
        {!valid && <p className="text-xs text-destructive">Revisa el rango de fechas seleccionado.</p>}
        <p className="text-xs leading-relaxed text-muted-foreground">Se genera un archivo .xlsx real con encabezados destacados, filtros, primera fila de datos congelada, columnas ajustadas y valores en pesos colombianos. Cada producto ocupa una fila para facilitar el análisis.</p>
      </section>
    </div>
  )
}

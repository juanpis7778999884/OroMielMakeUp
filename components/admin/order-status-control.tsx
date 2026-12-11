"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { LoaderCircle } from "lucide-react"

const statuses = [
  ["nuevo", "Nuevo"], ["confirmado", "Confirmado"], ["preparando", "En preparación"],
  ["enviado", "Enviado"], ["entregado", "Entregado"], ["cancelado", "Cancelado"],
] as const

export function OrderStatusControl({ orderId, status }: { orderId: string; status: string }) {
  const router = useRouter()
  const [value, setValue] = useState(status)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const allowed: Record<string, string[]> = {
    nuevo: ["nuevo", "confirmado", "cancelado"],
    confirmado: ["confirmado", "preparando", "cancelado"],
    preparando: ["preparando", "enviado", "cancelado"],
    enviado: ["enviado", "entregado", "cancelado"],
    entregado: ["entregado"],
    cancelado: ["cancelado"],
  }

  async function update(next: string) {
    if (next === value || busy) return
    setBusy(true); setError("")
    try {
      const response = await fetch("/api/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, status: next }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "No se pudo actualizar.")
      setValue(next)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al actualizar")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-w-40">
      <div className="relative">
        <select value={value} onChange={(e) => update(e.target.value)} disabled={busy} className="min-h-10 w-full appearance-none border border-border/70 bg-background px-3 pr-8 text-xs outline-none focus:border-gold disabled:opacity-60">
          {statuses.filter(([key]) => (allowed[value] ?? [value]).includes(key)).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
        </select>
        {busy && <LoaderCircle className="absolute right-2 top-3 size-3.5 animate-spin text-muted-foreground"/>}
      </div>
      {error && <p className="mt-1 max-w-48 text-[0.65rem] text-destructive">{error}</p>}
      {value === "confirmado" && <p className="mt-1 text-[0.62rem] text-muted-foreground">Inventario descontado</p>}
    </div>
  )
}

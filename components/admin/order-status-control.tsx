"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { LoaderCircle } from "lucide-react"

const statuses = [
  ["nuevo", "Pendiente"], ["confirmado", "Confirmado"], ["preparando", "En proceso"],
  ["enviado", "Enviado"], ["entregado", "Entregado"], ["cancelado", "Cancelado"],
] as const

const reasons = [
  "Cliente desistió",
  "Cliente no respondió",
  "Datos incorrectos",
  "Producto agotado",
  "Cliente no recibió el pedido",
  "Otro",
]

export function OrderStatusControl({ orderId, status }: { orderId: string; status: string }) {
  const router = useRouter()
  const [value, setValue] = useState(status)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [reason, setReason] = useState(reasons[0])
  const [showCancel, setShowCancel] = useState(false)

  const allowed: Record<string, string[]> = {
    nuevo: ["confirmado", "cancelado"],
    confirmado: ["preparando", "cancelado"],
    preparando: ["enviado", "cancelado"],
    enviado: ["entregado", "cancelado"],
    entregado: [],
    cancelado: [],
  }

  async function update(next: string, cancellationReason?: string) {
    if (next === value || busy) return
    setBusy(true)
    setError("")
    try {
      const response = await fetch("/api/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId,
          action: "status",
          status: next,
          cancellationReason,
        }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "No se pudo actualizar.")
      setValue(next)
      setShowCancel(false)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al actualizar")
    } finally {
      setBusy(false)
    }
  }

  function selectStatus(next: string) {
    if (next === "cancelado") {
      setShowCancel(true)
      return
    }
    void update(next)
  }

  return (
    <div className="min-w-44">
      <div className="relative">
        <select value={value} onChange={(e) => selectStatus(e.target.value)} disabled={busy || value === "entregado" || value === "cancelado"} className="min-h-10 w-full appearance-none border border-border/70 bg-background px-3 pr-8 text-xs outline-none focus:border-gold disabled:opacity-60">
          <option value={value}>{statuses.find(([key]) => key === value)?.[1] ?? value}</option>
          {statuses.filter(([key]) => (allowed[value] ?? []).includes(key)).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
        </select>
        {busy && <LoaderCircle className="absolute right-2 top-3 size-3.5 animate-spin text-muted-foreground"/>}
      </div>

      {showCancel && (
        <div className="mt-3 space-y-2 border border-border/70 bg-background p-3">
          <label className="block text-xs font-medium">Motivo de cancelación</label>
          <select value={reason} onChange={(e) => setReason(e.target.value)} className="min-h-9 w-full border border-border bg-background px-2 text-xs">
            {reasons.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
          <div className="flex gap-2">
            <button type="button" disabled={busy} onClick={() => setShowCancel(false)} className="border border-border px-3 py-2 text-xs">Volver</button>
            <button type="button" disabled={busy} onClick={() => void update("cancelado", reason)} className="bg-destructive px-3 py-2 text-xs text-white disabled:opacity-50">
              {busy ? "Cancelando…" : "Confirmar cancelación"}
            </button>
          </div>
        </div>
      )}
      {error && <p className="mt-1 max-w-56 text-[0.65rem] text-destructive">{error}</p>}
      {value === "confirmado" && <p className="mt-1 text-[0.62rem] text-muted-foreground">Inventario descontado</p>}
    </div>
  )
}

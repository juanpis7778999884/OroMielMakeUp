"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"

export function InventoryAdjustment({ productId }: { productId: string }) {
  const router = useRouter()
  const [quantity, setQuantity] = useState("1")
  const [reason, setReason] = useState("")
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState("")

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoading(true)
    setMessage("")
    try {
      const response = await fetch("/api/admin/inventario", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, quantityChange: Number(quantity), reason }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "No se pudo actualizar el inventario.")
      setMessage("Existencias actualizadas.")
      setQuantity("1")
      setReason("")
      router.refresh()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Ocurrió un error.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex min-w-[260px] flex-col gap-2">
      <div className="flex gap-2">
        <input aria-label="Cantidad a ingresar o retirar" type="number" step="1" required value={quantity} onChange={e => setQuantity(e.target.value)} className="h-9 w-24 border border-border bg-background px-2 text-sm" />
        <input aria-label="Motivo del movimiento" required maxLength={250} value={reason} onChange={e => setReason(e.target.value)} placeholder="Motivo del movimiento" className="h-9 min-w-0 flex-1 border border-border bg-background px-2 text-xs" />
      </div>
      <div className="flex items-center gap-2">
        <Button type="submit" size="sm" disabled={loading}>{loading ? "Guardando..." : "Registrar movimiento"}</Button>
        <span className="text-[0.7rem] text-muted-foreground">Usa + para entrada y − para salida.</span>
      </div>
      {message && <p role="status" className="text-xs text-muted-foreground">{message}</p>}
    </form>
  )
}

"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { ArchiveRestore, LoaderCircle } from "lucide-react"

export function UnarchiveOrderControl({ orderId }: { orderId: string }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  async function unarchive() {
    if (busy) return
    if (!window.confirm("¿Desarchivar este pedido? Volverá a Pedidos activos conservando su estado y datos de pago.")) return
    setBusy(true)
    setError("")
    try {
      const response = await fetch("/api/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, action: "unarchive" }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "No se pudo desarchivar el pedido.")
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo desarchivar el pedido.")
    } finally {
      setBusy(false)
    }
  }

  return <div className="space-y-1">
    <button type="button" onClick={() => void unarchive()} disabled={busy} className="inline-flex min-h-10 items-center gap-2 border border-border px-3 text-xs hover:bg-secondary/50 disabled:opacity-50">
      {busy ? <LoaderCircle className="size-3.5 animate-spin"/> : <ArchiveRestore className="size-3.5"/>}
      {busy ? "Desarchivando…" : "Desarchivar pedido"}
    </button>
    {error && <p role="alert" className="max-w-52 text-[0.65rem] text-destructive">{error}</p>}
  </div>
}

"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Archive, LoaderCircle } from "lucide-react"

export function ArchiveOrderControl({ orderId }: { orderId: string }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  async function archive() {
    if (busy) return
    const confirmed = window.confirm("¿Archivar este pedido enviado? Seguirá guardado y podrás consultarlo en Pedidos archivados.")
    if (!confirmed) return
    setBusy(true)
    setError("")
    try {
      const response = await fetch("/api/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, action: "archive" }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "No se pudo archivar el pedido.")
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo archivar el pedido.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-w-36">
      <button type="button" onClick={() => void archive()} disabled={busy} className="inline-flex min-h-10 items-center gap-2 border border-border px-3 text-xs hover:bg-secondary/50 disabled:opacity-50">
        {busy ? <LoaderCircle className="size-3.5 animate-spin"/> : <Archive className="size-3.5"/>}
        {busy ? "Archivando…" : "Archivar pedido"}
      </button>
      {error && <p role="alert" className="mt-1 max-w-52 text-[0.65rem] text-destructive">{error}</p>}
    </div>
  )
}

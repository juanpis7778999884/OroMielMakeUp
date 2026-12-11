"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"

export function NotificationReadButton({ id, readAt }: { id: string; readAt: string | null }) {
  const [busy, setBusy] = useState(false)
  const router = useRouter()
  if (readAt) return <span className="text-[0.68rem] text-muted-foreground">Leída</span>
  return <button
    type="button"
    disabled={busy}
    onClick={async () => {
      setBusy(true)
      try {
        const response = await fetch("/api/admin/notificaciones", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ notificationId: id }),
        })
        const result = await response.json()
        if (!response.ok) throw new Error(result.error || "No se pudo actualizar.")
        router.refresh()
      } catch (error) {
        window.alert(error instanceof Error ? error.message : "Error al actualizar.")
      } finally { setBusy(false) }
    }}
    className="border border-border px-3 py-2 text-xs hover:bg-secondary disabled:opacity-50"
  >{busy ? "Guardando…" : "Marcar como leída"}</button>
}

"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"

export function CustomerProfileEditor({ customerId, initialNationalId, initialNotes, initialTags }: {
  customerId: string; initialNationalId: string; initialNotes: string | null; initialTags: string[]
}) {
  const router = useRouter()
  const [nationalId, setNationalId] = useState(initialNationalId)
  const [notes, setNotes] = useState(initialNotes ?? "")
  const [tags, setTags] = useState(initialTags.join(", "))
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState("")

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true); setMessage("")
    try {
      const response = await fetch("/api/admin/clientes", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customerId, nationalId, notes, tags: tags.split(",").map(tag => tag.trim()).filter(Boolean) }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "No se pudo guardar.")
      setMessage("Perfil actualizado.")
      router.refresh()
    } catch (error) { setMessage(error instanceof Error ? error.message : "Error al guardar.") }
    finally { setBusy(false) }
  }

  return <form onSubmit={save} className="space-y-3 border border-border/50 p-4">
    <div><label className="mb-1 block text-xs text-muted-foreground">Cédula (uso interno, opcional)</label><input inputMode="numeric" value={nationalId} onChange={e=>setNationalId(e.target.value.replace(/\D/g, "").slice(0,15))} placeholder="Número de cédula" className="h-10 w-full border border-border bg-background px-3 text-sm"/><p className="mt-1 text-[0.68rem] text-muted-foreground">Se utiliza solo para identificar y reconocer clientes frecuentes.</p></div>
    <div><label className="mb-1 block text-xs text-muted-foreground">Etiquetas (separadas por coma)</label><input value={tags} onChange={e=>setTags(e.target.value)} placeholder="VIP, maquillaje, frecuente" className="h-10 w-full border border-border bg-background px-3 text-sm"/></div>
    <div><label className="mb-1 block text-xs text-muted-foreground">Notas internas de seguimiento</label><textarea value={notes} onChange={e=>setNotes(e.target.value)} maxLength={5000} rows={5} placeholder="Preferencias, solicitudes, seguimiento comercial..." className="w-full border border-border bg-background p-3 text-sm"/></div>
    <div className="flex items-center gap-3"><Button type="submit" size="sm" disabled={busy}>{busy ? "Guardando..." : "Guardar perfil"}</Button>{message && <span role="status" className="text-xs text-muted-foreground">{message}</span>}</div>
  </form>
}

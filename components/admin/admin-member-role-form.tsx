"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"

const roles = [
  ["owner","Propietario"],["manager","Gerente"],["orders","Pedidos y clientes"],
  ["inventory","Inventario"],["catalog","Catálogo"],["viewer","Solo lectura"],
] as const

export function AdminMemberRoleForm({ userId, role }: { userId?: string; role?: string }) {
  const [id,setId] = useState(userId ?? "")
  const [value,setValue] = useState(role ?? "viewer")
  const [busy,setBusy] = useState(false)
  const [message,setMessage] = useState("")
  const router = useRouter()

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true); setMessage("")
    try {
      const response = await fetch("/api/admin/seguridad", {
        method:"POST", headers:{"Content-Type":"application/json"},
        body:JSON.stringify({userId:id.trim(),role:value}),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "No se pudo guardar.")
      setMessage("Permisos actualizados.")
      router.refresh()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Error al guardar.")
    } finally { setBusy(false) }
  }

  return <form onSubmit={save} className="flex flex-col gap-2 sm:flex-row sm:items-center">
    {!userId && <input value={id} onChange={e=>setId(e.target.value)} required placeholder="UUID del usuario en Supabase Auth" className="min-h-10 min-w-0 flex-1 border border-border bg-background px-3 text-xs"/>}
    <select value={value} onChange={e=>setValue(e.target.value)} className="min-h-10 border border-border bg-background px-3 text-xs">
      {roles.map(([key,label])=><option key={key} value={key}>{label}</option>)}
    </select>
    <button disabled={busy} className="min-h-10 border border-foreground bg-foreground px-4 text-xs text-background disabled:opacity-50">{busy?"Guardando…":userId?"Actualizar rol":"Agregar administrador"}</button>
    {message && <span role="status" className="text-xs text-muted-foreground">{message}</span>}
  </form>
}

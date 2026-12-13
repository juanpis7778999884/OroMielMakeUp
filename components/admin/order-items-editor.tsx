"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { Plus, Trash2, Save, LoaderCircle } from "lucide-react"
import { formatPrice } from "@/lib/format"

type Product = { id: string; name: string; price: number; stock: number; status: string }
type Item = { product_id: string | null; quantity: number }
export function OrderItemsEditor({ orderId, items, products, shippingCost, locked }: {
  orderId: string; items: Item[]; products: Product[]; shippingCost: number | null; locked: boolean
}) {
  const router = useRouter()
  const [rows, setRows] = useState(() => items.map(x => ({ productId: x.product_id ?? "", quantity: x.quantity })))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const subtotal = useMemo(() => rows.reduce((sum,row) => {
    const p = products.find(x => x.id === row.productId)
    return sum + (p ? Number(p.price) * row.quantity : 0)
  },0),[rows,products])
  function add() {
    if (rows.length < 30) setRows(old => [...old,{productId:"",quantity:1}])
  }
  async function save() {
    setBusy(true); setError(""); setSuccess("")
    try {
      const response = await fetch("/api/orders",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({orderId,action:"edit_items",items:rows.map(r=>({productId:r.productId,quantity:r.quantity}))})})
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "No se pudo actualizar el pedido.")
      setSuccess("Pedido actualizado. Nuevo total: " + formatPrice(Number(result.total)) + ". Diferencia: " + (Number(result.difference) > 0 ? "+" : "") + formatPrice(Number(result.difference)) + ". Si el pago estaba verificado, quedó pendiente de revisión porque cambió el total.")
      router.refresh()
    } catch(e) { setError(e instanceof Error ? e.message : "No se pudo guardar.") }
    finally { setBusy(false) }
  }
  return <section className="border-t border-border/50 px-4 py-4 sm:px-6">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <div><h3 className="text-[0.62rem] uppercase tracking-[0.16em] text-muted-foreground">Editar productos del pedido</h3><p className="mt-1 text-xs text-muted-foreground">Conserva el mismo número. El inventario se ajusta al guardar.</p></div>
      <button type="button" onClick={add} disabled={locked || busy || rows.length>=30} className="inline-flex min-h-9 items-center gap-2 border border-border px-3 text-xs disabled:opacity-50"><Plus className="size-3.5"/> Agregar producto</button>
    </div>
    <div className="space-y-2">{rows.map((row,index)=><div key={index} className="grid gap-2 sm:grid-cols-[1fr_110px_40px]">
      <select value={row.productId} disabled={locked||busy} onChange={e=>setRows(old=>old.map((r,i)=>i===index?{...r,productId:e.target.value}:r))} className="min-h-10 min-w-0 border border-border bg-background px-2 text-xs">
        <option value="">Selecciona un producto</option>{products.map(p=><option key={p.id} value={p.id} disabled={((p.status==="agotado"||p.stock<=0)&&p.id!==row.productId)||rows.some((r,i)=>i!==index&&r.productId===p.id)}>{p.name} · {formatPrice(Number(p.price))} · Stock {p.stock}</option>)}
      </select>
      <input aria-label="Cantidad" type="number" min="1" max="99" value={row.quantity} disabled={locked||busy} onChange={e=>setRows(old=>old.map((r,i)=>i===index?{...r,quantity:Math.max(1,Math.min(99,Number(e.target.value)||1))}:r))} className="min-h-10 border border-border bg-background px-3 text-sm"/>
      <button type="button" aria-label="Eliminar producto" disabled={locked||busy||rows.length===1} onClick={()=>setRows(old=>old.filter((_,i)=>i!==index))} className="flex min-h-10 items-center justify-center border border-border text-muted-foreground hover:text-destructive disabled:opacity-40"><Trash2 className="size-4"/></button>
    </div>)}</div>
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border/40 pt-3">
      <div><p className="text-xs text-muted-foreground">Subtotal estimado</p><p className="font-serif text-xl">{formatPrice(subtotal)}</p><p className="text-xs text-muted-foreground">Total estimado: {formatPrice(subtotal+(shippingCost??0))}{shippingCost===null?" · Envío pendiente":""}</p></div>
      <button type="button" onClick={()=>void save()} disabled={locked||busy||rows.length===0||rows.some(r=>!r.productId)} className="inline-flex min-h-10 items-center gap-2 bg-foreground px-4 text-xs text-background disabled:opacity-50">{busy?<LoaderCircle className="size-4 animate-spin"/>:<Save className="size-4"/>} Guardar cambios</button>
    </div>
    {error&&<p role="alert" className="mt-3 text-xs text-destructive">{error}</p>}{success&&<p role="status" className="mt-3 text-xs text-emerald-700">{success}</p>}
  </section>
}

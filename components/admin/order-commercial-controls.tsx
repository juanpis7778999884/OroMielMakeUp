"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { LoaderCircle, Save } from "lucide-react"
import { formatPrice } from "@/lib/format"

type Props = {
  orderId: string
  subtotal: number
  shippingCost: number | null
  paymentMethod: string | null
  paymentStatus: string
  locked: boolean
}

export function OrderCommercialControls({
  orderId, subtotal, shippingCost, paymentMethod, paymentStatus, locked,
}: Props) {
  const router = useRouter()
  const [shipping, setShipping] = useState(shippingCost === null ? "" : String(shippingCost))
  const [method, setMethod] = useState(paymentMethod ?? "efectivo")
  const [payStatus, setPayStatus] = useState(paymentStatus || "pendiente")
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")

  async function save(action: "shipping" | "payment") {
    if (busy) return
    setBusy(true)
    setMessage("")
    setError("")
    try {
      const payload = action === "shipping"
        ? { orderId, action, shippingCost: Number(shipping) }
        : { orderId, action, paymentMethod: method, paymentStatus: payStatus }
      const response = await fetch("/api/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "No se pudo guardar.")
      setMessage("Cambios guardados.")
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid gap-4 border-t border-border/50 px-4 py-4 sm:grid-cols-2 sm:px-6">
      <section className="space-y-2">
        <h3 className="text-[0.62rem] uppercase tracking-[0.16em] text-muted-foreground">Cotización de envío</h3>
        <div className="flex gap-2">
          <label className="sr-only" htmlFor={`shipping-${orderId}`}>Costo de envío en pesos</label>
          <input
            id={`shipping-${orderId}`}
            type="number"
            min="0"
            max="10000000"
            step="100"
            value={shipping}
            onChange={(e) => setShipping(e.target.value)}
            disabled={locked || busy}
            placeholder="Costo en COP"
            className="min-h-10 min-w-0 flex-1 border border-border bg-background px-3 text-sm disabled:opacity-60"
          />
          <button type="button" onClick={() => void save("shipping")} disabled={locked || busy || shipping.trim() === ""} className="inline-flex items-center gap-2 border border-border px-3 text-xs disabled:opacity-50">
            {busy ? <LoaderCircle className="size-3.5 animate-spin"/> : <Save className="size-3.5"/>}
            Guardar
          </button>
        </div>
        <p className="text-xs text-muted-foreground">
          {shippingCost === null ? "Pendiente de cotización" : `Envío: ${formatPrice(shippingCost)} · Total: ${formatPrice(subtotal + shippingCost)}`}
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="text-[0.62rem] uppercase tracking-[0.16em] text-muted-foreground">Pago</h3>
        <div className="grid grid-cols-2 gap-2">
          <select value={method} onChange={(e) => setMethod(e.target.value)} disabled={locked || busy} className="min-h-10 min-w-0 border border-border bg-background px-2 text-xs">
            <option value="efectivo">Efectivo</option>
            <option value="transferencia">Transferencia</option>
          </select>
          <select value={payStatus} onChange={(e) => setPayStatus(e.target.value)} disabled={locked || busy} className="min-h-10 min-w-0 border border-border bg-background px-2 text-xs">
            <option value="pendiente">Pendiente</option>
            <option value="reportado">Pago reportado</option>
            <option value="verificado">Verificado</option>
            <option value="rechazado">Rechazado</option>
          </select>
        </div>
        <button type="button" onClick={() => void save("payment")} disabled={locked || busy} className="min-h-9 border border-border px-3 text-xs disabled:opacity-50">
          Guardar pago
        </button>
      </section>
      {(message || error) && <p role="status" className={`text-xs sm:col-span-2 ${error ? "text-destructive" : "text-emerald-700"}`}>{error || message}</p>}
    </div>
  )
}

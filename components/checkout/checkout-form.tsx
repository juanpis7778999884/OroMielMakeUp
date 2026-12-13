"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowLeft, CheckCircle2, MapPin, Truck, MessageCircle, LoaderCircle, ShieldCheck } from "lucide-react"
import { useCart } from "@/components/cart/cart-provider"
import { formatPrice } from "@/lib/format"

const WHATSAPP_NUMBER = "573223719868"

export function CheckoutForm() {
  const { items, itemCount, total, clearCart } = useCart()
  const [deliveryMethod, setDeliveryMethod] = useState<"local" | "national">("local")
  const [customerName, setCustomerName] = useState("")
  const [customerPhone, setCustomerPhone] = useState("")
  const [customerDocument, setCustomerDocument] = useState("")
  const [department, setDepartment] = useState("Santander")
  const [city, setCity] = useState("El Carmen de Chucurí")
  const [neighborhood, setNeighborhood] = useState("")
  const [address, setAddress] = useState("")
  const [reference, setReference] = useState("")
  const [notes, setNotes] = useState("")
  const [error, setError] = useState("")
  const [submitting, setSubmitting] = useState(false)

  async function submitOrder(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!items.length || submitting) return
    setError("")
    setSubmitting(true)
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName, customerPhone, customerDocument, deliveryMethod, department,
          // La validación SQL compara el municipio sin tilde; normalizamos el valor enviado.
          city: deliveryMethod === "local" ? "El Carmen de Chucuri" : city,
          neighborhood, address, reference, notes,
          items: items.map(({ product, quantity }) => ({ productId: product.id, quantity })),
        }),
      })
      const result = await response.json()
      if (!response.ok || !result.ok) throw new Error(result.error || "No se pudo registrar el pedido.")

      const orderItems = Array.isArray(result.order.items) ? result.order.items : []
      const lines = orderItems.map((item: { product_name: string; quantity: number; line_total: number }) =>
        `• ${item.product_name} x${item.quantity} — ${formatPrice(Number(item.line_total))}`)
      const delivery = deliveryMethod === "local"
        ? `Entrega local · El Carmen de Chucurí\nBarrio: ${neighborhood}\nDirección: ${address}`
        : `Envío nacional\nDestino: ${city}, ${department}\nDirección: ${address}`
      const message = [
        "Hola Oromiel Makeup, acabo de registrar mi pedido en la tienda.",
        `Pedido: ${result.order.order_number}`,
        "",
        `Cliente: ${customerName}`,
        `WhatsApp: ${customerPhone}`,
        "",
        delivery,
        reference ? `Referencia: ${reference}` : "",
        notes ? `Notas: ${notes}` : "",
        "",
        "PRODUCTOS",
        ...lines,
        "",
        `Total de productos: ${itemCount}`,
        `Subtotal: ${formatPrice(Number(result.order.subtotal))}`,
        "Envío: pendiente de confirmación",
        "",
        "Quedo pendiente de la confirmación del pedido.",
      ].filter(Boolean).join("\n")

      clearCart()
      window.location.href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ocurrió un error al registrar el pedido.")
      setSubmitting(false)
    }
  }

  if (!items.length) {
    return (
      <div className="mx-auto max-w-xl border border-border/60 bg-background px-6 py-16 text-center">
        <ShoppingBagIcon />
        <h2 className="mt-5 font-serif text-2xl font-light">Tu carrito está vacío</h2>
        <p className="mt-2 text-sm text-muted-foreground">Agrega algunos productos antes de finalizar tu pedido.</p>
        <Link href="/catalogo" className="mt-6 inline-flex bg-foreground px-6 py-3 text-xs tracking-[0.16em] text-background">EXPLORAR TIENDA</Link>
      </div>
    )
  }

  return (
    <form onSubmit={submitOrder} className="grid gap-8 lg:grid-cols-[1fr_360px]">
      <div className="space-y-7">
        <section className="border border-border/60 bg-background p-5 sm:p-7">
          <p className="mb-2 text-[0.62rem] tracking-[0.22em] text-gold">01 · TUS DATOS</p>
          <h2 className="mb-5 font-serif text-2xl font-light">¿Quién recibe el pedido?</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nombre completo" value={customerName} onChange={setCustomerName} placeholder="Nombre y apellido" required />
            <Field label="WhatsApp de contacto" value={customerPhone} onChange={setCustomerPhone} placeholder="300 123 4567" required type="tel" />
            <div className="sm:col-span-2">
              <Field label="Cédula (opcional)" value={customerDocument} onChange={setCustomerDocument} placeholder="Número de cédula" />
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">Tu cédula se utilizará únicamente para nuestro registro interno de clientes y para reconocer a nuestros clientes frecuentes. No se usará para ningún otro propósito.</p>
            </div>
          </div>
        </section>

        <section className="border border-border/60 bg-background p-5 sm:p-7">
          <p className="mb-2 text-[0.62rem] tracking-[0.22em] text-gold">02 · ENTREGA</p>
          <h2 className="mb-5 font-serif text-2xl font-light">¿Dónde lo llevamos?</h2>
          <div className="mb-6 grid gap-3 sm:grid-cols-2">
            <DeliveryOption active={deliveryMethod === "local"} onClick={() => {
              setDeliveryMethod("local"); setDepartment("Santander"); setCity("El Carmen de Chucurí")
            }} icon={<MapPin className="size-5"/>} title="Entrega local" detail="Zona urbana de El Carmen de Chucurí"/>
            <DeliveryOption active={deliveryMethod === "national"} onClick={() => {
              setDeliveryMethod("national"); setDepartment(""); setCity("")
            }} icon={<Truck className="size-5"/>} title="Envío fuera de zona urbana" detail="Veredas y destinos fuera del casco urbano"/>
          </div>

          {deliveryMethod === "local" ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2"><Field label="Municipio" value={city} onChange={setCity} required disabled /></div>
              <Field label="Barrio" value={neighborhood} onChange={setNeighborhood} placeholder="Tu barrio" required />
              <Field label="Dirección" value={address} onChange={setAddress} placeholder="Calle, carrera, número" required />
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Departamento" value={department} onChange={setDepartment} placeholder="Ej. Antioquia" required />
              <Field label="Ciudad o municipio" value={city} onChange={setCity} placeholder="Ej. Medellín" required />
              <div className="sm:col-span-2"><Field label="Dirección completa" value={address} onChange={setAddress} placeholder="Calle, carrera, número, apartamento..." required /></div>
            </div>
          )}
          <div className="mt-4 grid gap-4">
            <Field label="Indicaciones o punto de referencia (opcional)" value={reference} onChange={setReference} placeholder="Cerca de..." />
            <label className="block">
              <span className="mb-1.5 block text-[0.7rem] tracking-wide text-muted-foreground">Notas adicionales (opcional)</span>
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} maxLength={500} placeholder="Alguna indicación para preparar o entregar tu pedido..." className="w-full resize-y border border-border/70 bg-background px-3 py-2.5 text-sm outline-none transition focus:border-gold"/>
            </label>
          </div>
        </section>

        {error && <p role="alert" className="border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">{error}</p>}
      </div>

      <aside className="h-fit border border-border/60 bg-background p-5 sm:p-6 lg:sticky lg:top-6">
        <p className="mb-2 text-[0.62rem] tracking-[0.22em] text-gold">03 · RESUMEN</p>
        <h2 className="mb-5 font-serif text-2xl font-light">Tu selección</h2>
        <div className="max-h-64 space-y-3 overflow-y-auto">
          {items.map(({ product, quantity }) => (
            <div key={product.id} className="flex justify-between gap-3 text-sm">
              <span className="min-w-0 text-muted-foreground"><span className="text-foreground">{product.name}</span><span className="block text-xs">Cantidad: {quantity}</span></span>
              <span className="shrink-0 tabular-nums">{formatPrice(product.price * quantity)}</span>
            </div>
          ))}
        </div>
        <div className="my-5 border-t border-border/60 pt-4">
          <div className="flex justify-between text-xs text-muted-foreground"><span>{itemCount} productos</span><span>{formatPrice(total)}</span></div>
          <div className="mt-2 flex justify-between text-xs text-muted-foreground"><span>Método de pago</span><span>Transferencia</span></div>
          <div className="mt-2 flex justify-between text-xs text-muted-foreground"><span>Envío</span><span>Por confirmar</span></div>
          <div className="mt-4 flex items-end justify-between"><span className="text-[0.65rem] tracking-[0.16em] uppercase">Subtotal</span><strong className="font-serif text-3xl font-light tabular-nums">{formatPrice(total)}</strong></div>
        </div>
        <p className="mb-4 flex gap-2 text-[0.68rem] leading-relaxed text-muted-foreground"><ShieldCheck className="size-4 shrink-0 text-gold"/> Los pedidos de la tienda se pagan por transferencia. Los datos para realizarla se confirman por WhatsApp junto con el costo del envío y la disponibilidad.</p>
        <button disabled={submitting} type="submit" className="flex min-h-12 w-full items-center justify-center gap-2 bg-[#25D366] px-4 py-3 text-[0.67rem] font-semibold tracking-[0.13em] uppercase text-white transition hover:bg-[#1eaf54] disabled:cursor-wait disabled:opacity-60">
          {submitting ? <LoaderCircle className="size-4 animate-spin"/> : <MessageCircle className="size-4"/>}
          {submitting ? "Registrando pedido..." : "Registrar y continuar a WhatsApp"}
        </button>
        <Link href="/catalogo" className="mt-4 flex items-center justify-center gap-2 text-xs text-muted-foreground hover:text-foreground"><ArrowLeft className="size-3.5"/> Volver a la tienda</Link>
      </aside>
    </form>
  )
}

function Field({ label, value, onChange, placeholder, required, disabled, type = "text" }: {
  label: string; value: string; onChange: (value: string) => void;
  placeholder?: string; required?: boolean; disabled?: boolean; type?: string
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[0.7rem] tracking-wide text-muted-foreground">{label}</span>
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} required={required} disabled={disabled} className="min-h-11 w-full border border-border/70 bg-background px-3 py-2 text-sm outline-none transition focus:border-gold disabled:bg-secondary/40"/>
    </label>
  )
}

function DeliveryOption({ active, onClick, icon, title, detail }: {
  active: boolean; onClick: () => void; icon: React.ReactNode; title: string; detail: string
}) {
  return (
    <button type="button" onClick={onClick} className={`flex items-start gap-3 border p-4 text-left transition ${active ? "border-gold bg-gold/5" : "border-border/60 hover:border-foreground/30"}`}>
      <span className={active ? "text-gold" : "text-muted-foreground"}>{icon}</span>
      <span className="min-w-0 flex-1"><strong className="block text-sm font-medium">{title}</strong><span className="mt-1 block text-xs leading-relaxed text-muted-foreground">{detail}</span></span>
      {active && <CheckCircle2 className="size-4 shrink-0 text-gold"/>}
    </button>
  )
}

function ShoppingBagIcon() {
  return <div className="mx-auto flex size-14 items-center justify-center border border-border/60"><MapPin className="size-6 text-muted-foreground"/></div>
}

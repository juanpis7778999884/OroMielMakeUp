import Link from "next/link"
import { BrandLogo } from "@/components/brand-logo"
import { CheckoutForm } from "@/components/checkout/checkout-form"
import { CartProvider } from "@/components/cart/cart-provider"

export const metadata = { title: "Finalizar pedido | Oromiel Makeup" }

export default function CheckoutPage() {
  return (
    <CartProvider>
    <main className="min-h-screen bg-[#f8f5ef]">
      <header className="border-b border-border/60 bg-background px-5 py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <Link href="/"><BrandLogo size={30}/></Link>
          <span className="text-[0.62rem] tracking-[0.2em] uppercase text-muted-foreground">Compra segura · Oromiel</span>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
        <div className="mb-8">
          <p className="mb-2 text-[0.62rem] tracking-[0.22em] uppercase text-gold">Tu pedido comienza aquí</p>
          <h1 className="font-serif text-4xl font-light sm:text-5xl">Finalizar <span className="italic text-gold">pedido</span></h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">Déjanos tus datos y la dirección de entrega. Guardaremos tu pedido y luego podrás confirmarlo directamente por WhatsApp.</p>
        </div>
        <CheckoutForm/>
      </div>
    </main>
    </CartProvider>
  )
}

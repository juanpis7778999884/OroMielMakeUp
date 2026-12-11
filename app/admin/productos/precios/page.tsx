import { redirect } from "next/navigation"

// "Precios rápidos" quedó integrado en el Modificador rápido
// (nombre, categoría, precio y cantidad en una sola pantalla).
export default function QuickPricesPage() {
  redirect("/admin/productos/revision")
}

"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  LayoutDashboard,
  Package,
  Boxes,
  Users,
  ShoppingCart,
  Store,
  ReceiptText,
  Archive,
  Wallet,
  Tag,
  ImageIcon,
  ImagePlus,
  Settings,
  LogOut,
  Zap,
  Bell,
  ShieldCheck,
  ScrollText,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { BrandLogo } from "@/components/brand-logo"
import { logout } from "@/lib/actions/auth"

const links = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/pedidos", label: "Pedidos", icon: ShoppingCart },
  { href: "/admin/ventas", label: "Ventas", icon: Wallet },
  { href: "/admin/ventas-fisicas", label: "Venta física", icon: Store },
  { href: "/admin/ventas-fisicas/historial", label: "Historial ventas", icon: ReceiptText },
  { href: "/admin/cierre-caja", label: "Cierre de caja", icon: Wallet },
  { href: "/admin/pedidos/archivados", label: "Pedidos archivados", icon: Archive },
  { href: "/admin/pedidos/cancelados", label: "Pedidos cancelados", icon: Archive },
  { href: "/admin/inicio", label: "Imágenes del inicio", icon: ImagePlus },
  { href: "/admin/productos", label: "Productos", icon: Package },
  { href: "/admin/inventario", label: "Inventario", icon: Boxes },
  { href: "/admin/clientes", label: "CRM · Clientes", icon: Users },
  { href: "/admin/notificaciones", label: "Notificaciones", icon: Bell },
  { href: "/admin/auditoria", label: "Auditoría", icon: ScrollText },
  { href: "/admin/seguridad", label: "Seguridad y permisos", icon: ShieldCheck },
  { href: "/admin/productos/revision", label: "Modificador rápido", icon: Zap },
  { href: "/admin/categorias", label: "Categorías", icon: Tag },
  { href: "/admin/promociones", label: "Promociones", icon: ImageIcon },
  { href: "/admin/configuracion", label: "Configuración", icon: Settings },
]

export function AdminSidebar({ onNavigate }: { onNavigate?: () => void } = {}) {
  const pathname = usePathname()

  return (
    <aside className="flex h-full w-60 flex-col border-r border-border/30 bg-background">
      <div className="border-b border-border/20 px-5 py-5">
        <Link href="/admin">
          <BrandLogo size={28} />
        </Link>
      </div>

      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4">
        {links.map(({ href, label, icon: Icon }) => {
          const active =
            href === "/admin" || href === "/admin/pedidos"
              ? pathname === href
              : href === "/admin/productos"
                ? pathname.startsWith(href) && !pathname.startsWith("/admin/productos/revision")
                : href === "/admin/inventario"
                  ? pathname.startsWith(href)
                  : href === "/admin/ventas-fisicas"
                    ? pathname === href
                    : pathname.startsWith(href)
          return (
            <Link
              key={href}
              href={href}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-3 rounded-sm px-3 py-2.5 text-[0.8rem] font-light tracking-wide transition-all duration-300",
                active
                  ? "bg-foreground/5 text-foreground"
                  : "text-muted-foreground hover:bg-foreground/[0.03] hover:text-foreground",
              )}
            >
              <Icon className="size-4 shrink-0" strokeWidth={1.5} />
              {label}
            </Link>
          )
        })}
      </nav>

      <div className="border-t border-border/20 px-3 py-3 space-y-0.5">
        <Link
          href="/"
          onClick={onNavigate}
          className="flex items-center gap-3 rounded-sm px-3 py-2.5 text-[0.8rem] font-light tracking-wide text-muted-foreground transition-all duration-300 hover:bg-foreground/[0.03] hover:text-foreground"
        >
          <LogOut className="size-4 shrink-0" strokeWidth={1.5} />
          Ver tienda
        </Link>
        <form action={logout}>
          <button
            type="submit"
            className="flex w-full items-center gap-3 rounded-sm px-3 py-2.5 text-[0.8rem] font-light tracking-wide text-muted-foreground transition-all duration-300 hover:bg-destructive/5 hover:text-destructive"
          >
            <LogOut className="size-4 shrink-0" strokeWidth={1.5} />
            Cerrar sesión
          </button>
        </form>
      </div>
    </aside>
  )
}

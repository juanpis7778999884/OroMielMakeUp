"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  LayoutDashboard, Package, Boxes, Users, ShoppingCart, Store, ReceiptText,
  Archive, Wallet, Tag, ImageIcon, ImagePlus, Settings, LogOut, Zap, Bell,
  ShieldCheck, ScrollText,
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
    <aside className="admin-sidebar flex h-full w-[272px] flex-col">
      <div className="admin-sidebar-brand px-6 pb-6 pt-7">
        <Link href="/admin" className="inline-flex items-center">
          <BrandLogo size={30} showText={false} />
          <span className="ml-3 flex flex-col leading-none">
            <span className="font-serif text-[1.35rem] font-light tracking-[0.22em] text-[#fff8ed]">OROMIEL</span>
            <span className="mt-1 text-[0.55rem] font-light uppercase tracking-[0.3em] text-[#d9cbb7]/65">Maquillaje &amp; Piel</span>
          </span>
        </Link>
        <div className="mt-5 flex items-center gap-2">
          <span className="size-1.5 rounded-full bg-[#d8b77a] shadow-[0_0_12px_#d8b77a]" />
          <span className="text-[0.6rem] font-semibold uppercase tracking-[0.24em] text-[#d9cbb7]/65">Panel de control</span>
        </div>
      </div>

      <nav className="admin-sidebar-nav flex-1 space-y-1 overflow-y-auto px-4 py-5">
        <p className="px-3 pb-3 text-[0.58rem] font-semibold uppercase tracking-[0.22em] text-[#bba98f]/45">Gestión de tienda</p>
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
                "admin-nav-link group flex items-center gap-3 rounded-xl px-3 py-[11px] text-[0.76rem] font-medium tracking-[0.01em] transition-all duration-300",
                active ? "is-active" : "text-[#d9cbb7]/65 hover:bg-white/[0.055] hover:text-[#fffaf2]",
              )}
            >
              <Icon className="size-[17px] shrink-0 opacity-80 transition-transform duration-300 group-hover:scale-110" strokeWidth={1.65} />
              <span>{label}</span>
              {active && <span className="ml-auto size-1.5 rounded-full bg-[#e3c58e] shadow-[0_0_10px_#e3c58e]" />}
            </Link>
          )
        })}
      </nav>

      <div className="admin-sidebar-footer mx-4 space-y-1 border-t border-white/10 px-1 pb-5 pt-4">
        <Link
          href="/"
          onClick={onNavigate}
          className="admin-nav-link flex items-center gap-3 rounded-xl px-3 py-3 text-[0.76rem] font-medium text-[#d9cbb7]/65 transition-all duration-300 hover:bg-white/[0.055] hover:text-white"
        >
          <Store className="size-[17px]" strokeWidth={1.65} />
          Ver tienda
        </Link>
        <form action={logout}>
          <button
            type="submit"
            className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-[0.76rem] font-medium text-[#d9cbb7]/55 transition-all duration-300 hover:bg-red-400/10 hover:text-red-200"
          >
            <LogOut className="size-[17px]" strokeWidth={1.65} />
            Cerrar sesión
          </button>
        </form>
        <p className="px-3 pt-3 text-[0.55rem] tracking-[0.12em] text-[#bba98f]/35">OROMIEL MAKEUP · ADMIN</p>
      </div>
    </aside>
  )
}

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
  { section: "Resumen", href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { section: "Operación", href: "/admin/pedidos", label: "Pedidos", icon: ShoppingCart },
  { section: "Operación", href: "/admin/ventas", label: "Ventas", icon: Wallet },
  { section: "Operación", href: "/admin/ventas-fisicas", label: "Venta física", icon: Store },
  { section: "Operación", href: "/admin/ventas-fisicas/historial", label: "Historial ventas", icon: ReceiptText },
  { section: "Operación", href: "/admin/cierre-caja", label: "Cierre de caja", icon: Wallet },
  { section: "Operación", href: "/admin/pedidos/archivados", label: "Pedidos archivados", icon: Archive },
  { section: "Operación", href: "/admin/pedidos/cancelados", label: "Pedidos cancelados", icon: Archive },
  { section: "Contenido", href: "/admin/inicio", label: "Imágenes del inicio", icon: ImagePlus },
  { section: "Catálogo", href: "/admin/productos", label: "Productos", icon: Package },
  { section: "Catálogo", href: "/admin/inventario", label: "Inventario", icon: Boxes },
  { section: "Relación con clientes", href: "/admin/clientes", label: "CRM · Clientes", icon: Users },
  { section: "Sistema", href: "/admin/notificaciones", label: "Notificaciones", icon: Bell },
  { section: "Sistema", href: "/admin/auditoria", label: "Auditoría", icon: ScrollText },
  { section: "Sistema", href: "/admin/seguridad", label: "Seguridad y permisos", icon: ShieldCheck },
  { section: "Catálogo", href: "/admin/productos/revision", label: "Modificador rápido", icon: Zap },
  { section: "Catálogo", href: "/admin/categorias", label: "Categorías", icon: Tag },
  { section: "Contenido", href: "/admin/promociones", label: "Promociones", icon: ImageIcon },
  { section: "Sistema", href: "/admin/configuracion", label: "Configuración", icon: Settings },
]

export function AdminSidebar({ onNavigate }: { onNavigate?: () => void } = {}) {
  const pathname = usePathname()

  return (
    <aside className="admin-sidebar flex h-full w-[264px] flex-col">
      <div className="admin-sidebar-brand px-6 pb-5 pt-7">
        <Link href="/admin" className="inline-flex items-center">
          <BrandLogo size={30} showText={false} />
          <span className="ml-3 flex flex-col leading-none">
            <span className="font-serif text-[1.35rem] font-light tracking-[0.22em] text-[#fff8ed]">OROMIEL</span>
            <span className="mt-1 text-[0.55rem] font-light uppercase tracking-[0.3em] text-[#d9cbb7]/65">Maquillaje &amp; Piel</span>
          </span>
        </Link>
        <div className="mt-5 flex items-center gap-2">
          <span className="size-1.5 rounded-full bg-[#d8b77a] " />
          <span className="text-[0.6rem] font-semibold uppercase tracking-[0.24em] text-[#d9cbb7]/65">Panel de control</span>
        </div>
      </div>

      <nav className="admin-sidebar-nav flex-1 space-y-0.5 overflow-y-auto px-3 pb-5 pt-1">
        <p className="px-3 pb-3 text-[0.58rem] font-semibold uppercase tracking-[0.22em] text-[#bba98f]/45">Gestión de tienda</p>
        {links.map(({ section, href, label, icon: Icon }, index) => {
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
            <div key={href}>
              {(index === 0 || links[index - 1].section !== section) && (
                <p className="px-3 pb-2 pt-5 text-[0.57rem] font-semibold uppercase tracking-[0.18em] text-[#c7b69c]/45">{section}</p>
              )}
            <Link
              key={href}
              href={href}
              onClick={onNavigate}
              className={cn(
                "admin-nav-link group flex items-center gap-3 rounded-md px-3 py-[10px] text-[0.75rem] font-medium tracking-[0.01em] transition-colors duration-150",
                active ? "is-active" : "text-[#d9cbb7]/65 hover:bg-white/[0.055] hover:text-[#fffaf2]",
              )}
            >
              <Icon className="size-[17px] shrink-0 opacity-80 transition-transform duration-300 group-hover:translate-x-0.5" strokeWidth={1.65} />
              <span>{label}</span>
              {active && <span className="ml-auto size-1.5 rounded-full bg-[#e3c58e] " />}
            </Link>
            </div>
          )
        })}
      </nav>

      <div className="admin-sidebar-footer mx-4 space-y-1 border-t border-white/10 px-1 pb-5 pt-4">
        <Link
          href="/"
          onClick={onNavigate}
          className="admin-nav-link flex items-center gap-3 rounded-md px-3 py-2.5 text-[0.76rem] font-medium text-[#d9cbb7]/65 transition-all duration-300 hover:bg-white/[0.055] hover:text-white"
        >
          <Store className="size-[17px]" strokeWidth={1.65} />
          Ver tienda
        </Link>
        <form action={logout}>
          <button
            type="submit"
            className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-[0.76rem] font-medium text-[#d9cbb7]/55 transition-all duration-300 hover:bg-red-400/10 hover:text-red-200"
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

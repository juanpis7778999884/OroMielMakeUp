"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Menu, X } from "lucide-react"
import { AdminSidebar } from "@/components/admin/admin-sidebar"
import { BrandLogo } from "@/components/brand-logo"

const FULL_WIDTH_ROUTES = ["/admin/login"]

export function AdminChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const isFullScreen = FULL_WIDTH_ROUTES.includes(pathname)
  const [menuOpen, setMenuOpen] = useState(false)

  // Cierra el menú con Escape y evita que la página de fondo se desplace
  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [menuOpen])

  if (isFullScreen) {
    return <>{children}</>
  }

  return (
    <div className="flex h-dvh overflow-hidden bg-background">
      {/* Barra lateral fija (escritorio) */}
      <div className="hidden lg:block">
        <AdminSidebar />
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Barra superior (celular y tablet) */}
        <header className="flex shrink-0 items-center gap-3 border-b border-border/30 bg-background px-4 py-3 lg:hidden">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className="-ml-2 flex size-10 items-center justify-center rounded-sm text-foreground transition-colors hover:bg-foreground/5"
            aria-label="Abrir menú"
            aria-expanded={menuOpen}
          >
            <Menu className="size-5" strokeWidth={1.5} />
          </button>
          <Link href="/admin" aria-label="Ir al dashboard">
            <BrandLogo size={24} />
          </Link>
        </header>

        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
            {children}
          </div>
        </main>
      </div>

      {/* Cajón del menú (celular y tablet) */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menú de administración">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-[2px]"
            onClick={() => setMenuOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 flex max-w-[85vw] shadow-xl">
            <AdminSidebar onNavigate={() => setMenuOpen(false)} />
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              className="absolute right-[-3rem] top-3 flex size-10 items-center justify-center text-white"
              aria-label="Cerrar menú"
            >
              <X className="size-6" strokeWidth={1.5} />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

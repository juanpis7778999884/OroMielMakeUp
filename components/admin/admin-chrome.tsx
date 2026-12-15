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

  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [menuOpen])

  if (isFullScreen) return <>{children}</>

  return (
    <div className="admin-shell flex h-dvh overflow-hidden bg-background">
      <div className="hidden shrink-0 lg:block">
        <AdminSidebar />
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="admin-mobile-header flex shrink-0 items-center gap-3 px-4 py-3 lg:hidden">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className="flex size-10 items-center justify-center rounded-xl text-foreground transition-colors hover:bg-foreground/5"
            aria-label="Abrir menú"
            aria-expanded={menuOpen}
          >
            <Menu className="size-5" strokeWidth={1.7} />
          </button>
          <Link href="/admin" aria-label="Ir al dashboard">
            <BrandLogo size={25} />
          </Link>
          <span className="ml-auto text-[0.62rem] font-semibold uppercase tracking-[0.2em] text-muted-foreground">Administración</span>
        </header>

        <main className="admin-main flex-1 overflow-y-auto">
          <div className="admin-topbar hidden h-[58px] shrink-0 items-center justify-between border-b px-8 lg:flex">
            <div className="flex items-center gap-2 text-[0.68rem] tracking-[0.08em] text-muted-foreground"><span className="font-medium text-foreground">OROMIEL</span><span className="text-border">/</span><span>Administración</span></div>
            <Link href="/" className="text-[0.68rem] font-medium tracking-[0.04em] text-muted-foreground transition-colors hover:text-foreground">Ver tienda ↗</Link>
          </div>
          <div className="admin-page mx-auto w-full max-w-[1500px] px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
            {children}
          </div>
        </main>
      </div>

      {menuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menú de administración">
          <div
            className="absolute inset-0 bg-[#17110d]/65 backdrop-blur-sm"
            onClick={() => setMenuOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 flex max-w-[88vw] shadow-2xl">
            <AdminSidebar onNavigate={() => setMenuOpen(false)} />
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              className="absolute right-[-3rem] top-3 flex size-10 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-md"
              aria-label="Cerrar menú"
            >
              <X className="size-5" strokeWidth={1.7} />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

"use client"

import { useEffect, useRef } from "react"

/**
 * Brillo dorado que sigue el cursor dentro de su sección (que debe ser `relative`
 * y recortar su contenido). Solo con mouse en escritorio y sin movimiento reducido.
 */
export function GoldGlow() {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const glow = ref.current
    const host = glow?.parentElement
    if (!glow || !host) return
    if (!window.matchMedia("(hover: hover) and (pointer: fine) and (min-width: 1024px) and (prefers-reduced-motion: no-preference)").matches) return

    let frame = 0
    let x = 0
    let y = 0
    const paint = () => {
      frame = 0
      glow.style.transform = `translate3d(${x}px, ${y}px, 0)`
      glow.style.opacity = "1"
    }
    const move = (event: PointerEvent) => {
      const box = host.getBoundingClientRect()
      x = event.clientX - box.left
      y = event.clientY - box.top
      if (!frame) frame = requestAnimationFrame(paint)
    }
    const leave = () => {
      glow.style.opacity = "0"
    }
    host.addEventListener("pointermove", move)
    host.addEventListener("pointerleave", leave)
    return () => {
      host.removeEventListener("pointermove", move)
      host.removeEventListener("pointerleave", leave)
      cancelAnimationFrame(frame)
    }
  }, [])

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none absolute left-0 top-0 z-0 -ml-72 -mt-72 size-[36rem] rounded-full bg-[radial-gradient(closest-side,oklch(0.73_0.125_74/0.22),transparent)] opacity-0 transition-opacity duration-500"
    />
  )
}

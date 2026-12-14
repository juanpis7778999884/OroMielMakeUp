import Link from "next/link"
import { ArrowRight } from "lucide-react"

export function ViewAllLink({ href, children = "Ver todo" }: { href: string; children?: string }) {
  return (
    <Link href={href} className="group inline-flex min-h-11 shrink-0 items-center gap-2 text-[0.85rem] font-medium text-gold-ink">
      <span className="link-underline">{children}</span>
      <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" strokeWidth={1.5} />
    </Link>
  )
}

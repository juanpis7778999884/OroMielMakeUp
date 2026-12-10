import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { BulkImport } from "@/components/admin/bulk-import"

export const revalidate = 0
// Las importaciones masivas pueden tardar: se permite más tiempo en el servidor.
export const maxDuration = 60

export default function ImportPage() {
  const hasAi = Boolean(process.env.ANTHROPIC_API_KEY)

  return (
    <div className="max-w-4xl">
      <Link
        href="/admin/productos"
        className="mb-6 inline-flex items-center gap-2 text-[0.78rem] font-light text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" strokeWidth={1.5} />
        Productos
      </Link>
      <h1 className="font-serif text-2xl font-light text-foreground">Importar fotos en masa</h1>
      <p className="mt-1.5 mb-8 max-w-2xl text-[0.82rem] font-light leading-relaxed text-muted-foreground">
        Sube todas tus fotos de una vez. Cada foto crea un producto en <strong>borrador</strong> (no se ve en la
        tienda). Después solo escribes el precio de cada uno y lo publicas.
      </p>
      <BulkImport hasAi={hasAi} />
    </div>
  )
}

import { Skeleton } from "@/components/ui/skeleton"

export function CatalogSkeleton() {
  return (
    <div aria-busy="true" aria-label="Cargando catálogo" className="mx-auto max-w-[1600px] px-4 pb-16 sm:px-8 lg:px-14">
      <Skeleton className="mb-4 mt-7 h-10 w-48 sm:mt-12 sm:h-14 sm:w-72" />
      <Skeleton className="h-12 w-full rounded-full" />
      <div className="mt-2 flex gap-2 overflow-hidden">
        {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-11 w-24 shrink-0 rounded-full" />)}
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-8 pt-5 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="min-w-0">
            <Skeleton className="aspect-[4/5] w-full" />
            <Skeleton className="mt-3 h-5 w-3/4" />
            <Skeleton className="mt-2 h-4 w-1/3" />
            <Skeleton className="mt-3 h-11 w-full rounded-full" />
          </div>
        ))}
      </div>
    </div>
  )
}

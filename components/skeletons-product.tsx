import { Skeleton } from "@/components/ui/skeleton"

export function ProductDetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="Cargando producto" className="mx-auto max-w-[1400px] px-5 pb-12 pt-3 sm:px-8 sm:pt-6 lg:px-14">
      <Skeleton className="mb-6 h-5 w-48" />
      <div className="grid grid-cols-1 gap-7 lg:grid-cols-2 lg:gap-14">
        <Skeleton className="aspect-square w-full sm:mx-auto sm:aspect-[4/5] sm:max-w-xl lg:max-w-none" />
        <div className="flex flex-col gap-4">
          <Skeleton className="h-10 w-3/4" />
          <Skeleton className="h-8 w-1/3" />
          <Skeleton className="h-12 w-full rounded-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      </div>
    </div>
  )
}

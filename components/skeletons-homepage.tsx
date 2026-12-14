import { Skeleton } from "@/components/ui/skeleton"

export function HomepageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Cargando inicio" className="mx-auto grid max-w-[1600px] grid-cols-1 items-center gap-12 px-5 pb-20 pt-10 sm:px-8 lg:grid-cols-[1.15fr_0.85fr] lg:px-14 lg:pt-20">
      <div className="flex flex-col gap-5">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-28 w-full max-w-xl sm:h-44" />
        <Skeleton className="h-5 w-full max-w-sm" />
        <Skeleton className="h-13 w-full rounded-full sm:w-56" />
      </div>
      <Skeleton className="arch mx-auto aspect-[4/5] w-full max-w-md" />
    </div>
  )
}

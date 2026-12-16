import { createClient } from "@/lib/supabase/server"
import { HomepageImageManager } from "@/components/admin/homepage-image-manager"
import { getFeaturedProducts, getNewArrivals } from "@/lib/data"
import { productPhotos } from "@/lib/home-images"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"

export const revalidate = 0

export default async function AdminHomepagePage() {
 const supabase=await createClient()
 const [{data,error},featured,arrivals]=await Promise.all([
  supabase.from("homepage_images").select("*").order("sort_order",{ascending:true}),
  getFeaturedProducts(8),
  getNewArrivals(8),
 ])
 if(error)throw new Error(error.message)
 const catalogPhotos=productPhotos(featured.length?featured:arrivals)
 return <div>
  <div className="mb-5"><Link href="/admin" className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"><ArrowLeft className="size-4"/>Volver al panel de administración</Link></div>
  <div className="mb-8"><h1 className="font-serif text-2xl font-light text-foreground">Imágenes del inicio</h1><p className="mt-1.5 max-w-2xl text-[0.82rem] font-light text-muted-foreground">Aquí están todas las fotos que aparecen en el inicio: la portada (grande y pequeña) y “Nuestro rincón”. Edítalas, reemplázalas, ocúltalas o cámbialas de orden cuando quieras. Las fotos de “Recién llegados” y “Destacados” se cambian desde Productos.</p></div>
  <HomepageImageManager initialImages={data??[]} catalogPhotos={catalogPhotos}/>
 </div>
}

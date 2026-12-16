import { createClient } from "@/lib/supabase/server"
import { HomepageImageManager } from "@/components/admin/homepage-image-manager"
import { getFeaturedProducts, getNewArrivals } from "@/lib/data"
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
 const suggestedImages=[...featured,...arrivals]
  .filter((product)=>product.product_images?.[0]?.url)
  .filter((product,index,all)=>all.findIndex((item)=>item.product_images?.[0]?.url===product.product_images?.[0]?.url)===index)
  .slice(0,12)
  .map((product)=>({id:product.id,title:product.name,image_url:product.product_images![0].url}))
 return <div>
  <div className="mb-5"><Link href="/admin" className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"><ArrowLeft className="size-4"/>Volver al panel de administración</Link></div>
  <div className="mb-8"><h1 className="font-serif text-2xl font-light text-foreground">Imágenes del inicio</h1><p className="mt-1.5 max-w-2xl text-[0.82rem] font-light text-muted-foreground">Administra las fotografías del banner principal: agrega, reemplaza, oculta, elimina o cambia su orden sin modificar código.</p></div>
  <HomepageImageManager initialImages={data??[]} suggestedImages={suggestedImages}/>
 </div>
}

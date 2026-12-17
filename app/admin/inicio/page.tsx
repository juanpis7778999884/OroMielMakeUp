import { createClient } from "@/lib/supabase/server"
import { HomepageImageManager } from "@/components/admin/homepage-image-manager"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"

export const revalidate = 0

export default async function AdminHomepagePage() {
 const supabase=await createClient()
 const [{data,error},{data:products}]=await Promise.all([
  supabase.from("homepage_images").select("*").order("sort_order",{ascending:true}),
  supabase.from("products").select("id,name,product_images(url,sort_order)").order("created_at",{ascending:false}).limit(200),
 ])
 if(error)throw new Error(error.message)
 const catalogPhotos=(products??[]).flatMap(p=>{const first=[...(p.product_images??[])].sort((x,y)=>x.sort_order-y.sort_order)[0];return first?.url?[{id:p.id,title:p.name,url:first.url}]:[]})
 return <div>
  <div className="mb-5"><Link href="/admin" className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"><ArrowLeft className="size-4"/>Volver al panel de administración</Link></div>
  <div className="mb-8"><h1 className="font-serif text-2xl font-light text-foreground">Imágenes del inicio</h1><p className="mt-1.5 max-w-2xl text-[0.82rem] font-light text-muted-foreground">Aquí están todas las fotos que aparecen en el inicio. Agrega, edita, oculta, elimina o cambia el orden cuando quieras: nada se agrega automáticamente. Los productos del inicio se eligen con el interruptor “Destacado” o “Más vendido” en cada producto.</p></div>
  <HomepageImageManager initialImages={data??[]} catalogPhotos={catalogPhotos}/>
 </div>
}

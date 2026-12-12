import { createClient } from "@/lib/supabase/server"
import { HomepageImageManager } from "@/components/admin/homepage-image-manager"

export const revalidate = 0

export default async function AdminHomepagePage() {
 const supabase=await createClient()
 const {data,error}=await supabase.from("homepage_images").select("*").order("sort_order",{ascending:true})
 if(error)throw new Error(error.message)
 return <div>
  <div className="mb-8"><h1 className="font-serif text-2xl font-light text-foreground">Imágenes del inicio</h1><p className="mt-1.5 max-w-2xl text-[0.82rem] font-light text-muted-foreground">Administra las fotografías del banner principal: agrega, reemplaza, oculta, elimina o cambia su orden sin modificar código.</p></div>
  <HomepageImageManager initialImages={data??[]}/>
 </div>
}

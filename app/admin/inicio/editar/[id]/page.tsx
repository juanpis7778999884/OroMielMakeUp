import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { HomepageImageEditor } from "@/components/admin/homepage-image-editor"

export const revalidate = 0

export default async function EditHomepageImagePage({params}:{params:Promise<{id:string}>}) {
 const {id}=await params
 const supabase=await createClient()
 const {data,error}=await supabase.from("homepage_images").select("*").eq("id",id).maybeSingle()
 if(error)throw new Error(error.message)
 if(!data)notFound()
 return <div><div className="mb-5"><Link href="/admin/inicio" className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4"/>Volver a todas las fotografías</Link></div><HomepageImageEditor image={data}/></div>
}

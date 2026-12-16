"use client"

import { useRef, useState } from "react"
import Image from "next/image"
import { ArrowDown, ArrowUp, ImagePlus, Loader2, Trash2, Eye, EyeOff, RefreshCw } from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"

type HomeImage = { id:string; title:string; image_url:string; sort_order:number; is_active:boolean }
type SuggestedImage = { id:string; title:string; image_url:string }

export function HomepageImageManager({ initialImages, suggestedImages = [] }: { initialImages:HomeImage[]; suggestedImages?:SuggestedImage[] }) {
 const [images,setImages]=useState(initialImages)
 const [title,setTitle]=useState("")
 const [file,setFile]=useState<File|null>(null)
 const [busy,setBusy]=useState(false)
 const [message,setMessage]=useState("")
 const inputRef=useRef<HTMLInputElement>(null)
 function returnToList() { document.getElementById("fotografias-del-inicio")?.scrollIntoView({behavior:"smooth",block:"start"}) }

 async function storeFile(selected:File) {
  if(!selected.type.startsWith("image/")||selected.size>10*1024*1024) throw new Error("Selecciona una imagen válida de máximo 10 MB.")
  const supabase=createClient()
  const ext=selected.name.split(".").pop()?.toLowerCase()||"jpg"
  const path=`homepage/${crypto.randomUUID()}.${ext}`
  const {error}=await supabase.storage.from("promotion-images").upload(path,selected,{contentType:selected.type,upsert:false})
  if(error) throw error
  return {url:supabase.storage.from("promotion-images").getPublicUrl(path).data.publicUrl,path}
 }
 async function addSuggestedImage(item:SuggestedImage) {
  if(images.some((image)=>image.image_url===item.image_url)){setMessage("Esta fotografía ya está agregada.");return}
  setBusy(true);setMessage("")
  try {
   const supabase=createClient()
   const {data,error}=await supabase.from("homepage_images").insert({title:item.title,image_url:item.image_url,sort_order:images.length,is_active:true}).select("*").single()
   if(error)throw error
   setImages(current=>[...current,data as HomeImage])
   setMessage("Fotografía agregada al inicio. Puedes reemplazarla cuando quieras.")
   returnToList()
  }catch(e){setMessage(e instanceof Error?e.message:"No se pudo agregar la fotografía.")}
  finally{setBusy(false)}
 }
 async function addImage() {
  if(!file){setMessage("Selecciona una imagen primero.");return}
  setBusy(true);setMessage("")
  try {
   const supabase=createClient();const stored=await storeFile(file)
   const {data,error}=await supabase.from("homepage_images").insert({title:title.trim()||"Imagen de inicio",image_url:stored.url,sort_order:images.length,is_active:true}).select("*").single()
   if(error){await supabase.storage.from("promotion-images").remove([stored.path]);throw error}
   setImages(current=>[...current,data as HomeImage]);setTitle("");setFile(null);if(inputRef.current)inputRef.current.value=""
   setMessage("Imagen agregada correctamente.");returnToList()
  } catch(e){setMessage(e instanceof Error?e.message:"No se pudo agregar la imagen.")}
  finally{setBusy(false)}
 }
 async function replaceImage(item:HomeImage,selected:File) {
  setBusy(true);setMessage("")
  try {
   const supabase=createClient();const stored=await storeFile(selected)
   const {error}=await supabase.from("homepage_images").update({image_url:stored.url}).eq("id",item.id)
   if(error){await supabase.storage.from("promotion-images").remove([stored.path]);throw error}
   setImages(current=>current.map(x=>x.id===item.id?{...x,image_url:stored.url}:x))
   const marker="/object/public/promotion-images/"
   try{const u=new URL(item.image_url);const i=u.pathname.indexOf(marker);if(i>=0)await supabase.storage.from("promotion-images").remove([decodeURIComponent(u.pathname.slice(i+marker.length))])}catch{}
   setMessage("Fotografía reemplazada.");returnToList()
  }catch(e){setMessage(e instanceof Error?e.message:"No se pudo reemplazar la imagen.")}
  finally{setBusy(false)}
 }
 async function patch(item:HomeImage,changes:Partial<HomeImage>) {
  setBusy(true);setMessage("")
  const supabase=createClient();const {error}=await supabase.from("homepage_images").update(changes).eq("id",item.id)
  if(error)setMessage(error.message);else {setImages(current=>current.map(x=>x.id===item.id?{...x,...changes}:x));returnToList()}
  setBusy(false)
 }
 async function remove(item:HomeImage) {
  if(!window.confirm("¿Eliminar esta imagen del inicio?"))return
  setBusy(true);setMessage("");const supabase=createClient()
  const {error}=await supabase.from("homepage_images").delete().eq("id",item.id)
  if(error){setMessage(error.message);setBusy(false);return}
  const marker="/object/public/promotion-images/"
  try{const u=new URL(item.image_url);const i=u.pathname.indexOf(marker);if(i>=0)await supabase.storage.from("promotion-images").remove([decodeURIComponent(u.pathname.slice(i+marker.length))])}catch{}
  const remaining=images.filter(x=>x.id!==item.id).map((x,i)=>({...x,sort_order:i}))
  setImages(remaining);await Promise.all(remaining.map(x=>supabase.from("homepage_images").update({sort_order:x.sort_order}).eq("id",x.id)))
  setBusy(false);setMessage("Imagen eliminada.");returnToList()
 }
 async function move(index:number,delta:number) {
  const next=[...images];const target=index+delta;if(target<0||target>=next.length)return
  ;[next[index],next[target]]=[next[target],next[index]]
  const ordered=next.map((x,i)=>({...x,sort_order:i}));setImages(ordered);setBusy(true)
  const supabase=createClient();const results=await Promise.all(ordered.map(x=>supabase.from("homepage_images").update({sort_order:x.sort_order}).eq("id",x.id)))
  const failed=results.find(x=>x.error);if(failed?.error)setMessage(failed.error.message);else returnToList();setBusy(false)
 }
 return <div className="space-y-6">
  <div className="flex justify-end"><a href="#fotografias-del-inicio" className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">Volver al listado de fotografías</a></div>
  <section className="border border-border/40 p-5">
   <h2 className="font-serif text-lg">Agregar fotografía</h2>
   <p className="mt-1 text-xs text-muted-foreground">La primera foto activa se usa en la portada y las tres primeras también aparecen en “Nuestro rincón”. Puedes agregar fotos propias, reemplazarlas, ocultarlas y ordenarlas.</p>
   <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1.2fr_auto]">
    <input value={title} onChange={e=>setTitle(e.target.value)} placeholder="Nombre de la fotografía" className="h-10 border border-border/50 bg-background px-3 text-sm"/>
    <input ref={inputRef} type="file" accept="image/*" onChange={e=>setFile(e.target.files?.[0]??null)} className="h-10 w-full border border-border/50 bg-background p-1.5 text-xs"/>
    <Button onClick={addImage} disabled={busy||!file} className="h-10">{busy?<Loader2 className="size-4 animate-spin"/>:<ImagePlus className="size-4"/>}Subir imagen</Button>
   </div>
  </section>
  {message&&<p role="status" className="border border-border/40 bg-secondary/30 px-4 py-3 text-sm">{message}</p>}
  <div id="fotografias-del-inicio" className="flex items-center justify-between scroll-mt-6"><h2 className="font-serif text-lg">Fotografías del inicio</h2><span className="text-xs text-muted-foreground">{images.length} en total</span></div>
  {!images.length&&suggestedImages.length>0&&<section className="space-y-3"><div><h3 className="font-serif text-base">Fotografías que ya usa tu tienda</h3><p className="mt-1 text-xs text-muted-foreground">Puedes añadir cualquiera de estas fotos al mosaico del inicio y después reemplazarla por otra imagen sin cambiar la foto del producto.</p></div><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{suggestedImages.map(item=><article key={item.id} className="overflow-hidden border border-border/40"><div className="relative aspect-[4/3] bg-secondary/40"><Image src={item.image_url} alt={item.title} fill sizes="(max-width:768px) 50vw,25vw" className="object-contain p-3" unoptimized/></div><div className="flex items-center justify-between gap-2 p-3"><span className="min-w-0 truncate text-xs">{item.title}</span><Button size="sm" disabled={busy} onClick={()=>addSuggestedImage(item)}>Agregar</Button></div></article>)}</div></section>}
  {!images.length?<div className="border border-dashed border-border/50 p-8 text-center text-sm text-muted-foreground">Todavía no hay fotos personalizadas. Agrega una de las fotografías de tu tienda o sube cualquier imagen desde tu computador.</div>:
   <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{images.map((item,index)=><article key={item.id} className="overflow-hidden border border-border/40">
    <div className="relative aspect-[4/3] bg-secondary/50"><Image src={item.image_url} alt={item.title} fill sizes="(max-width:768px) 100vw,33vw" className="object-cover" unoptimized/><span className="absolute left-2 top-2 bg-background/90 px-2 py-1 text-xs">#{index+1}</span>{!item.is_active&&<span className="absolute bottom-2 left-2 bg-background/90 px-2 py-1 text-xs">Oculta</span>}</div>
    <div className="space-y-3 p-3">
     <input value={item.title} onChange={e=>setImages(curr=>curr.map(x=>x.id===item.id?{...x,title:e.target.value}:x))} onBlur={e=>{if(e.target.value!==item.title)patch(item,{title:e.target.value})}} className="h-9 w-full border border-border/40 bg-background px-2 text-sm"/>
     <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex gap-1"><Button size="icon-sm" variant="outline" disabled={busy||index===0} onClick={()=>move(index,-1)} aria-label="Mover arriba"><ArrowUp className="size-4"/></Button><Button size="icon-sm" variant="outline" disabled={busy||index===images.length-1} onClick={()=>move(index,1)} aria-label="Mover abajo"><ArrowDown className="size-4"/></Button></div>
      <div className="flex gap-1">
       <label className="inline-flex h-8 cursor-pointer items-center gap-1 border border-border/50 px-2 text-xs hover:bg-secondary"><RefreshCw className="size-3.5"/>Reemplazar<input type="file" accept="image/*" className="hidden" disabled={busy} onChange={e=>{const f=e.target.files?.[0];if(f)void replaceImage(item,f);e.currentTarget.value=""}}/></label>
       <Button size="sm" variant="outline" disabled={busy} onClick={()=>patch(item,{is_active:!item.is_active})}>{item.is_active?<EyeOff className="mr-1 size-3.5"/>:<Eye className="mr-1 size-3.5"/>}{item.is_active?"Ocultar":"Mostrar"}</Button>
       <Button size="icon-sm" variant="destructive" disabled={busy} onClick={()=>remove(item)} aria-label="Eliminar"><Trash2 className="size-4"/></Button>
      </div>
     </div>
    </div>
   </article>)}</div>}
 </div>
}

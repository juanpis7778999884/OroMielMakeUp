"use client"

import { useRef, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { ImagePlus, Loader2, Pencil } from "lucide-react"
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
 async function addSuggestedImage(item:SuggestedImage) {
  if(images.some(image=>image.image_url===item.image_url)){setMessage("Esta fotografía ya está agregada.");return}
  setBusy(true);setMessage("")
  try { const supabase=createClient();const {data,error}=await supabase.from("homepage_images").insert({title:item.title,image_url:item.image_url,sort_order:images.length,is_active:true}).select("*").single();if(error)throw error;setImages(current=>[...current,data as HomeImage]);setMessage("Fotografía agregada al inicio.") }
  catch(e){setMessage(e instanceof Error?e.message:"No se pudo agregar la fotografía.")}finally{setBusy(false)}
 }
 async function addImage() {
  if(!file){setMessage("Selecciona una imagen primero.");return}
  if(!file.type.startsWith("image/")||file.size>10*1024*1024){setMessage("Selecciona una imagen válida de máximo 10 MB.");return}
  setBusy(true);setMessage("")
  try { const supabase=createClient();const ext=file.name.split(".").pop()?.toLowerCase()||"jpg";const path=`homepage/${crypto.randomUUID()}.${ext}`;const {error:uploadError}=await supabase.storage.from("promotion-images").upload(path,file,{contentType:file.type,upsert:false});if(uploadError)throw uploadError;const url=supabase.storage.from("promotion-images").getPublicUrl(path).data.publicUrl;const {data,error}=await supabase.from("homepage_images").insert({title:title.trim()||"Imagen de inicio",image_url:url,sort_order:images.length,is_active:true}).select("*").single();if(error){await supabase.storage.from("promotion-images").remove([path]);throw error};setImages(current=>[...current,data as HomeImage]);setTitle("");setFile(null);if(inputRef.current)inputRef.current.value="";setMessage("Imagen agregada correctamente.") }
  catch(e){setMessage(e instanceof Error?e.message:"No se pudo agregar la imagen.")}finally{setBusy(false)}
 }
 return <div className="space-y-6">
  <section className="border border-border/40 p-5"><h2 className="font-serif text-lg">Agregar fotografía</h2><p className="mt-1 text-xs text-muted-foreground">Sube una imagen desde tu computador o agrega una fotografía que ya utiliza tu tienda.</p><div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1.2fr_auto]"><input value={title} onChange={e=>setTitle(e.target.value)} placeholder="Nombre de la fotografía" className="h-10 border border-border/50 bg-background px-3 text-sm"/><input ref={inputRef} type="file" accept="image/*" onChange={e=>setFile(e.target.files?.[0]??null)} className="h-10 w-full border border-border/50 bg-background p-1.5 text-xs"/><Button onClick={addImage} disabled={busy||!file} className="h-10">{busy?<Loader2 className="size-4 animate-spin"/>:<ImagePlus className="size-4"/>}Subir imagen</Button></div></section>
  {message&&<p role="status" className="border border-border/40 bg-secondary/30 px-4 py-3 text-sm">{message}</p>}
  <div id="fotografias-del-inicio" className="flex items-center justify-between"><h2 className="font-serif text-lg">Todas las fotografías del inicio</h2><span className="text-xs text-muted-foreground">{images.length} en total</span></div>
  {!images.length&&suggestedImages.length>0&&<section className="space-y-3"><div><h3 className="font-serif text-base">Fotografías que ya usa tu tienda</h3><p className="mt-1 text-xs text-muted-foreground">Agrega cualquiera de estas imágenes al inicio.</p></div><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{suggestedImages.map(item=><article key={item.id} className="overflow-hidden border border-border/40"><div className="relative aspect-[4/3] bg-secondary/40"><Image src={item.image_url} alt={item.title} fill sizes="(max-width:768px) 50vw,25vw" className="object-contain p-3" unoptimized/></div><div className="flex items-center justify-between gap-2 p-3"><span className="min-w-0 truncate text-xs">{item.title}</span><Button size="sm" disabled={busy} onClick={()=>addSuggestedImage(item)}>Agregar</Button></div></article>)}</div></section>}
  {!images.length?<div className="border border-dashed border-border/50 p-8 text-center text-sm text-muted-foreground">Todavía no hay fotografías personalizadas.</div>:<div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{images.map((item,index)=><article key={item.id} className="overflow-hidden border border-border/40"><div className="relative aspect-[4/3] bg-secondary/50"><Image src={item.image_url} alt={item.title} fill sizes="(max-width:768px) 100vw,33vw" className="object-cover" unoptimized/><span className="absolute left-2 top-2 bg-background/90 px-2 py-1 text-xs">#{index+1}</span>{!item.is_active&&<span className="absolute bottom-2 left-2 bg-background/90 px-2 py-1 text-xs">Oculta</span>}</div><div className="flex items-center justify-between gap-2 p-3"><div className="min-w-0"><p className="truncate text-sm font-medium">{item.title}</p><p className="text-xs text-muted-foreground">{item.is_active?"Visible en el inicio":"Oculta"}</p></div><Link href={`/admin/inicio/editar/${item.id}`} className="inline-flex h-8 items-center gap-1 rounded-sm bg-primary px-2.5 text-xs font-medium text-primary-foreground hover:opacity-90"><Pencil className="size-3.5"/>Editar foto</Link></div></article>)}</div>}
 </div>
}

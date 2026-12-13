"use client"

import { MessageCircle } from "lucide-react"
const labels: Record<string,string> = { nuevo:"Pendiente",confirmado:"Confirmado",preparando:"En proceso",enviado:"Enviado",entregado:"Entregado",cancelado:"Cancelado" }
export function OrderWhatsAppButton({orderId,orderNumber,customerName,phone,status,total,city,tracking}:{orderId:string;orderNumber:string;customerName:string;phone:string;status:string;total:number;city:string;tracking?:string|null}) {
  const money = Number(total).toLocaleString("es-CO")
  const messages: Record<string,string> = {
    nuevo:"Hola "+customerName+" 💛 Hemos recibido tu pedido "+orderNumber+" en OroMiel MakeUp. Actualmente está pendiente de confirmación. Te estaremos informando sobre su avance. ¡Gracias por elegirnos!",
    confirmado:"¡Hola "+customerName+"! ✨ Tu pedido "+orderNumber+" ha sido confirmado. El total actualizado es $"+money+". Pronto comenzaremos a prepararlo. ¡Gracias por tu compra!",
    preparando:"¡Hola "+customerName+"! 💄 Tu pedido "+orderNumber+" ya está en proceso de preparación. Estamos alistando tus productos con mucho cuidado. ¡Te avisaremos cuando sea enviado!",
    enviado:"¡Hola "+customerName+"! 📦 Tu pedido "+orderNumber+" ya fue enviado"+(city?" con destino a "+city:"")+". "+(tracking?"Información de seguimiento: "+tracking+". ":"")+"Esperamos que disfrutes muchísimo tus productos. Gracias por confiar en OroMiel MakeUp. ¡Esperamos verte pronto! 💛",
    entregado:"¡Hola "+customerName+"! 💛 Esperamos que hayas recibido muy bien tu pedido "+orderNumber+". Gracias por comprar en OroMiel MakeUp. ¡Será un gusto atenderte nuevamente!",
    cancelado:"Hola "+customerName+". Te informamos que tu pedido "+orderNumber+" fue cancelado. Si tienes alguna duda, estamos atentos para ayudarte. OroMiel MakeUp."
  }
  const text = messages[status] || ("Hola "+customerName+", te compartimos una actualización de tu pedido "+orderNumber+": "+(labels[status]||status)+".")
  const digits = phone.replace(/\D/g,"")
  const normalized = digits.length === 10 ? "57" + digits : digits
  return <a onClick={() => { void fetch("/api/orders",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({orderId,action:"notification_prepared",status,phone,message:text}),keepalive:true}).catch(()=>undefined) }} href={"https://wa.me/"+normalized+"?text="+encodeURIComponent(text)} target="_blank" rel="noreferrer" className="inline-flex min-h-9 items-center gap-2 border border-[#159b50]/30 px-3 text-xs text-[#159b50] hover:bg-[#159b50]/5"><MessageCircle className="size-3.5"/> WhatsApp · {labels[status]||status}</a>
}

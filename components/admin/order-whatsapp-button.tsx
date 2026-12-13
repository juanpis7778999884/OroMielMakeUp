"use client"

import { MessageCircle } from "lucide-react"

const labels: Record<string,string> = { nuevo:"Pendiente",confirmado:"Confirmado",preparando:"En proceso",enviado:"Enviado",entregado:"Entregado",cancelado:"Cancelado" }
type Item = { name: string; quantity: number; lineTotal: number }

export function OrderWhatsAppButton({orderId,orderNumber,customerName,phone,status,total,subtotal,shippingCost,items,city,tracking}:{orderId:string;orderNumber:string;customerName:string;phone:string;status:string;total:number;subtotal:number;shippingCost:number|null;items:Item[];city:string;tracking?:string|null}) {
  const money = (value:number) => Number(value || 0).toLocaleString("es-CO")
  const itemLines = items.map(item => "• "+item.name+" × "+item.quantity+" — $"+money(item.lineTotal)).join("\n")
  const orderDetails = "\n\n🛍️ *Tu pedido:*\n"+(itemLines || "Detalle de productos no disponible")+
    "\n\nSubtotal: $"+money(subtotal)+
    "\nEnvío: "+(shippingCost === null ? "Pendiente de cotización" : "$"+money(shippingCost))+
    "\n*TOTAL: $"+money(total)+"*"
  const messages: Record<string,string> = {
    nuevo:"Hola "+customerName+" 💛 Hemos recibido tu pedido "+orderNumber+" en OroMiel MakeUp. Actualmente está pendiente de confirmación. Te estaremos informando sobre su avance."+orderDetails+"\n\n¡Gracias por elegirnos!",
    confirmado:"¡Hola "+customerName+"! ✨ Tu pedido "+orderNumber+" ha sido confirmado."+orderDetails+"\n\nPronto comenzaremos a prepararlo. ¡Gracias por tu compra!",
    preparando:"¡Hola "+customerName+"! 💄 Tu pedido "+orderNumber+" ya está en proceso de preparación."+orderDetails+"\n\nEstamos alistando tus productos con mucho cuidado. ¡Te avisaremos cuando sea enviado!",
    enviado:"¡Hola "+customerName+"! 📦 Tu pedido "+orderNumber+" ya fue enviado"+(city?" con destino a "+city:"")+"."+orderDetails+"\n\n"+(tracking?"Información de seguimiento: "+tracking+". ":"")+"Gracias por confiar en OroMiel MakeUp. ¡Esperamos verte pronto! 💛",
    entregado:"¡Hola "+customerName+"! 💛 Esperamos que hayas recibido muy bien tu pedido "+orderNumber+"."+orderDetails+"\n\nGracias por comprar en OroMiel MakeUp. ¡Será un gusto atenderte nuevamente!",
    cancelado:"Hola "+customerName+". Te informamos que tu pedido "+orderNumber+" fue cancelado."+orderDetails+"\n\nSi tienes alguna duda, estamos atentos para ayudarte. OroMiel MakeUp."
  }
  const text = messages[status] || ("Hola "+customerName+", te compartimos una actualización de tu pedido "+orderNumber+": "+(labels[status]||status)+"."+orderDetails)
  const digits = phone.replace(/\D/g,"")
  const normalized = digits.length === 10 ? "57" + digits : digits
  return <a onClick={() => { void fetch("/api/orders",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({orderId,action:"notification_prepared",status,phone,message:text}),keepalive:true}).catch(()=>undefined) }} href={"https://wa.me/"+normalized+"?text="+encodeURIComponent(text)} target="_blank" rel="noreferrer" className="inline-flex min-h-9 items-center gap-2 border border-[#159b50]/30 px-3 text-xs text-[#159b50] hover:bg-[#159b50]/5"><MessageCircle className="size-3.5"/> WhatsApp · {labels[status]||status}</a>
}

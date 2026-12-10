import type { Metadata } from "next"
import { SiteShell } from "@/components/site-shell"
import { LegalPage, type LegalSection } from "@/components/pages/legal-page"
import { getSettings } from "@/lib/data"

export const revalidate = 3600

const SITE_URL = "https://oromielmakeup.com"

export const metadata: Metadata = {
  title: "Política de Privacidad",
  description:
    "Cómo Oromiel Makeup trata los datos personales de quienes visitan el sitio, conforme a la Ley 1581 de 2012 de Colombia.",
  alternates: { canonical: `${SITE_URL}/privacidad` },
  openGraph: {
    type: "website",
    locale: "es_CO",
    url: `${SITE_URL}/privacidad`,
    siteName: "Oromiel Makeup",
    title: "Política de Privacidad | Oromiel Makeup",
  },
}

const sections: LegalSection[] = [
  {
    title: "Quién es el responsable",
    body: (
      <p>
        Oromiel Makeup, tienda de maquillaje y cuidado de la piel ubicada en El Carmen de
        Chucurí, Santander (Colombia), es la responsable del tratamiento de los datos
        personales descritos en esta política. Puedes contactarnos por WhatsApp o en la
        página de contacto del sitio.
      </p>
    ),
  },
  {
    title: "Qué datos recopilamos",
    body: (
      <>
        <p>
          Este sitio es un catálogo: no tiene carrito de compras, pagos en línea ni registro
          de clientes. Por eso recopilamos muy poca información:
        </p>
        <ul>
          <li>
            <strong>Datos que nos envías tú:</strong> cuando nos escribes por WhatsApp, vemos
            tu número de teléfono, tu nombre de perfil y el contenido del mensaje.
          </li>
          <li>
            <strong>Datos de uso anónimos:</strong> contamos cuántas veces se ve un producto y
            cuántas veces se pulsa el botón de WhatsApp. Estos contadores no están asociados a
            ninguna persona.
          </li>
          <li>
            <strong>Analítica del sitio:</strong> usamos Vercel Analytics para medir visitas de
            forma agregada. No usa cookies de seguimiento publicitario.
          </li>
        </ul>
      </>
    ),
  },
  {
    title: "Para qué usamos los datos",
    body: (
      <ul>
        <li>Responder tus preguntas y atender tus pedidos por WhatsApp.</li>
        <li>Confirmar disponibilidad, precios y coordinar la entrega o recogida.</li>
        <li>Entender qué productos interesan más para mejorar el catálogo.</li>
        <li>Mantener la seguridad y el buen funcionamiento del sitio.</li>
      </ul>
    ),
  },
  {
    title: "Terceros que intervienen",
    body: (
      <>
        <p>Para operar el sitio usamos proveedores que pueden procesar datos técnicos:</p>
        <ul>
          <li>Vercel (alojamiento y analítica).</li>
          <li>Supabase (base de datos e imágenes del catálogo).</li>
          <li>WhatsApp / Meta (los mensajes que nos envías se rigen también por sus políticas).</li>
        </ul>
        <p>No vendemos ni cedemos tus datos personales a terceros con fines comerciales.</p>
      </>
    ),
  },
  {
    title: "Tus derechos",
    body: (
      <>
        <p>
          Conforme a la Ley 1581 de 2012 y sus decretos reglamentarios, como titular de los
          datos tienes derecho a:
        </p>
        <ul>
          <li>Conocer, actualizar y rectificar tus datos personales.</li>
          <li>Solicitar prueba de la autorización que nos hayas dado.</li>
          <li>Ser informado sobre el uso que se ha dado a tus datos.</li>
          <li>Solicitar la supresión de tus datos y revocar la autorización.</li>
          <li>
            Presentar quejas ante la Superintendencia de Industria y Comercio (SIC) por
            infracciones a la normativa de protección de datos.
          </li>
        </ul>
        <p>
          Para ejercer estos derechos escríbenos por WhatsApp. Responderemos tu solicitud en
          los plazos que establece la ley.
        </p>
      </>
    ),
  },
  {
    title: "Conservación y seguridad",
    body: (
      <p>
        Conservamos los datos solo el tiempo necesario para atenderte y cumplir obligaciones
        legales. Aplicamos medidas razonables de seguridad: conexión cifrada (HTTPS), acceso
        restringido al panel administrativo y almacenamiento en proveedores con controles de
        seguridad reconocidos.
      </p>
    ),
  },
  {
    title: "Menores de edad",
    body: (
      <p>
        El sitio no está dirigido a menores de edad y no recopilamos datos de ellos de forma
        intencional. Si crees que un menor nos envió información, escríbenos para eliminarla.
      </p>
    ),
  },
  {
    title: "Cambios en esta política",
    body: (
      <p>
        Podemos actualizar esta política cuando cambie el sitio o la normativa. La fecha de
        &ldquo;última actualización&rdquo; indica la versión vigente.
      </p>
    ),
  },
]

export default async function PrivacyPage() {
  const settings = await getSettings()

  return (
    <SiteShell settings={settings}>
      <LegalPage
        eyebrow="Tus datos"
        title="Política de Privacidad"
        updated="diciembre de 2026"
        intro="En Oromiel Makeup respetamos tu privacidad. Aquí te explicamos, de forma sencilla, qué información tratamos cuando visitas este sitio o nos escribes."
        sections={sections}
      />
    </SiteShell>
  )
}

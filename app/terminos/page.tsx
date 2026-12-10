import type { Metadata } from "next"
import { SiteShell } from "@/components/site-shell"
import { LegalPage, type LegalSection } from "@/components/pages/legal-page"
import { getSettings } from "@/lib/data"

export const revalidate = 3600

const SITE_URL = "https://oromielmakeup.com"

export const metadata: Metadata = {
  title: "Términos y Condiciones",
  description:
    "Condiciones de uso del sitio, precios, disponibilidad, pedidos por WhatsApp y cambios o devoluciones de Oromiel Makeup.",
  alternates: { canonical: `${SITE_URL}/terminos` },
  openGraph: {
    type: "website",
    locale: "es_CO",
    url: `${SITE_URL}/terminos`,
    siteName: "Oromiel Makeup",
    title: "Términos y Condiciones | Oromiel Makeup",
  },
}

const sections: LegalSection[] = [
  {
    title: "Aceptación",
    body: (
      <p>
        Al navegar por este sitio aceptas estos términos. Si no estás de acuerdo con alguno,
        te pedimos que no uses el sitio.
      </p>
    ),
  },
  {
    title: "Qué es este sitio",
    body: (
      <p>
        Es un catálogo en línea de Oromiel Makeup. No vendemos ni cobramos a través del sitio:
        los pedidos se coordinan directamente con nosotros por WhatsApp.
      </p>
    ),
  },
  {
    title: "Precios y disponibilidad",
    body: (
      <>
        <ul>
          <li>Los precios se muestran en pesos colombianos (COP) y pueden cambiar sin previo aviso.</li>
          <li>
            La disponibilidad puede variar. El stock mostrado es una referencia y se confirma al
            momento de tu pedido por WhatsApp.
          </li>
          <li>
            Las fotos son ilustrativas; el color o el empaque pueden variar levemente según la
            pantalla o el lote del fabricante.
          </li>
          <li>Si hay un error evidente de precio, lo corregiremos y te lo informaremos antes de confirmar el pedido.</li>
        </ul>
      </>
    ),
  },
  {
    title: "Cómo hacer un pedido",
    body: (
      <p>
        Pulsa el botón de WhatsApp en el producto que te interese. Tu pedido se considera
        confirmado cuando te respondemos, acordamos el valor total, la forma de pago y la
        entrega o recogida.
      </p>
    ),
  },
  {
    title: "Cambios, devoluciones y garantía",
    body: (
      <>
        <p>
          Aplican tus derechos como consumidor según la Ley 1480 de 2011 (Estatuto del
          Consumidor). Si un producto llega defectuoso o diferente a lo acordado, escríbenos
          por WhatsApp lo antes posible, con fotos, y buscaremos una solución: cambio,
          reparación o devolución del dinero según corresponda.
        </p>
        <p>
          Por razones de higiene y seguridad, los productos de maquillaje y cuidado de la piel
          que ya fueron abiertos o usados no admiten cambio, salvo que presenten un defecto de
          calidad o fabricación.
        </p>
      </>
    ),
  },
  {
    title: "Uso de la piel y alergias",
    body: (
      <p>
        Revisa los ingredientes de cada producto antes de usarlo. Si tienes piel sensible o
        alergias conocidas, haz una prueba en una zona pequeña y consulta a un profesional de
        la salud ante cualquier duda. La información del sitio no reemplaza una consulta médica
        o dermatológica.
      </p>
    ),
  },
  {
    title: "Propiedad intelectual",
    body: (
      <p>
        El diseño, los textos, el logo y las imágenes propias del sitio pertenecen a Oromiel
        Makeup. Las marcas de los productos pertenecen a sus respectivos dueños. No puedes
        copiar ni reutilizar el contenido con fines comerciales sin nuestro permiso.
      </p>
    ),
  },
  {
    title: "Limitación de responsabilidad",
    body: (
      <p>
        Hacemos lo posible por mantener el sitio disponible y la información actualizada, pero
        no garantizamos que esté libre de errores o interrupciones. No somos responsables por
        enlaces a sitios de terceros (por ejemplo, WhatsApp, Instagram, Facebook o Google
        Maps).
      </p>
    ),
  },
  {
    title: "Ley aplicable",
    body: (
      <p>
        Estos términos se rigen por las leyes de la República de Colombia. Ante cualquier
        reclamo puedes acudir primero a nosotros y, si no llegamos a un acuerdo, a la
        Superintendencia de Industria y Comercio (SIC).
      </p>
    ),
  },
  {
    title: "Cambios en los términos",
    body: (
      <p>
        Podemos modificar estos términos en cualquier momento. La versión vigente es la
        publicada en esta página, con su fecha de actualización.
      </p>
    ),
  },
]

export default async function TermsPage() {
  const settings = await getSettings()

  return (
    <SiteShell settings={settings}>
      <LegalPage
        eyebrow="Condiciones"
        title="Términos y Condiciones"
        updated="diciembre de 2026"
        intro="Estas condiciones explican cómo funciona el sitio de Oromiel Makeup y cómo coordinamos tus pedidos."
        sections={sections}
      />
    </SiteShell>
  )
}

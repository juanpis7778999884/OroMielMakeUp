import { SiteShell } from "@/components/site-shell"
import { HeroSection } from "@/components/home/hero-section"
import { MarqueeBand } from "@/components/home/marquee-band"
import { ValuesStrip } from "@/components/home/values-strip"
import { CategoryShowcase } from "@/components/home/category-showcase"
import { NewArrivalsSection } from "@/components/home/new-arrivals-section"
import { PromotionHighlight } from "@/components/home/promotion-highlight"
import { PhotoSpacesSection } from "@/components/home/photo-spaces-section"
import { PhilosophySection } from "@/components/home/philosophy-section"
import { FeaturedSection } from "@/components/home/featured-section"
import { TestimonialsSection } from "@/components/home/testimonials-section"
import { CtaSection } from "@/components/home/cta-section"
import { SectionDots } from "@/components/home/section-dots"
import { OrganizationJsonLd, WebsiteJsonLd, LocalBusinessJsonLd } from "@/components/seo/json-ld"
import { getSettings, getFeaturedProducts, getBestsellers, getNewArrivals, getPromotions, getTestimonials, getHomepageImages, getCategories } from "@/lib/data"

export const revalidate = 0

export default async function HomePage() {
  const [settings, featured, bestsellers, arrivals, promotions, testimonials, homepageImages, categories] = await Promise.all([
    getSettings(),
    getFeaturedProducts(8),
    getBestsellers(8),
    getNewArrivals(8),
    getPromotions(),
    getTestimonials(),
    getHomepageImages(),
    getCategories(),
  ])

  const images = homepageImages.filter((item) => item.image_url)
  const sections = [
    { id: "inicio", label: "Inicio", show: true },
    { id: "esencia", label: "Nuestra esencia", show: true },
    { id: "categorias", label: "Categorías", show: categories.length > 0 },
    { id: "promocion", label: "Promoción", show: promotions.length > 0 },
    { id: "novedades", label: "Recién llegados", show: arrivals.length > 0 },
    { id: "fotos", label: "Fotos", show: true },
    { id: "filosofia", label: "Filosofía", show: true },
    { id: "destacados", label: "Destacados", show: featured.length > 0 },
    { id: "mas-vendidos", label: "Más vendidos", show: bestsellers.length > 0 },
    { id: "opiniones", label: "Opiniones", show: testimonials.length > 0 },
    { id: "pedido", label: "Pedido", show: true },
  ].filter((section) => section.show)

  return (
    <>
      <OrganizationJsonLd settings={settings} />
      <WebsiteJsonLd />
      <LocalBusinessJsonLd settings={settings} />
      <SiteShell settings={settings} hideFooterCta>
        <SectionDots sections={sections} />
        <HeroSection title={settings?.hero_title} subtitle={settings?.hero_subtitle} products={featured.length ? featured : arrivals} homepageImages={images} />
        <MarqueeBand />
        <ValuesStrip />
        <CategoryShowcase categories={categories} />
        <PromotionHighlight promotions={promotions} />
        <NewArrivalsSection products={arrivals} whatsapp={settings?.whatsapp} />
        <PhotoSpacesSection images={images.slice(1, 4)} />
        <PhilosophySection />
        <FeaturedSection id="destacados" title={<>Nuestros <em className="text-gold">destacados</em></>} note="Selección especial." products={featured} whatsapp={settings?.whatsapp} tinted />
        <FeaturedSection id="mas-vendidos" title={<>Los más <em className="text-gold">vendidos</em></>} note="Favoritos de nuestras clientas." products={bestsellers} whatsapp={settings?.whatsapp} />
        <TestimonialsSection testimonials={testimonials} />
        <CtaSection whatsapp={settings?.whatsapp} instagram={settings?.instagram} />
      </SiteShell>
    </>
  )
}

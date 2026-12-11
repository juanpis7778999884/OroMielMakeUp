import { SiteShell } from "@/components/site-shell"
import { HeroSection } from "@/components/home/hero-section"
import { ValuesStrip } from "@/components/home/values-strip"
import { CategoriesSection } from "@/components/home/categories-section"
import { NewArrivalsSection } from "@/components/home/new-arrivals-section"
import { PromotionHighlight } from "@/components/home/promotion-highlight"
import { PhilosophySection } from "@/components/home/philosophy-section"
import { FeaturedSection } from "@/components/home/featured-section"
import { TestimonialsSection } from "@/components/home/testimonials-section"
import { CtaSection } from "@/components/home/cta-section"
import { OrganizationJsonLd, WebsiteJsonLd, LocalBusinessJsonLd } from "@/components/seo/json-ld"
import { getSettings, getCategories, getFeaturedProducts, getBestsellers, getNewArrivals, getPromotions, getTestimonials } from "@/lib/data"

export const revalidate = 60

export default async function HomePage() {
  const [settings, categories, featured, bestsellers, arrivals, promotions, testimonials] = await Promise.all([
    getSettings(),
    getCategories(),
    getFeaturedProducts(8),
    getBestsellers(8),
    getNewArrivals(8),
    getPromotions(),
    getTestimonials(),
  ])

  return (
    <>
      <OrganizationJsonLd settings={settings} />
      <WebsiteJsonLd />
      <LocalBusinessJsonLd settings={settings} />
      <SiteShell settings={settings}>
        <HeroSection title={settings?.hero_title} subtitle={settings?.hero_subtitle} products={featured.length ? featured : arrivals} />
        <ValuesStrip />
        <PromotionHighlight promotions={promotions} />
        <CategoriesSection categories={categories} />
        <NewArrivalsSection products={arrivals} whatsapp={settings?.whatsapp} />
        <PhilosophySection />
        <FeaturedSection title="Destacados" subtitle="Selección especial" products={featured} whatsapp={settings?.whatsapp} />
        {bestsellers.length > 0 && <FeaturedSection title="Los más vendidos" subtitle="Favoritos de nuestras clientas" products={bestsellers} whatsapp={settings?.whatsapp} />}
        <TestimonialsSection testimonials={testimonials} />
        <CtaSection whatsapp={settings?.whatsapp} instagram={settings?.instagram} />
      </SiteShell>
    </>
  )
}

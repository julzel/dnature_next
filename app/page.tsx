import { Suspense } from "react";
import { brand } from "@/lib/seo/config";
import { pageMetadata } from "@/lib/seo/metadata";
import { Header } from "@/features/header/components/header";
import { Hero } from "@/features/hero/components/hero";
import { HomeGuide } from "@/features/account/components/home-guide";
import { ExperienceSection } from "@/features/experience/components/experience-section";
import { Contact } from "@/features/contact/components/contact";
import { PartnershipsPreview } from "@/features/partnerships/components/partnerships-preview";
import { Footer } from "@/features/footer/components/footer";
import { BestSellingSnacks } from "@/features/catalog/components/best-selling-snacks";
import { BestSellingSnacksLoading } from "@/features/catalog/components/best-selling-snacks-loading";
import { CategoryGallery } from "@/features/catalog/components/category-gallery";

export const metadata = pageMetadata({
  path: "/",
  title: brand.tagline,
  description: brand.description,
  indexable: false,
});

export default function Home() {
  return (
    <>
      <Header />
      <a className="skip-link" href="#contenido">Saltar al contenido</a>
      <main id="contenido">
        <Hero />
        <ExperienceSection
          id="experiencia-personalizada"
          label="Cuéntanos sobre tu mascota"
          showEyebrow={false}
        >
          <Suspense fallback={<p role="status">Preparando tu visita…</p>}><HomeGuide /></Suspense>
        </ExperienceSection>
        <ExperienceSection id="explorar" label="Treats populares" showEyebrow={false}>
          <Suspense fallback={<BestSellingSnacksLoading />}>
            <BestSellingSnacks />
          </Suspense>
        </ExperienceSection>
        <CategoryGallery />
        <PartnershipsPreview />
        <Contact />
      </main>
      <Footer />
    </>
  );
}

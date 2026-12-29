import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InfoPage } from "@/components/info-page";
import { sitePages } from "@/lib/site-pages";

type PageProps = { params: Promise<{ section: string; slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return sitePages.map(({ section, slug }) => ({ section, slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { section, slug } = await params;
  const page = sitePages.find((item) => item.section === section && item.slug === slug);
  if (!page) return { title: "Page not found" };
  return {
    title: page.title,
    description: page.description,
    alternates: { canonical: `/${page.section}/${page.slug}` },
    openGraph: { title: `${page.title} | Velmora`, description: page.description, type: "website" },
  };
}

export default async function InformationRoute({ params }: PageProps) {
  const { section, slug } = await params;
  const page = sitePages.find((item) => item.section === section && item.slug === slug);
  if (!page) notFound();
  return <InfoPage page={page} />;
}

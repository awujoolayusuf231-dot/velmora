import type { Metadata, Viewport } from "next";
import "./globals.css";
import { PwaExperience } from "@/components/pwa-experience";
import { MobileDock } from "@/components/mobile-dock";
import { PushNotificationListener } from "@/components/push-notification-listener";
import { SITE_URL } from "@/lib/seo";

const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "Velmora",
  url: SITE_URL,
  inLanguage: "en-NG",
  publisher: { "@type": "Organization", name: "Velmora", url: SITE_URL },
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  alternates: { canonical: "/" },
  title: {
    default: "Velmora | Discover More. Live Better.",
    template: "%s | Velmora",
  },
  description:
    "Discover thoughtfully selected everyday essentials, lifestyle products, tech accessories and digital products at Velmora.",
  applicationName: "Velmora",
  icons: { icon: "/favicon.svg", apple: "/icons/velmora-512.svg" },
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "Velmora" },
  keywords: [
    "Velmora",
    "online shopping Nigeria",
    "everyday essentials",
    "home accessories",
    "tech accessories",
    "digital products",
  ],
  openGraph: {
    type: "website",
    siteName: "Velmora",
    url: SITE_URL,
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Velmora — Discover More. Live Better." }],
    title: "Velmora | Discover More. Live Better.",
    description: "Thoughtfully selected products for everyday living.",
    locale: "en_NG",
  },
  twitter: {
    card: "summary_large_image",
    images: ["/twitter-image"],
    title: "Velmora | Discover More. Live Better.",
    description: "Thoughtfully selected products for everyday living.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#c9142d",
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-NG">
      <body><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd).replace(/</g, "\\u003c") }} />{children}<PushNotificationListener /><MobileDock /><PwaExperience /></body>
    </html>
  );
}
import type { Metadata, Viewport } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import { BRAND_CONFIG } from "@/config/brand";
import { isAdminAuthenticated } from "@/lib/auth";
import { getCatalogueMeta } from "@/lib/data-store";
import { AdminEditModal } from "@/components/AdminEditModal";
import { CatalogueProvider } from "@/components/CatalogueProvider";
import { ContentProtection } from "@/components/ContentProtection";
import { FavouritesDrawer } from "@/components/FavouritesDrawer";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { SplashScreen } from "@/components/SplashScreen";
import "./globals.css";

const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-playfair",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: `${BRAND_CONFIG.name} ${BRAND_CONFIG.subtitle} | Jewellery Showcase`,
  description: BRAND_CONFIG.tagline,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#641E2B",
};

export const dynamic = "force-dynamic";

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [isAdmin, initialSnapshot] = await Promise.all([
    isAdminAuthenticated(),
    getCatalogueMeta({ includeInactive: false }),
  ]);
  const r2PublicOrigin = (() => {
    try {
      const u = process.env.R2_PUBLIC_URL?.trim();
      return u ? new URL(u).origin : "";
    } catch {
      return "";
    }
  })();

  return (
    <html lang="en" className={`${playfair.variable} ${inter.variable}`}>
      {r2PublicOrigin && (
        <head>
          <link rel="dns-prefetch" href={r2PublicOrigin} />
          <link rel="preconnect" href={r2PublicOrigin} crossOrigin="anonymous" />
        </head>
      )}
      <body className="min-h-screen flex flex-col bg-[#FAF8F3] text-[#282522] antialiased">
        <CatalogueProvider
          initialSnapshot={initialSnapshot}
          initialIsAdmin={isAdmin}
        >
          <SplashScreen />
          <ContentProtection />
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
          <FavouritesDrawer />
          <AdminEditModal />
        </CatalogueProvider>
      </body>
    </html>
  );
}

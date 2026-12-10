import type { Metadata, Viewport } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import { BRAND_CONFIG } from "@/config/brand";
import { isAdminAuthenticated } from "@/lib/auth";
import { getCatalogueSnapshot } from "@/lib/data-store";
import { AdminEditModal } from "@/components/AdminEditModal";
import { CatalogueProvider } from "@/components/CatalogueProvider";
import { ContentProtection } from "@/components/ContentProtection";
import { FavouritesDrawer } from "@/components/FavouritesDrawer";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { ProductViewerModal } from "@/components/ProductViewerModal";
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
  title: `${BRAND_CONFIG.name} ${BRAND_CONFIG.subtitle} | Fine Jewellery Showcase`,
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
  const isAdmin = await isAdminAuthenticated();
  const initialSnapshot = await getCatalogueSnapshot({
    includeInactive: isAdmin,
  });

  return (
    <html lang="en" className={`${playfair.variable} ${inter.variable}`}>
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
          <ProductViewerModal />
          <FavouritesDrawer />
          <AdminEditModal />
        </CatalogueProvider>
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import localFont from "next/font/local";
import "../styles/globals.css";
import Navbar from "@/components/Navbar";
import AnnouncementBar from "@/components/AnnouncementBar";
import Footer from "@/components/Footer";
import AvatarWidget from "@/components/AvatarWidget";
import LoginModal from "@/components/LoginModal";
import ScrollToTop from "@/components/ScrollToTop";
import { CartProvider } from "@/context/CartContext";
import { AuthProvider } from "@/context/AuthContext";
import DbSyncProvider from "@/components/DbSyncProvider";
import { Suspense } from "react";

// Fonts are stored in the project (src/fonts) so builds never depend on Google Fonts being reachable.
const inter = localFont({
  src: "../fonts/inter-latin-wght-normal.woff2",
  variable: "--font-inter",
  weight: "300 700",
  display: "swap",
});

const playfair = localFont({
  src: "../fonts/playfair-display-latin-wght-normal.woff2",
  variable: "--font-playfair",
  weight: "400 700",
  display: "swap",
});

const cormorant = localFont({
  src: "../fonts/cormorant-garamond-latin-wght-normal.woff2",
  variable: "--font-cormorant",
  weight: "300 700",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Lovespy | Make Every Gift Tell A Story",
  description: "Personalized gifting, custom hampers, and curated gifts for your loved ones. Gen-Z romantic luxury storefront.",
  keywords: "gifts, custom hampers, personalized box, voice qr message, romantic, anniversary, chocolate truffles",
  icons: {
    icon: "data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>❤️</text></svg>"
  }
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${inter.variable} ${playfair.variable} ${cormorant.variable} font-sans bg-gradient-to-tr from-[#FCF8F8] via-[#FAF6F2] to-[#FFFBF7] min-h-screen text-brand-charcoal overflow-x-hidden antialiased`}>
        <AuthProvider>
          <CartProvider>
            <DbSyncProvider>
              <Suspense fallback={null}>
                <ScrollToTop />
              </Suspense>
              <AnnouncementBar />
              <Navbar />
              <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 min-h-[70vh]">
                {children}
              </main>
              <AvatarWidget />
              <LoginModal />
              <Footer />
            </DbSyncProvider>
          </CartProvider>
        </AuthProvider>
      </body>
    </html>
  );
}

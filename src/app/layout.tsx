import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { CookieBanner } from "@/components/CookieBanner";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { PreferencesProvider } from "@/components/PreferencesProvider";
import { ViewTransitionProvider } from "@/components/ViewTransitionProvider";
import { getSiteUrl } from "@/shared/seo";
import { getServerRegion } from "@/server/region";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#0D1117",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: "Streaming On — Find where anything streams",
    template: "%s | Streaming On",
  },
  description:
    "Fast, privacy-first streaming availability search across movies and TV shows. Check where to stream, rent, or buy without creating an account.",
  openGraph: {
    type: "website",
    siteName: "Streaming On",
    title: "Streaming On — Find where anything streams",
    description:
      "Search movies and TV shows to see where to stream, rent, or buy across your services.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Streaming On — Find where anything streams",
    description:
      "Search movies and TV shows to see where to stream, rent, or buy across your services.",
  },
  alternates: {
    canonical: "/",
  },
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={plusJakarta.variable}>
      <body className="flex min-h-dvh flex-col bg-[#0D1117] text-[#F1F5F9]">
        <ClerkProvider>
          <PreferencesProvider initialRegion={await getServerRegion()}>
          <ViewTransitionProvider>
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
          <CookieBanner />
          </ViewTransitionProvider>
          </PreferencesProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}

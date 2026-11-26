import type { Metadata } from "next";
import { Jost, Plus_Jakarta_Sans } from "next/font/google";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import PortalPresenceTracker from "@/components/PortalPresenceTracker";
import SecurityNoticeModal from "@/components/SecurityNoticeModal";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const jost = Jost({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jost",
  display: "swap",
});

export const metadata: Metadata = {
  title: "TuMarca — Portal de Pagos",
  description:
    "Paga tus servicios, obligaciones y convenios en línea de forma rápida y segura.",
  referrer: "strict-origin-when-cross-origin",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className={`${plusJakarta.variable} ${jost.variable}`}
      suppressHydrationWarning
    >
      <body suppressHydrationWarning>
        <Header />
        {children}
        <Footer />
        <SecurityNoticeModal />
        <PortalPresenceTracker />
      </body>
    </html>
  );
}

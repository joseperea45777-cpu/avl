import type { Metadata } from "next";
import { Jost, Plus_Jakarta_Sans } from "next/font/google";
import Link from "next/link";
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
  title: "TuMarca — Pasarela de Pagos Segura",
  description:
    "Pasarela independiente para pagos con Bre-B, Tarjetas Mastercard/VISA y PSE.",
  referrer: "strict-origin-when-cross-origin",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const portalUrl = process.env.NEXT_PUBLIC_PORTAL_URL || "http://localhost:3000";

  return (
    <html
      lang="es"
      className={`${plusJakarta.variable} ${jost.variable}`}
      suppressHydrationWarning
    >
      <body suppressHydrationWarning>
        <header className="gw-top-header">
          <div className="gw-top-header__inner">
            <Link
              className="gw-brand"
              href="/"
              aria-label="TuMarca Pasarela de Pagos"
            >
              <span className="gw-brand__mark" aria-hidden="true">
                <svg
                  viewBox="0 0 32 32"
                  width="28"
                  height="28"
                  fill="none"
                  focusable="false"
                >
                  <rect x="2" y="2" width="28" height="28" rx="8" fill="#001635" />
                  <path
                    d="M9.5 16.5L14 21L22.5 11.5"
                    stroke="#5DBAEB"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <span className="gw-brand__name">
                Tu<strong>Marca</strong>
              </span>
              <span className="gw-brand__divider" aria-hidden="true" />
              <span className="gw-brand__tag">Pasarela Segura</span>
            </Link>

            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <Link className="gw-top-header__link" href="/admin">
                Panel Admin
              </Link>
              <a className="gw-top-header__link" href={portalUrl}>
                Ir al portal
              </a>
            </div>
          </div>
        </header>

        {children}

        <footer className="gw-footer">
          <div className="gw-footer__inner">
            <div className="gw-footer__seal">
              <svg
                viewBox="0 0 28 28"
                width="24"
                height="24"
                fill="none"
                aria-hidden="true"
                focusable="false"
              >
                <circle cx="14" cy="14" r="12" fill="#FBBF24" />
                <circle cx="14" cy="14" r="9.5" fill="#FFFFFF" />
                <path
                  d="M9.8 14.3L12.7 17.2L18.6 11"
                  stroke="#001635"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>
                <strong>Conexión cifrada SSL 256-bit</strong> · Procesamiento
                independiente de pagos
              </span>
            </div>
            <p className="gw-footer__copy">
              TuMarca Pasarela · Bre-B · Mastercard / VISA · PSE
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}

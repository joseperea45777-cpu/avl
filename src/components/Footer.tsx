"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function Footer() {
  const pathname = usePathname();
  const isIsolated = Boolean(
    pathname?.startsWith("/checkout") ||
    pathname?.startsWith("/test") ||
    pathname?.startsWith("/admin")
  );

  if (isIsolated) return null;

  return (
    <>
      <footer className="site-footer" id="centro-ayuda">
        <div className="site-footer__inner">
          {/* Fila superior: marca propia + sello de seguridad */}
          <div className="site-footer__top">
            <div className="site-footer__brand">
              <Link className="site-logo" href="/" aria-label="TuMarca — Ir al inicio">
                <span className="site-logo__mark" aria-hidden="true">
                  <svg
                    viewBox="0 0 32 32"
                    width="30"
                    height="30"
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
                <span className="site-logo__name">
                  Tu<strong>Marca</strong>
                </span>
              </Link>
              <span className="site-footer__divider" aria-hidden="true" />
              <span className="site-footer__tagline">
                Portal de Pagos en Línea
              </span>
            </div>

            <div className="site-footer__seal" aria-label="Conexión cifrada SSL">
              <svg
                className="site-footer__seal-icon"
                viewBox="0 0 28 28"
                width="26"
                height="26"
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
              <span className="site-footer__seal-text">
                <strong>Sitio Seguro</strong>
                <span>Cifrado SSL 256-bit</span>
              </span>
            </div>
          </div>

          {/* Líneas de atención editables de tu negocio */}
          <div className="site-footer__contact">
            <span>
              Línea nacional: <strong>01 8000 000 000</strong>
            </span>
            <span>
              Línea de atención: <strong>(601) 000 0000</strong>
            </span>
          </div>

          {/* Enlaces legales */}
          <nav
            className="site-footer__links"
            aria-label="Enlaces legales y de seguridad"
          >
            <Link href="/#terminos" className="site-footer__link">
              Consultar términos y condiciones de uso
            </Link>
            <Link href="/#seguridad" className="site-footer__link">
              Recomendaciones de seguridad
            </Link>
          </nav>
        </div>
      </footer>

      {/* Botón flotante de ayuda (?) */}
      <Link
        href="/#centro-ayuda"
        className="help-fab"
        aria-label="Centro de ayuda"
        title="Centro de ayuda"
      >
        <span aria-hidden="true">?</span>
      </Link>
    </>
  );
}

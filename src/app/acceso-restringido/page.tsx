import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Acceso restringido — TuMarca Pasarela",
  description: "Acceso restringido por políticas de seguridad geográfica.",
};

interface RestrictedPageProps {
  searchParams: Promise<{ motivo?: string; pais?: string }>;
}

export default async function AccesoRestringidoPage({
  searchParams,
}: RestrictedPageProps) {
  const { motivo, pais } = await searchParams;
  const isGeo = motivo === "geo" || !motivo;
  const isDevice = motivo === "dispositivo";

  const title = isGeo
    ? "Servicio disponible únicamente en Colombia"
    : isDevice
      ? "Dispositivo restringido por seguridad"
      : "Acceso bloqueado por seguridad";

  const description = isGeo
    ? `Detectamos una conexión fuera del territorio colombiano${
        pais ? ` (${pais})` : ""
      }. Por políticas de seguridad financiera, nuestra pasarela de pagos solo acepta conexiones desde Colombia (CO).`
    : isDevice
      ? "Este dispositivo o red ha sido restringido por nuestras reglas automáticas de protección anti-fraude."
      : "Detectamos actividad automatizada o un patrón no permitido por nuestras reglas de protección.";

  return (
    <main className="gw-page">
      <section className="gw-status-card" aria-labelledby="restricted-heading">
        <div
          className="gw-receipt-badge gw-receipt-badge--error"
          aria-hidden="true"
        >
          !
        </div>
        <div className="color-dots" aria-hidden="true">
          <span className="color-dots__dot color-dots__dot--navy" />
          <span className="color-dots__dot color-dots__dot--red" />
          <span className="color-dots__dot color-dots__dot--blue" />
          <span className="color-dots__dot color-dots__dot--green" />
        </div>
        <h1 id="restricted-heading" className="gw-receipt-title">
          {title}
        </h1>
        <p className="gw-receipt-subtitle">{description}</p>
        <p className="gw-hint">
          Si te encuentras en Colombia y usas una VPN o proxy internacional,
          desactívalo e intenta ingresar nuevamente.
        </p>
      </section>
    </main>
  );
}

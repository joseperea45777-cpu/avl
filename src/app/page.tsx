import Link from "next/link";
import SandboxLauncher from "@/components/SandboxLauncher";
import { getAuthenticatedAdmin } from "@/lib/adminAuth";
import { getGatewaySecurityConfig } from "@/lib/security";

export const dynamic = "force-dynamic";

export default async function GatewayHomePage() {
  if (process.env.NODE_ENV === "production") {
    const admin = await getAuthenticatedAdmin();
    if (!admin) {
      const { portalUrl } = getGatewaySecurityConfig();
      return (
        <main className="gw-page">
          <section className="gw-status-card" aria-labelledby="prod-title">
            <h1 id="prod-title" className="gw-receipt-title">
              TuMarca — Pasarela de Pagos
            </h1>
            <p className="gw-receipt-subtitle">
              Entorno protegido de procesamiento. Inicia tu transacción desde el
              portal oficial o accede como administrador.
            </p>
            <div className="gw-actions" style={{ justifyContent: "center" }}>
              <a href={portalUrl} className="gw-btn-primary">
                Ir al portal de pagos
              </a>
              <Link href="/admin/login" className="gw-btn-outline">
                Panel Administrador
              </Link>
            </div>
          </section>
        </main>
      );
    }
  }

  return <SandboxLauncher />;
}

import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import CheckoutFlow from "@/components/CheckoutFlow";
import { validateCheckoutCookieForPage } from "@/lib/checkoutAuth";
import { getGatewaySecurityConfig } from "@/lib/security";
import { logSecurityEvent } from "@/lib/securityAudit";
import { getPaymentMethodConfig, getSession } from "@/lib/sessionStore";
import type { BreBPublicConfig } from "@/types/gateway";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Completar pago seguro — TuMarca Pasarela",
  description: "Procesamiento seguro de tu transacción.",
};

interface CheckoutPageProps {
  params: Promise<{ sessionId: string }>;
}

export default async function CheckoutSessionPage({
  params,
}: CheckoutPageProps) {
  const { sessionId } = await params;
  const headerList = await headers();
  const userAgent = headerList.get("user-agent") || "unknown";
  const ipAddress =
    headerList.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1";

  const { portalUrl } = getGatewaySecurityConfig();

  // Verificar token de sesión por usuario (cookie HttpOnly + User-Agent binding)
  // ANTES de exponer cualquier dato de la transacción (anti-IDOR)
  const tokenCheck = await validateCheckoutCookieForPage(sessionId, userAgent);
  if (!tokenCheck.valid) {
    await logSecurityEvent({
      eventType: "CHECKOUT_TOKEN_INVALID",
      severity: "WARN",
      actor: "checkout-page",
      ipAddress,
      userAgent,
      details: { sessionId, reason: tokenCheck.reason },
    });

    return (
      <main className="gw-page">
        <section className="gw-status-card" aria-labelledby="protected-heading">
          <div
            className="gw-receipt-badge gw-receipt-badge--error"
            aria-hidden="true"
          >
            !
          </div>
          <h1 id="protected-heading" className="gw-receipt-title">
            Sesión de pago protegida
          </h1>
          <p className="gw-receipt-subtitle">
            Por tu seguridad, cada sesión de pago queda vinculada al navegador
            desde donde se inició y su enlace de acceso es de un solo uso.
            Vuelve al portal para iniciar un nuevo intento.
          </p>
          <div className="gw-actions" style={{ justifyContent: "center" }}>
            <a href={portalUrl} className="gw-btn-primary">
              Volver al portal
            </a>
          </div>
        </section>
      </main>
    );
  }

  const session = await getSession(sessionId);

  if (!session) {
    return (
      <main className="gw-page">
        <section className="gw-status-card" aria-labelledby="missing-heading">
          <div
            className="gw-receipt-badge gw-receipt-badge--error"
            aria-hidden="true"
          >
            !
          </div>
          <h1 id="missing-heading" className="gw-receipt-title">
            Sesión de pago no encontrada
          </h1>
          <p className="gw-receipt-subtitle">
            El enlace de checkout no es válido o ya no se encuentra disponible.
          </p>
          <div className="gw-actions" style={{ justifyContent: "center" }}>
            <a href={portalUrl} className="gw-btn-primary">
              Volver al portal
            </a>
            <Link href="/" className="gw-btn-outline">
              Ir al inicio
            </Link>
          </div>
        </section>
      </main>
    );
  }

  if (session.status === "EXPIRED" || session.status === "CANCELLED") {
    const isExpired = session.status === "EXPIRED";
    return (
      <main className="gw-page">
        <section className="gw-status-card" aria-labelledby="ended-heading">
          <div
            className="gw-receipt-badge gw-receipt-badge--error"
            aria-hidden="true"
          >
            !
          </div>
          <h1 id="ended-heading" className="gw-receipt-title">
            {isExpired ? "Sesión expirada" : "Pago cancelado"}
          </h1>
          <p className="gw-receipt-subtitle">
            {isExpired
              ? `El tiempo máximo para completar el pago de ${session.convenioName} finalizó.`
              : `Cancelaste la operación para ${session.convenioName}. No se realizó ningún cobro.`}
          </p>
          <div className="gw-actions" style={{ justifyContent: "center" }}>
            <a href={session.cancelUrl || portalUrl} className="gw-btn-primary">
              Volver al convenio
            </a>
          </div>
        </section>
      </main>
    );
  }

  let brebConfig: BreBPublicConfig | undefined = undefined;
  if (session.method === "breb") {
    const cfg = await getPaymentMethodConfig("breb");
    brebConfig = {
      merchantKey: cfg?.brebMerchantKey?.trim() || "@tumarca.pagos",
      recipientName: cfg?.brebRecipientName?.trim() || null,
      qrImage: cfg?.brebQrImage || null,
    };
  }

  const { webhookUrl: _hiddenWebhook, ...publicSession } = session;
  void _hiddenWebhook;

  return (
    <CheckoutFlow
      initialSession={publicSession}
      csrfToken={tokenCheck.csrfToken}
      brebConfig={brebConfig}
    />
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { fetchGatewaySession } from "@/lib/gatewayClient";

export const metadata: Metadata = {
  title: "Resultado del pago — TuMarca",
  description: "Verifica el estado y comprobante oficial de tu transacción.",
};

interface ResultadoPageProps {
  searchParams: Promise<{ sessionId?: string }>;
}

function formatCop(amount: number): string {
  return `$ ${Math.round(amount).toLocaleString("es-CO")}`;
}

export default async function PagoResultadoPage({
  searchParams,
}: ResultadoPageProps) {
  const { sessionId } = await searchParams;
  const session = sessionId ? await fetchGatewaySession(sessionId) : null;

  const isApproved = session?.status === "APPROVED";
  const isPending = session?.status === "PENDING_CONFIRMATION";
  const isCancelled = session?.status === "CANCELLED";
  const isExpired = session?.status === "EXPIRED";

  const statusHeading = !session
    ? "No pudimos verificar tu transacción"
    : isApproved
      ? "Comprobante de transacción"
      : isPending
        ? "Pago en verificación"
        : isCancelled
          ? "Transacción cancelada"
          : isExpired
            ? "Sesión de pago expirada"
            : session.status === "DECLINED"
              ? "Transacción rechazada"
              : "Transacción en verificación";

  return (
    <main className="page-canvas">
      <div className="pay-page">
        <header className="pay-page-header">
          <h1 className="pay-page-title">Resultado de tu pago</h1>
          <div className="color-dots color-dots--compact" aria-hidden="true">
            <span className="color-dots__dot color-dots__dot--navy" />
            <span className="color-dots__dot color-dots__dot--red" />
            <span className="color-dots__dot color-dots__dot--blue" />
            <span className="color-dots__dot color-dots__dot--green" />
          </div>
        </header>

        <div className="pay-grid">
          <aside className="pay-stepper-col">
            <nav aria-label="Progreso del pago">
              <ol className="pay-stepper">
                <li className="pay-step is-done">
                  <span className="pay-step__circle" aria-hidden="true">
                    ✓
                  </span>
                  <div className="pay-step__body">
                    <p className="pay-step__title">Datos de tu pago</p>
                  </div>
                </li>
                <li className="pay-step is-done">
                  <span className="pay-step__circle" aria-hidden="true">
                    ✓
                  </span>
                  <div className="pay-step__body">
                    <p className="pay-step__title">Realiza tu pago seguro</p>
                  </div>
                </li>
                <li className="pay-step is-active" aria-current="step">
                  <span className="pay-step__circle" aria-hidden="true">
                    3
                  </span>
                  <div className="pay-step__body">
                    <p className="pay-step__title">Recibe tu comprobante</p>
                    <p className="pay-step__desc">
                      Estado verificado directamente con la pasarela de pagos.
                    </p>
                  </div>
                </li>
              </ol>
            </nav>
          </aside>

          <div className="pay-form-col">
            <section
              className="pay-summary-card"
              aria-labelledby="result-heading"
            >
              <div
                className="pay-receipt-badge"
                aria-hidden="true"
                style={
                  isApproved
                    ? undefined
                    : { backgroundColor: "var(--color-dot-red)" }
                }
              >
                {isApproved ? "✓" : "!"}
              </div>

              <h2 id="result-heading" className="pay-summary-card__title">
                {statusHeading}
              </h2>

              {!session ? (
                <p className="pay-receipt-subtitle">
                  No se encontró una sesión válida o la pasarela de pagos no
                  respondió en este momento.
                </p>
              ) : (
                <>
                  <p className="pay-receipt-subtitle">
                    {isApproved ? (
                      <>
                        Tu pago para <strong>{session.convenioName}</strong> por{" "}
                        <strong>{formatCop(session.amount)}</strong> fue{" "}
                        <strong>aprobado</strong>.
                      </>
                    ) : (
                      <>
                        La operación para{" "}
                        <strong>{session.convenioName}</strong> por{" "}
                        <strong>{formatCop(session.amount)}</strong> finalizó
                        con estado <strong>{session.status}</strong>.
                        {session.result?.declineReason
                          ? ` ${session.result.declineReason}`
                          : ""}
                      </>
                    )}
                  </p>

                  <dl className="pay-summary-list">
                    <div className="pay-summary-row">
                      <dt>Orden comercio</dt>
                      <dd>{session.merchantOrderId}</dd>
                    </div>
                    <div className="pay-summary-row">
                      <dt>Referencia</dt>
                      <dd>{session.reference}</dd>
                    </div>
                    {session.result?.transactionId && (
                      <div className="pay-summary-row">
                        <dt>ID transacción</dt>
                        <dd>{session.result.transactionId}</dd>
                      </div>
                    )}
                    {session.result?.cus && (
                      <div className="pay-summary-row">
                        <dt>CUS</dt>
                        <dd>{session.result.cus}</dd>
                      </div>
                    )}
                    {session.result?.authCode && (
                      <div className="pay-summary-row">
                        <dt>Autorización</dt>
                        <dd>{session.result.authCode}</dd>
                      </div>
                    )}
                    {session.result?.methodSummary && (
                      <div className="pay-summary-row">
                        <dt>Medio de pago</dt>
                        <dd>{session.result.methodSummary}</dd>
                      </div>
                    )}
                    {session.result?.details.map((row) => (
                      <div
                        className="pay-summary-row"
                        key={`${row.label}-${row.value}`}
                      >
                        <dt>{row.label}</dt>
                        <dd>{row.value}</dd>
                      </div>
                    ))}
                    <div className="pay-summary-row pay-summary-row--total">
                      <dt>Valor total</dt>
                      <dd>{formatCop(session.amount)}</dd>
                    </div>
                  </dl>
                </>
              )}

              <div className="pay-actions">
                <Link href="/" className="pay-btn-primary">
                  Volver al inicio
                </Link>
                {session && (
                  <Link
                    href={`/pago/${encodeURIComponent(session.convenioId)}`}
                    className="pay-btn-outline"
                  >
                    {isApproved ? "Realizar otro pago" : "Intentar nuevamente"}
                  </Link>
                )}
              </div>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}

"use client";

import { useEffect, useRef } from "react";
import { formatCop, maskCardNumber } from "@/lib/validators";
import type { CheckoutSession } from "@/types/gateway";

interface PaymentReceiptProps {
  session: CheckoutSession;
}

export default function PaymentReceipt({ session }: PaymentReceiptProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const result = session.result;
  if (!result) return null;

  const formattedDate = new Intl.DateTimeFormat("es-CO", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(result.processedAt));

  const merchantReturnUrl =
    session.source === "sandbox"
      ? session.returnUrl
      : `${session.returnUrl}${
          session.returnUrl.includes("?") ? "&" : "?"
        }sessionId=${encodeURIComponent(session.sessionId)}`;

  return (
    <section
      className="gw-receipt-card"
      aria-labelledby="gw-receipt-heading"
    >
      <div className="gw-receipt-hero">
        <div className="gw-receipt-badge" aria-hidden="true">
          ✓
        </div>
        <h2
          id="gw-receipt-heading"
          ref={headingRef}
          tabIndex={-1}
          className="gw-receipt-title"
        >
          Transacción aprobada
        </h2>
        <p className="gw-receipt-amount">{formatCop(session.amount)}</p>
        <p className="gw-receipt-subtitle">
          Pago procesado para <strong>{session.convenioName}</strong> mediante{" "}
          <strong>{result.methodLabel}</strong>.
        </p>
      </div>

      <dl className="gw-receipt-grid">
        <div className="gw-order-row">
          <dt>ID de transacción</dt>
          <dd>{result.transactionId}</dd>
        </div>
        <div className="gw-order-row">
          <dt>Código CUS</dt>
          <dd>{result.cus}</dd>
        </div>
        <div className="gw-order-row">
          <dt>Autorización</dt>
          <dd>{result.authCode}</dd>
        </div>
        <div className="gw-order-row">
          <dt>Fecha y hora</dt>
          <dd>{formattedDate}</dd>
        </div>
        <div className="gw-order-row">
          <dt>Orden del comercio</dt>
          <dd>{session.merchantOrderId}</dd>
        </div>
        <div className="gw-order-row">
          <dt>Referencia</dt>
          <dd>{session.reference}</dd>
        </div>
        <div className="gw-order-row">
          <dt>Medio utilizado</dt>
          <dd>{result.methodSummary}</dd>
        </div>
        {result.payerEmail && (
          <div className="gw-order-row">
            <dt>Correo de comprobante</dt>
            <dd>{result.payerEmail}</dd>
          </div>
        )}
        {result.details
          .filter((row) => row.label !== "CVV")
          .map((row) => (
          <div className="gw-order-row" key={`${row.label}-${row.value}`}>
            <dt>{row.label}</dt>
            <dd>{row.label === "Tarjeta" ? maskCardNumber(row.value) : row.value}</dd>
          </div>
        ))}
      </dl>

      <div className="gw-actions">
        <button
          type="button"
          className="gw-btn-outline"
          onClick={() => window.print()}
        >
          Imprimir o guardar PDF
        </button>

        <a href={merchantReturnUrl} className="gw-btn-primary">
          {session.source === "sandbox"
            ? "Probar otro flujo"
            : "Volver al comercio"}
        </a>
      </div>
    </section>
  );
}

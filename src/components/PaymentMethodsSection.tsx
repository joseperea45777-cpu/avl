export default function PaymentMethodsSection() {
  return (
    <section
      className="payment-methods-section"
      aria-labelledby="payment-methods-heading"
    >
      <div className="payment-methods-inner">
        <h2 className="payment-methods-title" id="payment-methods-heading">
          Medios de Pago
        </h2>
        <p className="payment-methods-subtitle">
          Los medios de pago son opcionales de acuerdo a lo configurado para cada
          servicio/convenio.
        </p>

        <div className="pm-grid">
          {/* 1. Botón Bre-B */}
          <article className="pm-card">
            <div className="pm-card__media">
              <img
                src="/img/medios/bre-b.svg"
                alt="Bre-B"
                width={132}
                height={40}
                className="pm-logo-img pm-logo-img--breb"
                loading="lazy"
                decoding="async"
              />
            </div>
            <h3 className="pm-card__title">Botón Bre-B</h3>
            <p className="pm-card__text">
              Cuentas de ahorros, cuentas corrientes y billeteras digitales a
              través del sistema de pagos inmediatos del Banco de la República.
            </p>
          </article>

          {/* 2. Cuentas Bancarias (adaptada sin marcas de terceros) */}
          <article className="pm-card">
            <div className="pm-card__media" aria-hidden="true">
              <svg
                className="pm-logo-bank"
                viewBox="0 0 64 48"
                width="64"
                height="48"
                fill="none"
                focusable="false"
              >
                <path
                  d="M8 18L32 6L56 18H8Z"
                  fill="#0B7DBB"
                />
                <rect x="12" y="21" width="6" height="15" rx="1.5" fill="#001635" />
                <rect x="24" y="21" width="6" height="15" rx="1.5" fill="#001635" />
                <rect x="34" y="21" width="6" height="15" rx="1.5" fill="#001635" />
                <rect x="46" y="21" width="6" height="15" rx="1.5" fill="#001635" />
                <rect x="8" y="38" width="48" height="4" rx="2" fill="#5DBAEB" />
              </svg>
            </div>
            <h3 className="pm-card__title">Cuentas Bancarias</h3>
            <p className="pm-card__text">
              Cuentas de ahorros y cuentas corrientes de tus entidades bancarias
              habilitadas de forma directa, ágil y segura.
            </p>
          </article>

          {/* 3. Botón PSE */}
          <article className="pm-card">
            <div className="pm-card__media">
              <img
                src="/img/medios/pse-logo.png"
                alt="PSE"
                width={124}
                height={49}
                className="pm-logo-img pm-logo-img--pse"
                loading="lazy"
                decoding="async"
              />
            </div>
            <h3 className="pm-card__title">Botón PSE</h3>
            <p className="pm-card__text">
              Cuentas bancarias de las entidades financieras habilitadas en PSE.
            </p>
          </article>

          {/* 4. Tarjetas de crédito */}
          <article className="pm-card">
            <div className="pm-card__media">
              <img
                src="/img/medios/visa-logo.png"
                alt="Mastercard y VISA"
                width={188}
                height={49}
                className="pm-logo-img pm-logo-img--cards"
                loading="lazy"
                decoding="async"
              />
            </div>
            <h3 className="pm-card__title">Tarjetas de crédito</h3>
            <p className="pm-card__text">
              Tarjetas de crédito de las franquicias VISA y MasterCard de
              cualquier entidad financiera.
            </p>
          </article>
        </div>
      </div>
    </section>
  );
}

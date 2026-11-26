import Link from "next/link";
import BenefitsCarousel from "@/components/BenefitsCarousel";
import HomeSearchBar from "@/components/HomeSearchBar";
import InfoCarousel from "@/components/InfoCarousel";
import PaymentMethodsSection from "@/components/PaymentMethodsSection";
import { FAST_PAYMENT_CATEGORIES } from "@/data/categories";

export const dynamic = "force-dynamic";

export default function HomePage() {
  return (
    <main className="page-canvas" id="inicio">
      <div className="home-section-1">
        <HomeSearchBar />

        <section
          className="fast-payments"
          aria-labelledby="fast-payments-heading"
        >
          <div className="fast-payments__header">
            <h2 className="fast-payments__title" id="fast-payments-heading">
              Pagos Rápidos
            </h2>

            <Link
              href="/que-puedo-pagar"
              className="see-all-link see-all-link--desktop"
            >
              <span>Ver todas</span>
              <svg
                className="see-all-link__icon"
                viewBox="0 0 16 16"
                width="14"
                height="14"
                fill="none"
                aria-hidden="true"
                focusable="false"
              >
                <path
                  d="M6 3.5L10.5 8L6 12.5"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </Link>
          </div>

          <div className="fast-payments__grid">
            {FAST_PAYMENT_CATEGORIES.map((category) => (
              <Link
                key={category.slug}
                href={`/categoria/${category.slug}`}
                className="fast-card-link"
              >
                <article className="fast-card">
                  {category.isNew && (
                    <span className="fast-card__badge">Nuevo</span>
                  )}
                  <img
                    className="fast-card__icon"
                    src={category.icon}
                    alt=""
                    width={96}
                    height={96}
                  />
                  <h3 className="fast-card__title">
                    {category.multilineLabel ? (
                      <>
                        {category.multilineLabel[0]}
                        <br />
                        {category.multilineLabel[1]}
                      </>
                    ) : (
                      category.label
                    )}
                  </h3>
                </article>
              </Link>
            ))}
          </div>

          <div className="fast-payments__mobile-footer">
            <Link href="/que-puedo-pagar" className="see-all-link">
              <span>Ver todas</span>
              <svg
                className="see-all-link__icon"
                viewBox="0 0 16 16"
                width="14"
                height="14"
                fill="none"
                aria-hidden="true"
                focusable="false"
              >
                <path
                  d="M6 3.5L10.5 8L6 12.5"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </Link>
          </div>
        </section>
      </div>

      <BenefitsCarousel />
      <PaymentMethodsSection />
      <InfoCarousel />
    </main>
  );
}

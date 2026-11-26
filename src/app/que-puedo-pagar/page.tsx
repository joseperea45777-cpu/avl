import type { Metadata } from "next";
import Link from "next/link";
import { ALL_GRID_CATEGORIES, FEATURED_CATEGORIES } from "@/data/categories";

export const metadata: Metadata = {
  title: "¿Qué quieres pagar hoy? — TuMarca",
  description:
    "Explora todas las categorías de servicios, conjuntos, impuestos y obligaciones disponibles para pagar en línea.",
};

export default function QuePuedoPagarPage() {
  return (
    <main className="page-canvas">
      <div className="categories-page">
        <nav className="breadcrumb" aria-label="Ruta de navegación">
          <Link href="/" className="breadcrumb__link">
            Inicio
          </Link>
          <span className="breadcrumb__sep" aria-hidden="true">
            /
          </span>
          <span className="breadcrumb__current" aria-current="page">
            ¿Qué quieres pagar hoy?
          </span>
        </nav>

        <section
          className="categories-hero"
          aria-labelledby="categories-page-title"
        >
          <div className="categories-hero__intro">
            <h1 className="categories-hero__title" id="categories-page-title">
              ¿Qué quieres
              <br />
              pagar hoy?
            </h1>

            <div className="color-dots" aria-hidden="true">
              <span className="color-dots__dot color-dots__dot--navy" />
              <span className="color-dots__dot color-dots__dot--red" />
              <span className="color-dots__dot color-dots__dot--blue" />
              <span className="color-dots__dot color-dots__dot--green" />
            </div>
          </div>

          <div className="categories-hero__cards">
            {FEATURED_CATEGORIES.map((category) => (
              <Link
                key={category.slug}
                href={`/categoria/${category.slug}`}
                className="fast-card-link"
              >
                <article className="fast-card">
                  <img
                    className="fast-card__icon"
                    src={category.icon}
                    alt=""
                    width={96}
                    height={96}
                  />
                  <h2 className="fast-card__title">
                    {category.multilineLabel ? (
                      <>
                        {category.multilineLabel[0]}
                        <br />
                        {category.multilineLabel[1]}
                      </>
                    ) : (
                      category.label
                    )}
                  </h2>
                </article>
              </Link>
            ))}
          </div>
        </section>

        <section
          className="categories-grid"
          aria-label="Todas las categorías de pago"
        >
          {ALL_GRID_CATEGORIES.map((category) => (
            <Link
              key={category.slug}
              href={`/categoria/${category.slug}`}
              className="category-card-link"
            >
              <article className="category-card">
                <img
                  className="category-card__icon"
                  src={category.icon}
                  alt=""
                  width={94}
                  height={93}
                  loading="lazy"
                />
                <h2 className="category-card__title">{category.label}</h2>
              </article>
            </Link>
          ))}
        </section>
      </div>
    </main>
  );
}

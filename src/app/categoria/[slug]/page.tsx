import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import CategoryExplorer from "@/components/CategoryExplorer";
import { getCategoryBySlug } from "@/data/categories";
import { getConveniosByCategory } from "@/lib/convenios";

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const category = getCategoryBySlug(decodeURIComponent(slug));

  if (!category) {
    return { title: "Categoría no encontrada — TuMarca" };
  }

  return {
    title: `${category.label} — ¿Qué quieres pagar hoy? | TuMarca`,
    description: `Consulta y paga convenios de ${category.label} en línea de forma rápida y segura.`,
  };
}

export default async function CategoryDetailPage({
  params,
}: CategoryPageProps) {
  const { slug } = await params;
  const decodedSlug = decodeURIComponent(slug);
  const category = getCategoryBySlug(decodedSlug);

  if (!category) {
    notFound();
  }

  const initialData = await getConveniosByCategory({
    catalogCategory: category.catalogCategory,
    page: 1,
    limit: 10,
  });

  return (
    <main className="page-canvas">
      {/* Banner superior celeste de ancho completo */}
      <section className="cat-hero-band" aria-labelledby="cat-hero-title">
        <div className="cat-hero-inner">
          <nav className="breadcrumb breadcrumb--cat" aria-label="Ruta de navegación">
            <Link href="/" className="breadcrumb__link">
              Inicio
            </Link>
            <span className="breadcrumb__sep" aria-hidden="true">
              /
            </span>
            <Link href="/que-puedo-pagar" className="breadcrumb__link">
              ¿Qué quieres pagar hoy?
            </Link>
            <span className="breadcrumb__sep" aria-hidden="true">
              /
            </span>
            <span className="breadcrumb__current" aria-current="page">
              {category.label}
            </span>
          </nav>

          <div className="cat-hero-grid">
            <div className="cat-hero-copy">
              <h1 className="cat-hero-title" id="cat-hero-title">
                {category.label}
              </h1>

              <div className="color-dots color-dots--compact" aria-hidden="true">
                <span className="color-dots__dot color-dots__dot--navy" />
                <span className="color-dots__dot color-dots__dot--red" />
                <span className="color-dots__dot color-dots__dot--blue" />
                <span className="color-dots__dot color-dots__dot--green" />
              </div>

              <p className="cat-hero-desc">
                Por favor selecciona el servicio y posteriormente digita los
                datos solicitados para continuar con el proceso.
              </p>
            </div>

            <div className="cat-hero-visual">
              <img
                className="cat-hero-icon"
                src={category.icon}
                alt=""
                width={190}
                height={190}
              />
            </div>
          </div>

          <div className="cat-hero-return">
            <Link href="/que-puedo-pagar" className="cat-return-link">
              <svg
                viewBox="0 0 16 16"
                width="14"
                height="14"
                fill="none"
                aria-hidden="true"
                focusable="false"
              >
                <path
                  d="M13 8H3M3 8L7 4M3 8L7 12"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>Volver</span>
            </Link>
          </div>
        </div>
      </section>

      <div className="cat-body">
        <CategoryExplorer
          slug={category.slug}
          categoryLabel={category.label}
          initialData={initialData}
        />
      </div>
    </main>
  );
}

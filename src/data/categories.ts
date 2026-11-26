export interface CategoryCardItem {
  slug: string;
  label: string;
  /** Etiqueta con salto de línea para las tarjetas cuadradas */
  multilineLabel?: [string, string];
  icon: string;
  isNew?: boolean;
  /** Categoría asociada dentro de convenios.json */
  catalogCategory: string;
}

/** 5 tarjetas de la sección "Pagos Rápidos" en Inicio (/) */
export const FAST_PAYMENT_CATEGORIES: CategoryCardItem[] = [
  {
    slug: "obligaciones-y-creditos",
    label: "Obligaciones y Créditos",
    multilineLabel: ["Obligaciones", "y Créditos"],
    icon: "/img/categorias/category25.svg",
    catalogCategory: "Obligaciones AVAL",
  },
  {
    slug: "servicios-publicos",
    label: "Servicios Públicos",
    multilineLabel: ["Servicios", "Públicos"],
    icon: "/img/categorias/category19.svg",
    catalogCategory: "Servicios Públicos",
  },
  {
    slug: "conjuntos-residenciales",
    label: "Conjuntos Residenciales",
    multilineLabel: ["Conjuntos", "Residenciales"],
    icon: "/img/categorias/category6.svg",
    catalogCategory: "Conjuntos Residenciales",
  },
  {
    slug: "salud-y-medicina",
    label: "Salud y Medicina",
    multilineLabel: ["Salud", "y Medicina"],
    icon: "/img/categorias/category16.svg",
    catalogCategory: "Salud y Medicina",
  },
  {
    slug: "tarjetas-de-credito",
    label: "Tarjetas de Crédito",
    multilineLabel: ["Tarjetas", "de Crédito"],
    icon: "/img/categorias/category13.svg",
    isNew: true,
    catalogCategory: "Obligaciones AVAL",
  },
];

/** 3 tarjetas cuadradas destacadas en la parte superior de /que-puedo-pagar */
export const FEATURED_CATEGORIES: CategoryCardItem[] = [
  {
    slug: "obligaciones-y-creditos",
    label: "Obligaciones y Créditos",
    multilineLabel: ["Obligaciones", "y Créditos"],
    icon: "/img/categorias/category25.svg",
    catalogCategory: "Obligaciones AVAL",
  },
  {
    slug: "servicios-publicos",
    label: "Servicios Públicos",
    multilineLabel: ["Servicios", "Públicos"],
    icon: "/img/categorias/category19.svg",
    catalogCategory: "Servicios Públicos",
  },
  {
    slug: "conjuntos-residenciales",
    label: "Conjuntos Residenciales",
    multilineLabel: ["Conjuntos", "Residenciales"],
    icon: "/img/categorias/category6.svg",
    catalogCategory: "Conjuntos Residenciales",
  },
];

/** 23 categorías horizontales en la grilla de 4 columnas de /que-puedo-pagar */
export const ALL_GRID_CATEGORIES: CategoryCardItem[] = [
  {
    slug: "salud-y-medicina",
    label: "Salud y Medicina",
    icon: "/img/categorias/category16.svg",
    catalogCategory: "Salud y Medicina",
  },
  {
    slug: "asociaciones",
    label: "Asociaciones",
    icon: "/img/categorias/category2.svg",
    catalogCategory: "Asociaciones",
  },
  {
    slug: "centros-comerciales",
    label: "Centros Comerciales",
    icon: "/img/categorias/category3.svg",
    catalogCategory: "Centros Comerciales",
  },
  {
    slug: "comercializadoras",
    label: "Comercializadoras",
    icon: "/img/categorias/category5.svg",
    catalogCategory: "Comercializadoras",
  },
  {
    slug: "cooperativas",
    label: "Cooperativas",
    icon: "/img/categorias/category7.svg",
    catalogCategory: "Cooperativas",
  },
  {
    slug: "empresas-de-seguros",
    label: "Empresas de Seguros",
    icon: "/img/categorias/category15.svg",
    catalogCategory: "Empresas de Seguros",
  },
  {
    slug: "fondo-de-empleados",
    label: "Fondo de Empleados",
    icon: "/img/categorias/category1.svg",
    catalogCategory: "Fondo de empleados",
  },
  {
    slug: "fundaciones",
    label: "Fundaciones",
    icon: "/img/categorias/category9.svg",
    catalogCategory: "Fundaciones",
  },
  {
    slug: "impuestos",
    label: "Impuestos",
    icon: "/img/categorias/category11.svg",
    catalogCategory: "Impuestos",
  },
  {
    slug: "industria",
    label: "Industria",
    icon: "/img/categorias/category12.svg",
    catalogCategory: "Industria",
  },
  {
    slug: "instituciones-educativas",
    label: "Instituciones Educativas",
    icon: "/img/categorias/category4.svg",
    catalogCategory: "Instituciones Educativas",
  },
  {
    slug: "obligaciones-financieras",
    label: "Obligaciones Financieras",
    icon: "/img/categorias/category13.svg",
    catalogCategory: "Obligaciones AVAL",
  },
  {
    slug: "otros-servicios",
    label: "Otros Servicios",
    icon: "/img/categorias/category14.svg",
    catalogCategory: "Otros Servicios",
  },
  {
    slug: "pagos-pila",
    label: "Pagos PILA",
    icon: "/img/categorias/category27.svg",
    catalogCategory: "Pagos PILA",
  },
  {
    slug: "servicios-de-seguridad",
    label: "Servicios de Seguridad",
    icon: "/img/categorias/category8.svg",
    catalogCategory: "Servicios de Seguridad",
  },
  {
    slug: "servicios-de-transporte",
    label: "Servicios de Transporte",
    icon: "/img/categorias/category17.svg",
    catalogCategory: "Servicios de Transporte",
  },
  {
    slug: "servicios-exequiales",
    label: "Servicios Exequiales",
    icon: "/img/categorias/category10.svg",
    catalogCategory: "Servicios Exequiales",
  },
  {
    slug: "servicios-inmobiliarios",
    label: "Servicios Inmobiliarios",
    icon: "/img/categorias/category18.svg",
    catalogCategory: "Servicios Inmobiliarios",
  },
  {
    slug: "tecnologia",
    label: "Tecnología",
    icon: "/img/categorias/category20.svg",
    catalogCategory: "Tecnología",
  },
  {
    slug: "telecomunicacion",
    label: "Telecomunicación",
    icon: "/img/categorias/category22.svg",
    catalogCategory: "Telecomunicación",
  },
  {
    slug: "telefonia-celular",
    label: "Telefonía Celular",
    icon: "/img/categorias/category21.svg",
    catalogCategory: "Telefonía Celular",
  },
  {
    slug: "television-por-suscripcion",
    label: "Televisión por Suscripción",
    icon: "/img/categorias/category23.svg",
    catalogCategory: "Televisión por Suscripción",
  },
  {
    slug: "viajes-y-turismo",
    label: "Viajes y Turismo",
    icon: "/img/categorias/category24.svg",
    catalogCategory: "Viajes y Turismo",
  },
];

const ALL_KNOWN_CATEGORIES: CategoryCardItem[] = [
  ...FEATURED_CATEGORIES,
  ...ALL_GRID_CATEGORIES,
  ...FAST_PAYMENT_CATEGORIES,
];

export function getCategoryBySlug(slug: string): CategoryCardItem | null {
  return ALL_KNOWN_CATEGORIES.find((item) => item.slug === slug) ?? null;
}

export const COLOMBIA_DEPARTMENTS: string[] = [
  "Amazonas",
  "Antioquia",
  "Arauca",
  "Atlántico",
  "Bogotá D.C.",
  "Bolívar",
  "Boyacá",
  "Caldas",
  "Caquetá",
  "Casanare",
  "Cauca",
  "Cesar",
  "Chocó",
  "Córdoba",
  "Cundinamarca",
  "Guainía",
  "Guaviare",
  "Huila",
  "La Guajira",
  "Magdalena",
  "Meta",
  "Nariño",
  "Norte de Santander",
  "Putumayo",
  "Quindío",
  "Risaralda",
  "San Andrés y Providencia",
  "Santander",
  "Sucre",
  "Tolima",
  "Valle del Cauca",
  "Vaupés",
  "Vichada",
];

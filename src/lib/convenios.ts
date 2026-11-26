import { readFile } from "node:fs/promises";
import path from "node:path";

export interface ConvenioInputField {
  label: string;
  id: string;
}

export interface ConvenioRecord {
  idConv: string;
  name: string;
  category: string;
  refLabel: string;
  inputs: ConvenioInputField[];
  hasCaptcha: boolean;
  logo: string;
  location?: string;
}

export interface IndexedConvenio extends ConvenioRecord {
  normName: string;
  normWords: string[];
  normId: string;
  normCategory: string;
}

let cachedList: IndexedConvenio[] | null = null;
let cachedById: Map<string, ConvenioRecord> | null = null;

export function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function formatConvenioName(name: string): string {
  return name
    .toLowerCase()
    .replace(
      /(^|\s)([^\s])/g,
      (_, space: string, ch: string) => space + ch.toUpperCase()
    );
}

export async function getConveniosIndex(): Promise<IndexedConvenio[]> {
  if (cachedList) return cachedList;

  const filePath = path.join(process.cwd(), "convenios.json");
  const raw = await readFile(filePath, "utf-8");
  const parsed = JSON.parse(raw) as ConvenioRecord[];

  const map = new Map<string, ConvenioRecord>();
  const list: IndexedConvenio[] = parsed.map((item) => {
    map.set(item.idConv, item);
    const normName = normalizeText(item.name);
    return {
      ...item,
      normName,
      normWords: normName.split(" ").filter(Boolean),
      normId: normalizeText(item.idConv),
      normCategory: normalizeText(item.category),
    };
  });

  cachedById = map;
  cachedList = list;
  return list;
}

export async function getConvenioById(
  idConv: string
): Promise<ConvenioRecord | null> {
  if (!cachedById) {
    await getConveniosIndex();
  }
  return cachedById?.get(idConv) ?? null;
}

export interface CategoryPageResult {
  items: Array<{
    idConv: string;
    name: string;
    category: string;
    logo: string;
  }>;
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

const DEPARTMENT_KEYWORDS: Record<string, string[]> = {
  "bogota d.c.": ["bogota", "btg", "usaquen", "chapinero", "fontibon", "suba", "kennedy", "hayuelos", "tintal"],
  antioquia: ["antioquia", "medellin", "envigado", "bello", "itagui", "sabaneta", "rionegro", "apartado"],
  "valle del cauca": ["valle", "cali", "palmira", "buenaventura", "tulua", "buga", "cartago", "jamundi", "yumbo", "pance"],
  atlantico: ["atlantico", "barranquilla", "soledad", "malambo", "puerto colombia"],
  bolivar: ["bolivar", "cartagena", "magangue", "turbaco"],
  santander: ["santander", "bucaramanga", "floridablanca", "giron", "piedecuesta", "barrancabermeja"],
  cundinamarca: ["cundinamarca", "chia", "soacha", "zipaquira", "cajica", "fusagasuga", "girardot", "facatativa", "mosquera", "funza", "madrid", "tocancipa"],
  tolima: ["tolima", "ibague", "espinal", "melgar", "honda"],
  meta: ["meta", "villavicencio", "acacias", "granada"],
  caldas: ["caldas", "manizales", "chinchina", "villamaria", "dorada"],
  risaralda: ["risaralda", "pereira", "dosquebradas", "santa rosa"],
  quindio: ["quindio", "armenia", "calarca", "montenegro"],
  huila: ["huila", "neiva", "pitalito", "garzon"],
  cauca: ["cauca", "popayan", "santander de quilichao"],
  narino: ["narino", "pasto", "ipiales", "tumaco"],
  boyaca: ["boyaca", "tunja", "duitama", "sogamoso", "chiquinquira"],
  magdalena: ["magdalena", "santa marta", "cienaga"],
  cesar: ["cesar", "valledupar", "aguachica"],
  cordoba: ["cordoba", "monteria", "cerete", "lorica"],
  sucre: ["sucre", "sincelejo", "corozal"],
  "norte de santander": ["norte de santander", "cucuta", "ocana", "pamplona"],
  casanare: ["casanare", "yopal", "aguazul"],
  "la guajira": ["guajira", "riohacha", "maicao"],
};

export async function getConveniosByCategory(options: {
  catalogCategory: string;
  query?: string;
  department?: string;
  page?: number;
  limit?: number;
}): Promise<CategoryPageResult> {
  const index = await getConveniosIndex();
  const normCat = normalizeText(options.catalogCategory);
  const normQuery = normalizeText(options.query ?? "");
  const queryTokens = normQuery ? normQuery.split(" ").filter(Boolean) : [];
  const normDept = normalizeText(options.department ?? "");
  const deptKeywords = normDept
    ? DEPARTMENT_KEYWORDS[normDept] ?? [normDept]
    : [];

  const filtered: Array<{ item: IndexedConvenio; score: number }> = [];

  for (const item of index) {
    if (item.normCategory !== normCat) continue;

    if (deptKeywords.length > 0) {
      const hay = `${item.normName} ${normalizeText(item.location ?? "")}`;
      const matchesDept = deptKeywords.some((kw) => hay.includes(kw));
      if (!matchesDept) continue;
    }

    if (queryTokens.length > 0) {
      const matchesQuery = queryTokens.every(
        (t) => item.normName.includes(t) || item.normId.includes(t)
      );
      if (!matchesQuery) continue;

      let score = 100;
      if (item.normName === normQuery || item.normId === normQuery) score = 500;
      else if (item.normName.startsWith(normQuery)) score = 400;
      else if (item.normName.includes(normQuery)) score = 300;
      filtered.push({ item, score });
    } else {
      filtered.push({ item, score: 0 });
    }
  }

  if (queryTokens.length > 0) {
    filtered.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.item.normName.localeCompare(b.item.normName, "es");
    });
  }

  const safeLimit = Math.min(Math.max(options.limit ?? 10, 10), 80);
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / safeLimit));
  const safePage = Math.min(Math.max(options.page ?? 1, 1), totalPages);
  const start = (safePage - 1) * safeLimit;

  const items = filtered.slice(start, start + safeLimit).map(({ item }) => ({
    idConv: item.idConv,
    name: item.name,
    category: item.category,
    logo: item.logo,
  }));

  return {
    items,
    total,
    page: safePage,
    limit: safeLimit,
    totalPages,
  };
}

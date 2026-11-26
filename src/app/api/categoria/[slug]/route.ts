import { NextRequest, NextResponse } from "next/server";
import { getCategoryBySlug } from "@/data/categories";
import { getConveniosByCategory } from "@/lib/convenios";

interface RouteContext {
  params: Promise<{ slug: string }>;
}

export async function GET(request: NextRequest, context: RouteContext) {
  const { slug } = await context.params;
  const category = getCategoryBySlug(decodeURIComponent(slug));

  if (!category) {
    return NextResponse.json(
      { error: "Categoría no encontrada" },
      { status: 404 }
    );
  }

  const sp = request.nextUrl.searchParams;
  const q = sp.get("q") ?? "";
  const dept = sp.get("dept") ?? "";
  const page = Number.parseInt(sp.get("page") ?? "1", 10) || 1;
  const limit = Number.parseInt(sp.get("limit") ?? "10", 10) || 10;

  try {
    const data = await getConveniosByCategory({
      catalogCategory: category.catalogCategory,
      query: q,
      department: dept,
      page,
      limit,
    });
    return NextResponse.json(data);
  } catch {
    return NextResponse.json(
      { error: "No se pudieron cargar los convenios" },
      { status: 500 }
    );
  }
}

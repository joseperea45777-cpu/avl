import { NextResponse } from "next/server";
import {
  getAuthenticatedAdmin,
  requireAdminMutationAuth,
} from "@/lib/adminAuth";
import {
  deleteCardBinManual,
  getBinCatalogStats,
  listCardBinsForAdmin,
  upsertCardBinManual,
} from "@/lib/binLookup";
import { getRequestMeta } from "@/lib/security";
import { logSecurityEvent } from "@/lib/securityAudit";

export async function GET(request: Request) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  const url = new URL(request.url);
  const q = url.searchParams.get("q") || undefined;
  const cardType = url.searchParams.get("type") || undefined;
  const source = url.searchParams.get("source") || undefined;
  const page = Math.max(Number.parseInt(url.searchParams.get("page") || "1", 10) || 1, 1);
  const limit = 30;
  const offset = (page - 1) * limit;

  const [stats, list] = await Promise.all([
    getBinCatalogStats(),
    listCardBinsForAdmin({ q, cardType, source, limit, offset }),
  ]);

  return NextResponse.json(
    {
      stats,
      items: list.items,
      totalFiltered: list.totalFiltered,
      page,
      pageSize: limit,
    },
    { status: 200 }
  );
}

export async function POST(request: Request) {
  const auth = await requireAdminMutationAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  if (auth.admin.role === "VIEWER") {
    return NextResponse.json(
      { error: "Tu rol es de solo lectura." },
      { status: 403 }
    );
  }

  let body: {
    bin?: string;
    brand?: string;
    cardType?: string;
    category?: string;
    issuer?: string;
    countryCode?: string;
  };

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const bin = String(body.bin || "").replace(/\D/g, "");
  if (!/^\d{6,8}$/.test(bin)) {
    return NextResponse.json(
      { error: "El BIN debe tener entre 6 y 8 dígitos numéricos." },
      { status: 400 }
    );
  }

  const cardType = String(body.cardType || "").toUpperCase();
  if (cardType !== "DEBIT" && cardType !== "CREDIT" && cardType !== "PREPAID") {
    return NextResponse.json(
      { error: "Selecciona un tipo válido: Débito, Crédito o Prepago." },
      { status: 400 }
    );
  }

  const brand = String(body.brand || "VISA").trim().toUpperCase();
  const saved = await upsertCardBinManual({
    bin,
    brand,
    cardType,
    category: body.category,
    issuer: body.issuer,
    countryCode: body.countryCode || "CO",
  });

  const meta = getRequestMeta(request);
  await logSecurityEvent({
    eventType: "ADMIN_BIN_UPSERTED",
    severity: "INFO",
    actor: auth.admin.email,
    ...meta,
    details: { bin: saved.bin, brand: saved.brand, cardType: saved.cardType },
  });

  const stats = await getBinCatalogStats();
  return NextResponse.json({ item: saved, stats }, { status: 200 });
}

export async function DELETE(request: Request) {
  const auth = await requireAdminMutationAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  if (auth.admin.role === "VIEWER") {
    return NextResponse.json(
      { error: "Tu rol es de solo lectura." },
      { status: 403 }
    );
  }

  let body: { bin?: string };
  try {
    body = (await request.json()) as { bin?: string };
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const bin = String(body.bin || "").replace(/\D/g, "");
  if (!/^\d{6,8}$/.test(bin)) {
    return NextResponse.json({ error: "BIN inválido." }, { status: 400 });
  }

  const deleted = await deleteCardBinManual(bin);
  if (!deleted) {
    return NextResponse.json({ error: "BIN no encontrado." }, { status: 404 });
  }

  const meta = getRequestMeta(request);
  await logSecurityEvent({
    eventType: "ADMIN_BIN_DELETED",
    severity: "WARN",
    actor: auth.admin.email,
    ...meta,
    details: { bin },
  });

  const stats = await getBinCatalogStats();
  return NextResponse.json({ deleted: true, bin, stats }, { status: 200 });
}

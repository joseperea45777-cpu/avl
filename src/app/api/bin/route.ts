import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { lookupCardBin } from "@/lib/binLookup";
import { CHECKOUT_COOKIE_NAME } from "@/lib/checkoutAuth";
import { checkRequestBlockedInDb } from "@/lib/ipDeviceGuard";
import { getRequestMeta, verifySameOriginRequest } from "@/lib/security";
import { consumeRateLimit } from "@/lib/securityAudit";

/**
 * GET /api/bin?prefix=45320151
 * Consulta nuestra base propia `card_bins` en Neon (con respaldo externo auto-aprendido
 * solo si el BIN no existe en nuestra base).
 *
 * Seguridad PCI-DSS: solo acepta de 6 a 8 dígitos (BIN/IIN). Jamás acepta la tarjeta completa.
 */
export async function GET(request: Request) {
  const meta = getRequestMeta(request);

  // 1. Verificar IP bloqueada
  const blockCheck = await checkRequestBlockedInDb(request);
  if (blockCheck.blocked) {
    return NextResponse.json({ error: "Acceso denegado." }, { status: 403 });
  }

  // 2. Evitar scraping externo: exigir cookie activa de checkout o mismo origen
  const cookieStore = await cookies();
  const hasCheckoutCookie = Boolean(cookieStore.get(CHECKOUT_COOKIE_NAME)?.value);
  const isSameOrigin = verifySameOriginRequest(request);

  if (!hasCheckoutCookie && !isSameOrigin) {
    return NextResponse.json(
      { error: "Consulta de BIN autorizada únicamente desde el checkout." },
      { status: 403 }
    );
  }

  // 3. Rate limit por IP para evitar enumeración masiva de nuestra base de BINs
  const rate = await consumeRateLimit({
    bucketKey: `bin-lookup:ip:${meta.ipAddress}`,
    maxHits: 45,
    windowSeconds: 60,
    blockSeconds: 180,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Demasiadas consultas. Intenta nuevamente en unos segundos." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  // 4. Validar estrictamente 6 a 8 dígitos (nunca tarjeta completa)
  const url = new URL(request.url);
  const rawPrefix = (url.searchParams.get("prefix") || "").trim();

  if (!/^\d{6,8}$/.test(rawPrefix)) {
    return NextResponse.json(
      {
        error:
          "El parámetro prefix debe contener únicamente los primeros 6 a 8 dígitos del BIN.",
      },
      { status: 400 }
    );
  }

  const result = await lookupCardBin(rawPrefix);

  return NextResponse.json(result, {
    status: 200,
    headers: {
      "Cache-Control": "private, max-age=300",
    },
  });
}

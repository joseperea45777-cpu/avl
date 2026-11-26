import { NextResponse } from "next/server";
import { validateCheckoutCookieForPage } from "@/lib/checkoutAuth";
import { getRequestMeta } from "@/lib/security";
import { getSession } from "@/lib/sessionStore";

/**
 * Consulta segura de estado en tiempo real para el navegador del pagador que
 * está esperando confirmación administrativa (ej. Bre-B).
 * Requiere cookie HttpOnly vinculada a esa sesión + User-Agent matching (anti-IDOR).
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const sessionId = (url.searchParams.get("sid") || "").trim();
  const meta = getRequestMeta(request);

  if (!sessionId || !/^cs_[a-f0-9]{24}$/.test(sessionId)) {
    return NextResponse.json({ error: "Sesión inválida." }, { status: 400 });
  }

  const auth = await validateCheckoutCookieForPage(sessionId, meta.userAgent);
  if (!auth.valid) {
    return NextResponse.json({ error: "No autorizado." }, { status: 403 });
  }

  const session = await getSession(sessionId);
  if (!session) {
    return NextResponse.json(
      { error: "Sesión no encontrada." },
      { status: 404 }
    );
  }

  const { webhookUrl: _hiddenWebhook, ...publicSession } = session;
  void _hiddenWebhook;
  return NextResponse.json(publicSession, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}

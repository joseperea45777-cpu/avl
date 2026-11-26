import { NextResponse } from "next/server";
import { verifyMerchantSignedRequest } from "@/lib/security";
import { getSession } from "@/lib/sessionStore";

interface RouteContext {
  params: Promise<{ sessionId: string }>;
}

/**
 * Endpoint privado servidor-a-servidor (requiere X-Gateway-Key + Timestamp + Nonce + HMAC).
 * Nunca expone datos de una sesión a consultas anónimas de terceros (anti-IDOR).
 */
export async function GET(request: Request, context: RouteContext) {
  const { sessionId } = await context.params;
  const auth = await verifyMerchantSignedRequest(
    request,
    `GET:/api/sessions/${sessionId}`
  );

  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.reason || "No autorizado." },
      { status: 401 }
    );
  }

  const session = await getSession(sessionId);
  if (!session) {
    return NextResponse.json(
      { error: "Sesión de pago no encontrada." },
      { status: 404 }
    );
  }

  return NextResponse.json(session, { status: 200 });
}

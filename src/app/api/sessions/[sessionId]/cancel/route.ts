import { NextResponse } from "next/server";
import { validateCheckoutMutation } from "@/lib/checkoutAuth";
import { getSession, markSessionCancelled } from "@/lib/sessionStore";
import { dispatchMerchantWebhook } from "@/lib/webhookDispatcher";

interface RouteContext {
  params: Promise<{ sessionId: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  const { sessionId } = await context.params;

  const auth = await validateCheckoutMutation(sessionId, request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const current = await getSession(sessionId);
  if (!current) {
    return NextResponse.json(
      { error: "Sesión no encontrada." },
      { status: 404 }
    );
  }

  if (
    current.status === "APPROVED" ||
    current.status === "PENDING_CONFIRMATION"
  ) {
    return NextResponse.json(
      {
        error:
          "No se puede cancelar una transacción ya aprobada o en verificación.",
      },
      { status: 409 }
    );
  }

  const updated = await markSessionCancelled(sessionId, "customer");
  if (updated) {
    await dispatchMerchantWebhook(updated);
  }

  return NextResponse.json(
    {
      status: "CANCELLED",
      cancelUrl: current.cancelUrl,
      returnUrl: current.returnUrl,
    },
    { status: 200 }
  );
}

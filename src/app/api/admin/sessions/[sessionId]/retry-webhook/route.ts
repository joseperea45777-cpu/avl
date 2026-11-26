import { NextResponse } from "next/server";
import { requireAdminMutationAuth } from "@/lib/adminAuth";
import { getSession, getSessionDetailForAdmin } from "@/lib/sessionStore";
import { dispatchMerchantWebhook } from "@/lib/webhookDispatcher";

interface RouteContext {
  params: Promise<{ sessionId: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  const auth = await requireAdminMutationAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { sessionId } = await context.params;
  const session = await getSession(sessionId);
  if (!session) {
    return NextResponse.json(
      { error: "Sesión no encontrada." },
      { status: 404 }
    );
  }

  if (!session.webhookUrl) {
    return NextResponse.json(
      { error: "Esta sesión (sandbox) no tiene un webhookUrl configurado." },
      { status: 400 }
    );
  }

  const delivery = await dispatchMerchantWebhook(
    session,
    `admin:${auth.admin.email}`
  );
  const detail = await getSessionDetailForAdmin(sessionId);

  return NextResponse.json({ delivery, detail }, { status: 200 });
}

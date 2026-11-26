import { NextResponse } from "next/server";
import {
  getAuthenticatedAdmin,
  requireAdminMutationAuth,
} from "@/lib/adminAuth";
import { generateNumericCode } from "@/lib/security";
import {
  deleteSession,
  getSession,
  getSessionDetailForAdmin,
  overrideSessionStatusByAdmin,
} from "@/lib/sessionStore";
import { dispatchMerchantWebhook } from "@/lib/webhookDispatcher";
import type { SessionStatus } from "@/types/gateway";

interface RouteContext {
  params: Promise<{ sessionId: string }>;
}

const ALLOWED_ADMIN_STATUSES = new Set<SessionStatus>([
  "APPROVED",
  "DECLINED",
  "REFUNDED",
  "CANCELLED",
]);

export async function GET(_request: Request, context: RouteContext) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  const { sessionId } = await context.params;
  const detail = await getSessionDetailForAdmin(sessionId);
  if (!detail) {
    return NextResponse.json(
      { error: "Sesión no encontrada." },
      { status: 404 }
    );
  }

  return NextResponse.json(detail, { status: 200 });
}

export async function PATCH(request: Request, context: RouteContext) {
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

  const { sessionId } = await context.params;
  let body: { status?: string; reason?: string; notifyWebhook?: boolean };
  try {
    body = (await request.json()) as {
      status?: string;
      reason?: string;
      notifyWebhook?: boolean;
    };
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const nextStatus = String(body.status || "").toUpperCase() as SessionStatus;
  if (!ALLOWED_ADMIN_STATUSES.has(nextStatus)) {
    return NextResponse.json(
      { error: "Estado administrativo no permitido." },
      { status: 400 }
    );
  }

  const existing = await getSession(sessionId);
  if (!existing) {
    return NextResponse.json(
      { error: "Sesión no encontrada." },
      { status: 404 }
    );
  }

  const txPrefix =
    existing.method === "tarjetas"
      ? "CRD"
      : existing.method === "pse"
        ? "PSE"
        : "BRB";

  const updated = await overrideSessionStatusByAdmin(
    sessionId,
    nextStatus,
    auth.admin.email,
    body.reason?.trim().slice(0, 200),
    nextStatus === "APPROVED"
      ? {
          transactionId:
            existing.result?.transactionId ||
            `${txPrefix}-${Date.now().toString().slice(-8)}`,
          cus: existing.result?.cus || generateNumericCode(10),
          authCode: existing.result?.authCode || generateNumericCode(6),
        }
      : undefined
  );

  if (!updated) {
    return NextResponse.json(
      { error: "Sesión no encontrada." },
      { status: 404 }
    );
  }

  if (body.notifyWebhook !== false && updated.webhookUrl) {
    await dispatchMerchantWebhook(updated, `admin:${auth.admin.email}`);
  }

  const detail = await getSessionDetailForAdmin(sessionId);
  return NextResponse.json(detail, { status: 200 });
}

export async function DELETE(request: Request, context: RouteContext) {
  const auth = await requireAdminMutationAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  if (auth.admin.role === "VIEWER") {
    return NextResponse.json(
      { error: "Tu rol no tiene permisos de eliminación." },
      { status: 403 }
    );
  }

  const { sessionId } = await context.params;
  const deleted = await deleteSession(sessionId);
  if (!deleted) {
    return NextResponse.json(
      { error: "La transacción no existe o ya fue eliminada." },
      { status: 404 }
    );
  }

  return NextResponse.json(
    { ok: true, sessionId, message: "Transacción eliminada con éxito." },
    { status: 200 }
  );
}

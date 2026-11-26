import { NextResponse } from "next/server";
import {
  listAdminSessions,
  requireAdminMutationAuth,
  revokeAdminSessionById,
  revokeOtherAdminSessions,
} from "@/lib/adminAuth";
import { getRequestMeta } from "@/lib/security";

export async function DELETE(request: Request) {
  const auth = await requireAdminMutationAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const meta = getRequestMeta(request);
  let body: { sessionId?: string; revokeOthers?: boolean };
  try {
    body = (await request.json()) as {
      sessionId?: string;
      revokeOthers?: boolean;
    };
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  if (body.revokeOthers) {
    const revokedCount = await revokeOtherAdminSessions(
      auth.admin.id,
      auth.admin.currentSessionId,
      auth.admin.email,
      meta
    );
    const activeSessions = await listAdminSessions(
      auth.admin.id,
      auth.admin.currentSessionId
    );
    return NextResponse.json({ revokedCount, activeSessions }, { status: 200 });
  }

  const targetSessionId = String(body.sessionId || "").trim();
  if (!targetSessionId) {
    return NextResponse.json(
      { error: "Indica la sesión a revocar." },
      { status: 400 }
    );
  }

  if (targetSessionId === auth.admin.currentSessionId) {
    return NextResponse.json(
      { error: "Usa el botón Salir para cerrar tu sesión actual." },
      { status: 400 }
    );
  }

  const revoked = await revokeAdminSessionById(
    auth.admin.id,
    targetSessionId,
    auth.admin.email,
    meta
  );
  const activeSessions = await listAdminSessions(
    auth.admin.id,
    auth.admin.currentSessionId
  );

  return NextResponse.json({ revoked, activeSessions }, { status: 200 });
}

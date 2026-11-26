import { NextResponse } from "next/server";
import {
  changeAdminPassword,
  listAdminSessions,
  requireAdminMutationAuth,
} from "@/lib/adminAuth";
import { getRequestMeta } from "@/lib/security";

export async function POST(request: Request) {
  const auth = await requireAdminMutationAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const meta = getRequestMeta(request);
  let body: { currentPassword?: string; newPassword?: string };
  try {
    body = (await request.json()) as {
      currentPassword?: string;
      newPassword?: string;
    };
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const currentPassword = String(body.currentPassword || "");
  const newPassword = String(body.newPassword || "");

  if (!currentPassword || !newPassword) {
    return NextResponse.json(
      { error: "Completa tu contraseña actual y la nueva contraseña." },
      { status: 400 }
    );
  }

  const result = await changeAdminPassword(
    auth.admin.id,
    currentPassword,
    newPassword,
    auth.admin.currentSessionId,
    auth.admin.email,
    meta
  );

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  const activeSessions = await listAdminSessions(
    auth.admin.id,
    auth.admin.currentSessionId
  );

  return NextResponse.json(
    {
      ok: true,
      revokedSessions: result.revokedSessions,
      activeSessions,
    },
    { status: 200 }
  );
}

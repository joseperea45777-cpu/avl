import { NextResponse } from "next/server";
import { requireAdminMutationAuth } from "@/lib/adminAuth";
import { clearAllSessions } from "@/lib/sessionStore";

export async function DELETE(request: Request) {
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

  const deletedCount = await clearAllSessions();

  return NextResponse.json(
    {
      ok: true,
      deletedCount,
      message: `Se han eliminado ${deletedCount} transacciones correctamente.`,
    },
    { status: 200 }
  );
}

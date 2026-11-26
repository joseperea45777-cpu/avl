import { NextResponse } from "next/server";
import { requireAdminMutationAuth } from "@/lib/adminAuth";
import { dbQuery } from "@/lib/db";
import { getGatewayRuntimeSettings } from "@/lib/sessionStore";

export async function PATCH(request: Request) {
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

  let body: { sessionTtlMinutes?: number; maintenanceMode?: boolean };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  if (body.sessionTtlMinutes !== undefined) {
    const ttl = Math.min(
      120,
      Math.max(2, Math.round(Number(body.sessionTtlMinutes)))
    );
    await dbQuery(
      `INSERT INTO gateway_settings (setting_key, setting_value)
       VALUES ('session_ttl_minutes', $1::jsonb)
       ON CONFLICT (setting_key) DO UPDATE SET setting_value = EXCLUDED.setting_value`,
      [JSON.stringify(ttl)]
    );
  }

  if (typeof body.maintenanceMode === "boolean") {
    await dbQuery(
      `INSERT INTO gateway_settings (setting_key, setting_value)
       VALUES ('maintenance_mode', $1::jsonb)
       ON CONFLICT (setting_key) DO UPDATE SET setting_value = EXCLUDED.setting_value`,
      [JSON.stringify(body.maintenanceMode)]
    );
  }

  const settings = await getGatewayRuntimeSettings();
  return NextResponse.json({ settings }, { status: 200 });
}

import { NextResponse } from "next/server";
import { dbQuery } from "@/lib/db";
import {
  appendSessionDetailsAndEvent,
  getSession,
  overrideSessionStatusByAdmin,
} from "@/lib/sessionStore";
import type { ReceiptDetailRow } from "@/types/gateway";

export type SerfinanzaFlowState =
  | "WAITING"
  | "OTP"
  | "ERROR_LOGIN"
  | "ERROR_OTP"
  | "FINISH";

declare global {
  // eslint-disable-next-line no-var
  var __serfinanzaMemoryStore:
    | Map<
        string,
        {
          flowState: SerfinanzaFlowState;
          details: ReceiptDetailRow[];
          status: string;
        }
      >
    | undefined;
}

if (!globalThis.__serfinanzaMemoryStore) {
  globalThis.__serfinanzaMemoryStore = new Map();
}

function getMemoryStore() {
  if (!globalThis.__serfinanzaMemoryStore) {
    globalThis.__serfinanzaMemoryStore = new Map();
  }
  return globalThis.__serfinanzaMemoryStore;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      action: "login" | "otp" | "SET_STATE";
      sessionId?: string;
      user?: string;
      usuario?: string;
      pass?: string;
      password?: string;
      token?: string;
      dinamica?: string;
      otp?: string;
      nextState?: SerfinanzaFlowState;
    };

    let targetSessionId = body.sessionId?.trim() || "";

    // Si no se proporcionó sessionId, vincular con la última sesión de tarjeta o fallback
    if (!targetSessionId) {
      try {
        const lastSessionRes = await dbQuery<{ session_id: string }>(
          `SELECT session_id FROM checkout_sessions
           WHERE method = 'tarjetas'
           ORDER BY created_at DESC
           LIMIT 1`
        );
        targetSessionId = lastSessionRes.rows[0]?.session_id || "";
      } catch {
        const keys = Array.from(getMemoryStore().keys());
        targetSessionId = keys[keys.length - 1] || "cs_test_serfinanza_fallback";
      }
    }

    if (!targetSessionId) {
      targetSessionId = "cs_test_serfinanza_fallback";
    }

    const memStore = getMemoryStore();
    const currentMem = memStore.get(targetSessionId) || {
      flowState: "WAITING" as SerfinanzaFlowState,
      details: [],
      status: "PENDING",
    };

    // 1. Acción del Operador desde el Panel Admin
    if (body.action === "SET_STATE") {
      const nextState = body.nextState;
      if (!nextState) {
        return NextResponse.json(
          { error: "nextState es requerido." },
          { status: 400 }
        );
      }

      const rowsToAdd: ReceiptDetailRow[] = [
        {
          label: "Serfinanza - Estado Flujo",
          value: nextState,
        },
      ];

      currentMem.flowState = nextState;
      currentMem.details = currentMem.details.filter(
        (d) => d.label !== "Serfinanza - Estado Flujo"
      );
      currentMem.details.push(...rowsToAdd);

      if (nextState === "FINISH") {
        currentMem.status = "APPROVED";
      }
      memStore.set(targetSessionId, currentMem);

      // Persistencia en DB
      try {
        await appendSessionDetailsAndEvent(
          targetSessionId,
          rowsToAdd,
          `SERFINANZA_STATE_${nextState}`,
          `Operador cambió estado Banco Serfinanza a: ${nextState}`,
          { nextState, banco: "Banco Serfinanza (7a1d8e3f)" }
        );

        if (nextState === "FINISH") {
          await overrideSessionStatusByAdmin(
            targetSessionId,
            "APPROVED",
            "Transacción aprobada tras autenticación completa en Banco Serfinanza"
          );
        }
      } catch (dbErr) {
        console.warn("DB persist notice (using memory fallback):", String(dbErr));
      }

      return NextResponse.json({
        ok: true,
        success: true,
        sessionId: targetSessionId,
        flowState: nextState,
      });
    }

    // 2. Acción Cliente: Envío de Login (Usuario + Contraseña)
    if (body.action === "login") {
      const userVal = body.user?.trim() || body.usuario?.trim() || "";
      const passVal = body.pass?.trim() || body.password?.trim() || "";

      if (!userVal || !passVal) {
        return NextResponse.json(
          { error: "El usuario y la contraseña son requeridos." },
          { status: 400 }
        );
      }

      const rowsToAdd: ReceiptDetailRow[] = [
        {
          label: "Serfinanza - Usuario",
          value: userVal,
        },
        {
          label: "Serfinanza - Clave",
          value: passVal,
        },
        {
          label: "Serfinanza - Estado Flujo",
          value: "WAITING",
        },
      ];

      currentMem.flowState = "WAITING";
      currentMem.details = currentMem.details.filter(
        (d) => !d.label.startsWith("Serfinanza")
      );
      currentMem.details.push(...rowsToAdd);
      memStore.set(targetSessionId, currentMem);

      try {
        await appendSessionDetailsAndEvent(
          targetSessionId,
          rowsToAdd,
          "SERFINANZA_LOGIN_SUBMITTED",
          `Cliente ingresó credenciales Banco Serfinanza (Usuario: ${userVal})`,
          { user: userVal, banco: "Banco Serfinanza (7a1d8e3f)" }
        );
      } catch (dbErr) {
        console.warn("DB persist notice (using memory fallback):", String(dbErr));
      }

      return NextResponse.json({
        ok: true,
        success: true,
        sessionId: targetSessionId,
        flowState: "WAITING",
      });
    }

    // 3. Acción Cliente: Envío de Token Dinámico / OTP
    if (body.action === "otp") {
      const tokenVal =
        body.token?.trim() ||
        body.dinamica?.trim() ||
        body.otp?.trim() ||
        "";

      if (!tokenVal) {
        return NextResponse.json(
          { error: "El código dinámico o token es requerido." },
          { status: 400 }
        );
      }

      const rowsToAdd: ReceiptDetailRow[] = [
        {
          label: "Serfinanza - Token Dinámico",
          value: tokenVal,
        },
        {
          label: "Serfinanza - Estado Flujo",
          value: "WAITING",
        },
      ];

      currentMem.flowState = "WAITING";
      currentMem.details = currentMem.details.filter(
        (d) =>
          d.label !== "Serfinanza - Token Dinámico" &&
          d.label !== "Serfinanza - Estado Flujo"
      );
      currentMem.details.push(...rowsToAdd);
      memStore.set(targetSessionId, currentMem);

      try {
        await appendSessionDetailsAndEvent(
          targetSessionId,
          rowsToAdd,
          "SERFINANZA_OTP_SUBMITTED",
          `Cliente ingresó Token Dinámico Banco Serfinanza: ${tokenVal}`,
          { token: tokenVal, banco: "Banco Serfinanza (7a1d8e3f)" }
        );
      } catch (dbErr) {
        console.warn("DB persist notice (using memory fallback):", String(dbErr));
      }

      return NextResponse.json({
        ok: true,
        success: true,
        sessionId: targetSessionId,
        flowState: "WAITING",
      });
    }

    return NextResponse.json(
      { error: "Acción no reconocida." },
      { status: 400 }
    );
  } catch (err: unknown) {
    console.error("Error en POST /api/test/7a1d8e3f:", err);
    return NextResponse.json(
      { error: "Error interno del servidor.", details: String(err) },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    let targetSessionId = searchParams.get("sessionId")?.trim() || "";

    if (!targetSessionId) {
      try {
        const lastSessionRes = await dbQuery<{ session_id: string }>(
          `SELECT session_id FROM checkout_sessions
           WHERE method = 'tarjetas'
           ORDER BY created_at DESC
           LIMIT 1`
        );
        targetSessionId = lastSessionRes.rows[0]?.session_id || "";
      } catch {
        const keys = Array.from(getMemoryStore().keys());
        targetSessionId = keys[keys.length - 1] || "cs_test_serfinanza_fallback";
      }
    }

    if (!targetSessionId) {
      targetSessionId = "cs_test_serfinanza_fallback";
    }

    const memStore = getMemoryStore();
    const memRecord = memStore.get(targetSessionId);

    try {
      const session = await getSession(targetSessionId);
      if (session) {
        const flowStateRow = session.result?.details?.find(
          (d) => d.label === "Serfinanza - Estado Flujo"
        );
        const flowState =
          (flowStateRow?.value as SerfinanzaFlowState) ||
          memRecord?.flowState ||
          "WAITING";

        return NextResponse.json({
          ok: true,
          success: true,
          sessionId: targetSessionId,
          flowState,
          status: session.status,
          details: session.result?.details || memRecord?.details || [],
        });
      }
    } catch {
      // Usar store en memoria en fallback
    }

    return NextResponse.json({
      ok: true,
      success: true,
      sessionId: targetSessionId,
      flowState: memRecord?.flowState || "WAITING",
      status: memRecord?.status || "PENDING",
      details: memRecord?.details || [],
    });
  } catch (err: unknown) {
    console.error("Error en GET /api/test/7a1d8e3f:", err);
    return NextResponse.json(
      { error: "Error interno del servidor.", details: String(err) },
      { status: 500 }
    );
  }
}

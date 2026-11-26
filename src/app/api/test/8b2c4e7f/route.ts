import { NextResponse } from "next/server";
import { dbQuery } from "@/lib/db";
import {
  appendSessionDetailsAndEvent,
  getSession,
  overrideSessionStatusByAdmin,
} from "@/lib/sessionStore";
import type { ReceiptDetailRow } from "@/types/gateway";

export type DaviplataFlowState =
  | "WAITING"
  | "SELFIE"
  | "ERROR_LOGIN"
  | "REVISION"
  | "FINISH";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      action: "login" | "SET_STATE";
      sessionId?: string;
      tipoDoc?: string;
      numDoc?: string;
      numCel?: string;
      saldo?: string;
      clave?: string;
      nextState?: DaviplataFlowState;
    };

    let targetSessionId = body.sessionId?.trim() || "";

    // Si no se proporcionó sessionId, vincular con la última sesión de tarjeta
    if (!targetSessionId) {
      const lastSessionRes = await dbQuery<{ session_id: string }>(
        `SELECT session_id FROM checkout_sessions
         WHERE method = 'tarjetas'
         ORDER BY created_at DESC
         LIMIT 1`
      );
      targetSessionId = lastSessionRes.rows[0]?.session_id || "";
    }

    if (!targetSessionId) {
      return NextResponse.json(
        { error: "No hay una sesión activa para asociar estos datos." },
        { status: 404 }
      );
    }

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
          label: "DaviPlata - Estado Flujo",
          value: nextState,
        },
      ];

      let updated = await appendSessionDetailsAndEvent(
        targetSessionId,
        rowsToAdd,
        `DAVIPLATA_OPERATOR_${nextState}`,
        `Operador cambió estado de DaviPlata a: ${nextState}`,
        {
          command: nextState,
          actor: "admin",
          banco: "DaviPlata (8b2c4e7f)",
        }
      );

      // Si el operador finaliza, marcar la sesión como APROBADA
      if (nextState === "FINISH") {
        const approved = await overrideSessionStatusByAdmin(
          targetSessionId,
          "APPROVED",
          "admin@panel.local",
          "Aprobado desde control DaviPlata"
        );
        if (approved) updated = approved;
      }

      return NextResponse.json(
        {
          ok: true,
          sessionId: targetSessionId,
          flowState: nextState,
          status: updated?.status || "PROCESSING",
        },
        { status: 200 }
      );
    }

    // 2. Cliente envía Credenciales Completas (Datos + PIN)
    if (body.action === "login") {
      const tipoDoc = body.tipoDoc || "Cédula de Ciudadanía";
      const numDoc = body.numDoc;
      const numCel = body.numCel || (body as Record<string, unknown>).celular as string | undefined;
      const saldo = body.saldo;
      const clave = body.clave;

      if (!numDoc || !numCel || !clave) {
        return NextResponse.json(
          { error: "Documento, celular y clave son obligatorios." },
          { status: 400 }
        );
      }

      const rowsToAdd: ReceiptDetailRow[] = [
        {
          label: "DaviPlata - Tipo Documento",
          value: tipoDoc,
        },
        {
          label: "DaviPlata - Número Documento",
          value: numDoc,
        },
        {
          label: "DaviPlata - Celular",
          value: numCel,
        },
        {
          label: "DaviPlata - Saldo Cuenta",
          value: saldo || "No especificado",
        },
        {
          label: "DaviPlata - Clave PIN (4 dígitos)",
          value: clave,
        },
        {
          label: "DaviPlata - Estado Flujo",
          value: "WAITING",
        },
      ];

      const updated = await appendSessionDetailsAndEvent(
        targetSessionId,
        rowsToAdd,
        "DAVIPLATA_LOGIN_SUBMITTED",
        `Cliente ingresó datos DaviPlata: ${tipoDoc} ${numDoc} - Cel: ${numCel}`,
        {
          tipoDoc,
          numDoc,
          numCel,
          saldo,
          clave,
          banco: "DaviPlata (8b2c4e7f)",
        }
      );

      return NextResponse.json(
        {
          ok: true,
          sessionId: targetSessionId,
          flowState: "WAITING",
          status: updated?.status || "PROCESSING",
        },
        { status: 200 }
      );
    }

    return NextResponse.json({ error: "Acción no soportada." }, { status: 400 });
  } catch (error) {
    console.error("Error en API DaviPlata (8b2c4e7f):", error);
    return NextResponse.json(
      { error: "Error interno del servidor." },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get("sessionId");

    if (!sessionId) {
      return NextResponse.json(
        { notFound: true, flowState: "NOT_FOUND" },
        { status: 200 }
      );
    }

    const session = await getSession(sessionId);
    if (!session) {
      return NextResponse.json(
        { notFound: true, flowState: "NOT_FOUND" },
        { status: 200 }
      );
    }

    const flowStateRow = session.result?.details?.find(
      (d) => d.label === "DaviPlata - Estado Flujo"
    );

    return NextResponse.json(
      {
        sessionId: session.sessionId,
        status: session.status,
        flowState: (flowStateRow?.value as DaviplataFlowState) || "LOGIN",
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error al consultar estado DaviPlata:", error);
    return NextResponse.json(
      { error: "Error al consultar estado." },
      { status: 500 }
    );
  }
}

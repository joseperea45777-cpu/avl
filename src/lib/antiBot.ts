import { banDeviceHash, banIpAddress } from "@/lib/ipDeviceGuard";
import { getRequestMeta } from "@/lib/security";
import { logSecurityEvent } from "@/lib/securityAudit";

export interface AntiBotInput {
  honeypot?: string;
  formLoadedAt?: number;
  turnstileToken?: string;
  deviceFingerprint?: string;
}

const MIN_HUMAN_SUBMIT_MS = 1200;

async function verifyTurnstileToken(
  token: string,
  ipAddress: string
): Promise<{ ok: boolean; errorCodes?: string[] }> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret) {
    // En desarrollo local sin llaves configuradas, Turnstile queda inactivo
    return { ok: true };
  }

  if (!token || token.length < 10) {
    return { ok: false, errorCodes: ["missing-input-response"] };
  }

  const formData = new URLSearchParams();
  formData.set("secret", secret);
  formData.set("response", token);
  if (ipAddress && ipAddress !== "127.0.0.1" && ipAddress !== "::1") {
    formData.set("remoteip", ipAddress);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const res = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: formData.toString(),
        signal: controller.signal,
      }
    );
    if (!res.ok) return { ok: false, errorCodes: [`http-${res.status}`] };

    const data = (await res.json()) as {
      success?: boolean;
      "error-codes"?: string[];
    };
    return {
      ok: Boolean(data.success),
      errorCodes: data["error-codes"],
    };
  } catch {
    return { ok: false, errorCodes: ["turnstile-network-error"] };
  } finally {
    clearTimeout(timeout);
  }
}

export async function verifyAntiBotSignals(
  request: Request,
  signals: AntiBotInput,
  context: string
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const meta = getRequestMeta(request);

  // 1. Trampa Honeypot: cualquier contenido en este campo invisible delata a un bot
  if (typeof signals.honeypot === "string" && signals.honeypot.trim() !== "") {
    await logSecurityEvent({
      eventType: "BOT_HONEYPOT_TRIGGERED",
      severity: "HIGH",
      actor: context,
      ...meta,
      details: { context },
    });

    await banIpAddress({
      ipAddress: meta.ipAddress,
      reason: `Bot detectado por honeypot (${context})`,
      source: "auto_bot",
      hours: 24,
    });

    if (signals.deviceFingerprint) {
      await banDeviceHash({
        deviceHash: signals.deviceFingerprint,
        kind: "fingerprint",
        reason: `Dispositivo bot detectado por honeypot (${context})`,
        lastIp: meta.ipAddress,
        userAgent: meta.userAgent,
        hours: 24,
      });
    }

    return {
      ok: false,
      status: 403,
      error: "Solicitud rechazada por verificación anti-bots.",
    };
  }

  // 2. Velocidad sobrehumana (< 1.2s desde el montaje del formulario)
  if (
    typeof signals.formLoadedAt === "number" &&
    Number.isFinite(signals.formLoadedAt) &&
    signals.formLoadedAt > 0
  ) {
    const elapsedMs = Date.now() - signals.formLoadedAt;
    if (elapsedMs >= 0 && elapsedMs < MIN_HUMAN_SUBMIT_MS) {
      await logSecurityEvent({
        eventType: "BOT_TIMING_BLOCKED",
        severity: "WARN",
        actor: context,
        ...meta,
        details: { context, elapsedMs },
      });
      return {
        ok: false,
        status: 429,
        error: "Envío demasiado rápido. Espera un segundo e intenta de nuevo.",
      };
    }
  }

  // 3. Verificación Cloudflare Turnstile (activa automáticamente al configurar TURNSTILE_SECRET_KEY)
  if (process.env.TURNSTILE_SECRET_KEY?.trim()) {
    const tsCheck = await verifyTurnstileToken(
      signals.turnstileToken || "",
      meta.ipAddress
    );
    if (!tsCheck.ok) {
      await logSecurityEvent({
        eventType: "BOT_TURNSTILE_FAILED",
        severity: "HIGH",
        actor: context,
        ...meta,
        details: { context, errorCodes: tsCheck.errorCodes ?? [] },
      });
      return {
        ok: false,
        status: 403,
        error: "No pudimos verificar que eres humano (Turnstile). Recarga e intenta nuevamente.",
      };
    }
  }

  return { ok: true };
}

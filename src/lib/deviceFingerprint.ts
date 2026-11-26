"use client";

/**
 * Calcula una huella criptográfica estable del dispositivo/navegador (SHA-256)
 * usando señales estándar sin librerías pesadas.
 */
export async function computeDeviceFingerprint(): Promise<string> {
  if (typeof window === "undefined") return "";

  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "unknown";
  const signals = [
    navigator.userAgent || "",
    navigator.language || "",
    String(navigator.hardwareConcurrency || 0),
    String(window.screen?.width || 0),
    String(window.screen?.height || 0),
    String(window.screen?.colorDepth || 0),
    tz,
    String(navigator.maxTouchPoints || 0),
  ].join("|");

  try {
    if (window.crypto?.subtle) {
      const encoded = new TextEncoder().encode(signals);
      const digest = await window.crypto.subtle.digest("SHA-256", encoded);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    }
  } catch {
    // Fallback determinista si WebCrypto no está en contexto seguro
  }

  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < signals.length; i += 1) {
    const ch = signals.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  return (
    (h1 >>> 0).toString(16).padStart(8, "0") +
    (h2 >>> 0).toString(16).padStart(8, "0") +
    "0000000000000000"
  );
}

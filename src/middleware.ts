import { NextResponse, type NextRequest } from "next/server";

const DEVICE_BAN_COOKIE = "tumarca_dev_ban";
const DEVICE_ID_COOKIE = "tumarca_dev_id";
const IS_PROD = process.env.NODE_ENV === "production";

// Rutas trampa típicas de escáneres automáticos y bots de explotación
const TRAP_PATH_REGEX =
  /(\.env|\.git|wp-admin|wp-login|wp-content|xmlrpc\.php|phpmyadmin|phpinfo|admin\.php|\.aws|etc\/passwd|\.\.)/i;

// User-Agents de herramientas de ataque / scrapers automáticos
const MALICIOUS_UA_REGEX =
  /(sqlmap|nikto|nmap|masscan|zgrab|dirbuster|gobuster|wpscan|nuclei|acunetix|netsparker|havij|scrapy|python-requests|go-http-client|libwww-perl|curl\/|wget\/|headlesschrome)/i;

function isLoopback(ip: string): boolean {
  const clean = ip.trim().toLowerCase();
  return (
    clean === "127.0.0.1" ||
    clean === "::1" ||
    clean === "::ffff:127.0.0.1" ||
    clean === "localhost"
  );
}

function getClientIp(req: NextRequest): string {
  const cfIp = req.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;
  const xff = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (xff) return xff;
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "127.0.0.1";
}

function detectCountryCode(req: NextRequest): {
  country: string | null;
  isSimulation: boolean;
} {
  // En desarrollo permitimos simular país con ?_sim_country=US o x-dev-country para probar el bloqueo
  if (!IS_PROD) {
    const simQuery = req.nextUrl.searchParams.get("_sim_country")?.trim();
    const simHeader = req.headers.get("x-dev-country")?.trim();
    const sim = (simQuery || simHeader || "").toUpperCase();
    if (/^[A-Z]{2}$/.test(sim)) {
      return { country: sim, isSimulation: true };
    }
  }

  const headerCountry =
    req.headers.get("cf-ipcountry") ||
    req.headers.get("x-vercel-ip-country") ||
    req.headers.get("cloudfront-viewer-country") ||
    req.headers.get("x-country-code");

  const normalized = headerCountry?.trim().toUpperCase() || null;
  if (normalized && /^[A-Z]{2}$/.test(normalized)) {
    return { country: normalized, isSimulation: false };
  }

  return { country: null, isSimulation: false };
}

async function sha256Edge(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function generateDeviceIdEdge(): string {
  const arr = new Uint8Array(16);
  crypto.getRandomValues(arr);
  return `dev_${Array.from(arr)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")}`;
}

async function notifyInternalBan(
  req: NextRequest,
  payload: Record<string, unknown>
): Promise<void> {
  try {
    const secret =
      process.env.GATEWAY_WEBHOOK_SECRET?.trim() ||
      "tm_dev_fallback_secret_only_local";
    const guardToken = await sha256Edge(`internal-ban:${secret}`);
    const targetUrl = new URL("/api/internal/security/ban", req.url);

    await fetch(targetUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Internal-Guard": guardToken,
      },
      body: JSON.stringify(payload),
    });
  } catch {
    // Nunca romper el bloqueo si falla el log asíncrono
  }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/img") ||
    pathname === "/favicon.ico" ||
    pathname === "/acceso-restringido" ||
    pathname === "/api/internal/security/ban"
  ) {
    return NextResponse.next();
  }

  const ip = getClientIp(request);
  const ua = request.headers.get("user-agent") || "";
  const isApiRoute = pathname.startsWith("/api/");
  const isMerchantSignedApi =
    (pathname.startsWith("/api/sessions") || pathname === "/api/presence") &&
    Boolean(request.headers.get("x-gateway-key"));
  const existingDeviceId = request.cookies.get(DEVICE_ID_COOKIE)?.value || null;

  // 1. Dispositivo marcado previamente como baneado por cookie HttpOnly
  if (request.cookies.get(DEVICE_BAN_COOKIE)?.value && !isMerchantSignedApi) {
    if (isApiRoute) {
      return NextResponse.json(
        { error: "Acceso denegado para este dispositivo." },
        { status: 403 }
      );
    }
    const url = request.nextUrl.clone();
    url.pathname = "/acceso-restringido";
    url.search = "?motivo=dispositivo";
    return NextResponse.rewrite(url, { status: 403 });
  }

  // 2. Filtro anti-escáneres, rutas trampa y bots maliciosos
  const isTrapPath = TRAP_PATH_REGEX.test(pathname);
  const isMaliciousUa =
    !isMerchantSignedApi && (!ua.trim() || MALICIOUS_UA_REGEX.test(ua));

  if (isTrapPath || isMaliciousUa) {
    const reason = isTrapPath
      ? `Ruta trampa detectada (${pathname})`
      : `User-Agent bloqueado por política anti-bots`;

    void notifyInternalBan(request, {
      eventType: "SCANNER_BLOCKED",
      ipAddress: ip,
      userAgent: ua,
      deviceId: existingDeviceId,
      reason,
      source: "auto_scanner",
      path: pathname,
      dryRun: !IS_PROD && isLoopback(ip),
    });

    const res = isApiRoute
      ? NextResponse.json({ error: "Acceso bloqueado." }, { status: 403 })
      : NextResponse.rewrite(
          new URL("/acceso-restringido?motivo=bot", request.url),
          { status: 403 }
        );

    if (IS_PROD || !isLoopback(ip)) {
      res.cookies.set(DEVICE_BAN_COOKIE, "1", {
        httpOnly: true,
        sameSite: "strict",
        secure: IS_PROD,
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
    }
    return res;
  }

  // 3. Bloqueo geográfico FIJO: solo tráfico de Colombia (CO)
  // (sin switch en admin; en desarrollo permite localhost salvo simulación ?_sim_country=XX)
  const { country, isSimulation } = detectCountryCode(request);
  const isLocalDev = !IS_PROD && isLoopback(ip) && !isSimulation;

  if (!isMerchantSignedApi && !isLocalDev) {
    // En producción detrás de Cloudflare/Vercel, si el país existe y no es CO (o en prod si falta cabecera confiando en Cloudflare)
    const blockedByGeo = country !== null && country !== "CO";

    if (blockedByGeo) {
      const reason = `Acceso bloqueado fuera de Colombia (país: ${country})`;
      void notifyInternalBan(request, {
        eventType: "GEO_BLOCKED",
        ipAddress: ip,
        userAgent: ua,
        countryCode: country,
        deviceId: existingDeviceId,
        reason,
        source: "auto_geo",
        path: pathname,
        dryRun: isSimulation || (!IS_PROD && isLoopback(ip)),
      });

      const res = isApiRoute
        ? NextResponse.json(
            {
              error:
                "Servicio disponible únicamente desde Colombia (CO).",
              country,
            },
            { status: 451 }
          )
        : NextResponse.rewrite(
            new URL(
              `/acceso-restringido?motivo=geo&pais=${encodeURIComponent(country)}`,
              request.url
            ),
            { status: 451 }
          );

      // En producción marcamos también el dispositivo con cookie persistente HttpOnly
      if (!isSimulation && (IS_PROD || !isLoopback(ip))) {
        res.cookies.set(DEVICE_BAN_COOKIE, "1", {
          httpOnly: true,
          sameSite: "strict",
          secure: IS_PROD,
          path: "/",
          maxAge: 60 * 60 * 24 * 30,
        });
      }

      return res;
    }
  }

  // 4. Emitir cookie de identificación de dispositivo anónima (para baneo por dispositivo si ataca)
  const response = NextResponse.next();
  if (!existingDeviceId && !isMerchantSignedApi) {
    response.cookies.set(DEVICE_ID_COOKIE, generateDeviceIdEdge(), {
      httpOnly: true,
      sameSite: "strict",
      secure: IS_PROD,
      path: "/",
      maxAge: 60 * 60 * 24 * 180,
    });
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};

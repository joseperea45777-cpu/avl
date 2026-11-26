import { NextResponse } from "next/server";
import { getAuthenticatedAdmin, listAdminSessions } from "@/lib/adminAuth";
import { getBinCatalogStats } from "@/lib/binLookup";
import { listBlockedDevices, listBlockedIps } from "@/lib/ipDeviceGuard";
import { getLivePresenceSummary } from "@/lib/presence";
import { listSecurityAuditLogs } from "@/lib/securityAudit";
import {
  getAdminDashboardMetrics,
  getGatewayRuntimeSettings,
  listPaymentMethodsConfig,
  listRecentWebhooks,
  listSessionsForAdmin,
} from "@/lib/sessionStore";

export async function GET(request: Request) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  const url = new URL(request.url);
  const q = url.searchParams.get("q") || undefined;
  const status = url.searchParams.get("status") || "ALL";
  const method = url.searchParams.get("method") || "ALL";

  const [
    metrics,
    sessions,
    methods,
    webhooks,
    settings,
    activeSessions,
    securityLogs,
    blockedIps,
    blockedDevices,
    binStats,
    presenceSummary,
  ] = await Promise.all([
    getAdminDashboardMetrics(),
    listSessionsForAdmin({ q, status, method, limit: 80 }),
    listPaymentMethodsConfig(),
    listRecentWebhooks(40),
    getGatewayRuntimeSettings(),
    listAdminSessions(admin.id, admin.currentSessionId),
    listSecurityAuditLogs(60),
    listBlockedIps(50),
    listBlockedDevices(50),
    getBinCatalogStats(),
    getLivePresenceSummary(),
  ]);

  return NextResponse.json(
    {
      admin: {
        id: admin.id,
        email: admin.email,
        fullName: admin.fullName,
        role: admin.role,
        isActive: admin.isActive,
        lastLoginAt: admin.lastLoginAt,
      },
      csrfToken: admin.csrfToken,
      metrics,
      sessions,
      methods,
      webhooks,
      settings,
      activeSessions,
      securityLogs,
      blockedIps,
      blockedDevices,
      binStats,
      presenceSummary,
    },
    { status: 200 }
  );
}

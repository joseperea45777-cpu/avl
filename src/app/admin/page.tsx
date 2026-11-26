import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AdminDashboard from "@/components/admin/AdminDashboard";
import { getAuthenticatedAdmin, listAdminSessions } from "@/lib/adminAuth";
import { getBinCatalogStats, listCardBinsForAdmin } from "@/lib/binLookup";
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

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Panel Administrador — TuMarca Pasarela",
  description:
    "Administración de transacciones, medios de pago, seguridad y webhooks en Neon PostgreSQL.",
};

export default async function AdminPage() {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    redirect("/admin/login");
  }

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
    binList,
    presenceSummary,
  ] = await Promise.all([
    getAdminDashboardMetrics(),
    listSessionsForAdmin({ limit: 80 }),
    listPaymentMethodsConfig(),
    listRecentWebhooks(40),
    getGatewayRuntimeSettings(),
    listAdminSessions(admin.id, admin.currentSessionId),
    listSecurityAuditLogs(60),
    listBlockedIps(50),
    listBlockedDevices(50),
    getBinCatalogStats(),
    listCardBinsForAdmin({ limit: 30, offset: 0 }),
    getLivePresenceSummary(),
  ]);

  return (
    <AdminDashboard
      initialAdmin={{
        id: admin.id,
        email: admin.email,
        fullName: admin.fullName,
        role: admin.role,
        isActive: admin.isActive,
        lastLoginAt: admin.lastLoginAt,
      }}
      initialCsrfToken={admin.csrfToken}
      initialMetrics={metrics}
      initialSessions={sessions}
      initialMethods={methods}
      initialWebhooks={webhooks}
      initialSettings={settings}
      initialActiveSessions={activeSessions}
      initialSecurityLogs={securityLogs}
      initialBlockedIps={blockedIps}
      initialBlockedDevices={blockedDevices}
      initialBinStats={binStats}
      initialBins={binList.items}
      initialBinsTotal={binList.totalFiltered}
      initialPresenceSummary={presenceSummary}
      turnstileConfigured={Boolean(process.env.TURNSTILE_SECRET_KEY?.trim())}
    />
  );
}

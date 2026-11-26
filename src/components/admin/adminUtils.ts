import type { AdminUser } from "@/lib/adminAuth";
import type {
  AdminDashboardMetrics,
  AdminSessionInfo,
  BinCatalogStats,
  BlockedDeviceRecord,
  BlockedIpRecord,
  CardBinRecord,
  CheckoutSession,
  GatewayMethod,
  LivePresenceSummary,
  PaymentMethodConfig,
  SecurityAuditLogRecord,
  SessionStatus,
  TransactionEventRecord,
  WebhookDeliveryRecord,
} from "@/types/gateway";

export type AdminSection =
  | "overview"
  | "transactions"
  | "methods"
  | "bins"
  | "webhooks"
  | "security";

export type SecuritySubTab = "shield" | "sessions" | "audit";

export interface SessionDetailResponse {
  session: CheckoutSession;
  events: TransactionEventRecord[];
  webhooks: WebhookDeliveryRecord[];
}

export interface AdminDashboardProps {
  initialAdmin: AdminUser;
  initialCsrfToken: string;
  initialMetrics: AdminDashboardMetrics;
  initialSessions: CheckoutSession[];
  initialMethods: PaymentMethodConfig[];
  initialWebhooks: WebhookDeliveryRecord[];
  initialSettings: { sessionTtlMinutes: number; maintenanceMode: boolean };
  initialActiveSessions: AdminSessionInfo[];
  initialSecurityLogs: SecurityAuditLogRecord[];
  initialBlockedIps: BlockedIpRecord[];
  initialBlockedDevices: BlockedDeviceRecord[];
  initialBinStats: BinCatalogStats;
  initialBins: CardBinRecord[];
  initialBinsTotal: number;
  initialPresenceSummary: LivePresenceSummary;
  turnstileConfigured: boolean;
}

export const STATUS_LABELS: Record<SessionStatus, string> = {
  CREATED: "Creada",
  PROCESSING: "Procesando",
  PENDING_CONFIRMATION: "Por confirmar",
  APPROVED: "Aprobada",
  DECLINED: "Rechazada",
  EXPIRED: "Expirada",
  CANCELLED: "Cancelada",
  REFUNDED: "Reembolsada",
};

export const METHOD_META: Record<
  GatewayMethod,
  { name: string; shortName: string; logo: string; logoClass: string }
> = {
  breb: {
    name: "Bre-B",
    shortName: "Bre-B",
    logo: "/img/medios/bre-b.svg",
    logoClass: "gw-method-logo gw-method-logo--breb",
  },
  tarjetas: {
    name: "Mastercard / VISA",
    shortName: "Tarjetas",
    logo: "/img/medios/visa-logo.png",
    logoClass: "gw-method-logo gw-method-logo--cards",
  },
  pse: {
    name: "PSE",
    shortName: "PSE",
    logo: "/img/medios/pse-logo.png",
    logoClass: "gw-method-logo gw-method-logo--pse",
  },
};

export const SECTION_META: Record<
  AdminSection,
  { title: string; subtitle: string }
> = {
  overview: {
    title: "Resumen general",
    subtitle: "Indicadores en tiempo real, volumen por medio y actividad reciente",
  },
  transactions: {
    title: "Transacciones",
    subtitle: "Historial completo, confirmaciones Bre-B y detalle técnico de pagos",
  },
  methods: {
    title: "Medios de pago",
    subtitle: "Límites, comisiones, QR y llave receptora Bre-B en Neon",
  },
  bins: {
    title: "Base de BINs",
    subtitle: "Catálogo propio de Colombia + BINs auto-aprendidos y reglas manuales",
  },
  webhooks: {
    title: "Webhooks y Ajustes",
    subtitle: "Configuración global de la pasarela y entregas firmadas hacia Aval",
  },
  security: {
    title: "Seguridad",
    subtitle: "Escudo Colombia (CO), IPs/dispositivos bloqueados, sesiones y auditoría",
  },
};

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("es-CO", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(iso));
}

export function summarizeDetails(details: Record<string, unknown>): string {
  const entries = Object.entries(details);
  if (entries.length === 0) return "—";
  return entries
    .slice(0, 3)
    .map(([k, v]) => `${k}: ${String(v)}`)
    .join(" · ");
}

export function formatRelativeSeen(iso: string | null | undefined): string {
  if (!iso) return "sin actividad";
  const diffSec = Math.max(
    0,
    Math.floor((Date.now() - new Date(iso).getTime()) / 1000)
  );
  if (diffSec < 45) return "hace segundos";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `hace ${mins} min`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `hace ${hrs} h`;
  const days = Math.floor(hrs / 24);
  return `hace ${days} d`;
}

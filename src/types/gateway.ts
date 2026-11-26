export type GatewayMethod = "breb" | "tarjetas" | "pse";

export type SessionStatus =
  | "CREATED"
  | "PROCESSING"
  | "PENDING_CONFIRMATION"
  | "APPROVED"
  | "DECLINED"
  | "EXPIRED"
  | "CANCELLED"
  | "REFUNDED";

export type CardBrand = "visa" | "mastercard" | "amex" | "diners" | "unknown";

export type CardFundingType = "DEBIT" | "CREDIT" | "PREPAID" | "UNKNOWN";

export interface BinLookupResult {
  bin: string;
  found: boolean;
  brand: string;
  cardType: CardFundingType;
  category: string | null;
  issuer: string | null;
  countryCode: string | null;
  source: "local_db" | "external_learned" | "not_found";
}

export interface CardBinRecord {
  bin: string;
  brand: string;
  cardType: "DEBIT" | "CREDIT" | "PREPAID" | null;
  category: string | null;
  issuer: string | null;
  countryCode: string | null;
  source: "local_seed" | "external_learned" | "admin_manual";
  hitCount: number;
  updatedAt: string;
}

export interface BinCatalogStats {
  total: number;
  debit: number;
  credit: number;
  prepaid: number;
  localSeed: number;
  externalLearned: number;
  adminManual: number;
}

export type BreBKeyType = "celular" | "correo" | "documento" | "llave";

export type PsePersonType = "natural" | "juridica";

export interface ReceiptDetailRow {
  label: string;
  value: string;
}

export interface TransactionResult {
  transactionId: string;
  cus: string;
  authCode: string;
  methodLabel: string;
  methodSummary: string;
  payerEmail?: string;
  processedAt: string;
  declineReason?: string;
  details: ReceiptDetailRow[];
}

export interface SessionPresenceInfo {
  isOnline: boolean;
  lastSeenAt: string | null;
  surface?: "portal" | "checkout";
  currentPath?: string | null;
}

export interface LivePresenceSummary {
  onlineTotal: number;
  onlinePortal: number;
  onlineCheckout: number;
  offlineRecent: number;
  totalVisitors24h: number;
}

export interface CheckoutSession {
  sessionId: string;
  status: SessionStatus;
  source: "merchant" | "sandbox";
  merchantOrderId: string;
  convenioId: string;
  convenioName: string;
  reference: string;
  amount: number;
  currency: "COP";
  method: GatewayMethod;
  detailNote?: string;
  payerEmail?: string;
  extraFields?: Array<{ label: string; value: string }>;
  returnUrl: string;
  cancelUrl: string;
  webhookUrl?: string;
  createdAt: string;
  expiresAt: string;
  result?: TransactionResult;
  presence?: SessionPresenceInfo;
}

export interface PaymentSubmissionPayload {
  method: GatewayMethod;
  methodLabel: string;
  methodSummary: string;
  payerEmail?: string;
  details: ReceiptDetailRow[];
}

export interface PaymentMethodConfig {
  methodCode: GatewayMethod;
  displayName: string;
  subtitle: string;
  isEnabled: boolean;
  minAmount: number;
  maxAmount: number;
  feePercent: number;
  feeFixed: number;
  brebMerchantKey: string | null;
  brebRecipientName: string | null;
  brebQrImage: string | null;
  settings: Record<string, unknown>;
  updatedAt: string;
}

export interface BreBPublicConfig {
  merchantKey: string;
  recipientName: string | null;
  qrImage: string | null;
}

export interface TransactionEventRecord {
  id: number;
  sessionId: string;
  eventType: string;
  actor: string;
  message: string | null;
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface WebhookDeliveryRecord {
  id: number;
  sessionId: string;
  targetUrl: string;
  eventName: string;
  httpStatus: number | null;
  success: boolean;
  responseBody: string | null;
  errorMessage: string | null;
  attemptNumber: number;
  createdAt: string;
}

export interface SecurityAuditLogRecord {
  id: number;
  eventType: string;
  severity: "INFO" | "WARN" | "HIGH" | "CRITICAL";
  actor: string;
  ipAddress: string | null;
  userAgent: string | null;
  details: Record<string, unknown>;
  createdAt: string;
}

export interface AdminSessionInfo {
  sessionId: string;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

export interface BlockedIpRecord {
  ipAddress: string;
  reason: string;
  source: "auto_geo" | "auto_bot" | "auto_scanner" | "admin_manual";
  countryCode: string | null;
  hitCount: number;
  expiresAt: string | null;
  createdBy: string;
  createdAt: string;
}

export interface BlockedDeviceRecord {
  deviceHash: string;
  kind: "cookie_device" | "fingerprint";
  reason: string;
  lastIp: string | null;
  userAgent: string | null;
  hitCount: number;
  expiresAt: string | null;
  createdBy: string;
  createdAt: string;
}

export interface AdminDashboardMetrics {
  totalSessions: number;
  approvedCount: number;
  pendingCount: number;
  awaitingConfirmationCount: number;
  failedOrCancelledCount: number;
  approvalRate: number;
  approvedVolumeTotal: number;
  approvedVolumeToday: number;
  webhooksSuccessCount: number;
  webhooksFailedCount: number;
  byMethod: Array<{
    method: GatewayMethod;
    count: number;
    approvedVolume: number;
  }>;
}

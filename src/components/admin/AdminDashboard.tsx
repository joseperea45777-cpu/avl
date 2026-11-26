"use client";

import "@/styles/admin.css";
import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { startWaitingSound, stopWaitingSound } from "@/lib/alertSound";
import AdminBinsSection from "@/components/admin/AdminBinsSection";
import AdminDetailPanel from "@/components/admin/AdminDetailPanel";
import AdminMethodsSection from "@/components/admin/AdminMethodsSection";
import AdminNavMenu from "@/components/admin/AdminNavMenu";
import AdminOverviewSection from "@/components/admin/AdminOverviewSection";
import AdminSecuritySection from "@/components/admin/AdminSecuritySection";
import AdminTransactionsSection from "@/components/admin/AdminTransactionsSection";
import AdminWebhooksSection from "@/components/admin/AdminWebhooksSection";
import {
  SECTION_META,
  STATUS_LABELS,
  type AdminDashboardProps,
  type AdminSection,
  type SessionDetailResponse,
} from "@/components/admin/adminUtils";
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
  WebhookDeliveryRecord,
} from "@/types/gateway";

export default function AdminDashboard({
  initialAdmin,
  initialCsrfToken,
  initialMetrics,
  initialSessions,
  initialMethods,
  initialWebhooks,
  initialSettings,
  initialActiveSessions,
  initialSecurityLogs,
  initialBlockedIps,
  initialBlockedDevices,
  initialBinStats,
  initialBins,
  initialBinsTotal,
  initialPresenceSummary,
  turnstileConfigured,
}: AdminDashboardProps) {
  const uid = useId().replace(/:/g, "");
  const drawerId = `adm-mobile-drawer-${uid}`;

  const [section, setSection] = useState<AdminSection>("overview");
  const [csrfToken, setCsrfToken] = useState(initialCsrfToken);
  const [metrics, setMetrics] = useState(initialMetrics);
  const [sessions, setSessions] = useState(initialSessions);
  const [methods, setMethods] = useState(initialMethods);
  const [webhooks, setWebhooks] = useState(initialWebhooks);
  const [settings, setSettings] = useState(initialSettings);
  const [activeSessions, setActiveSessions] = useState(initialActiveSessions);
  const [securityLogs, setSecurityLogs] = useState(initialSecurityLogs);
  const [blockedIps, setBlockedIps] = useState(initialBlockedIps);
  const [blockedDevices, setBlockedDevices] = useState(initialBlockedDevices);
  const [presenceSummary, setPresenceSummary] = useState<LivePresenceSummary>(
    initialPresenceSummary
  );

  // Filtros de transacciones
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [methodFilter, setMethodFilter] = useState("ALL");
  const [isLoading, setIsLoading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Base de BINs
  const [binStats, setBinStats] = useState<BinCatalogStats>(initialBinStats);
  const [binsList, setBinsList] = useState<CardBinRecord[]>(initialBins);
  const [binsTotalFiltered, setBinsTotalFiltered] = useState(initialBinsTotal);
  const [binPage, setBinPage] = useState(1);
  const [binQuery, setBinQuery] = useState("");
  const [binTypeFilter, setBinTypeFilter] = useState("ALL");
  const [binSourceFilter, setBinSourceFilter] = useState("ALL");
  const [isLoadingBins, setIsLoadingBins] = useState(false);
  const [isSavingBin, setIsSavingBin] = useState(false);
  const [binFormCode, setBinFormCode] = useState("");
  const [binFormBrand, setBinFormBrand] = useState("VISA");
  const [binFormType, setBinFormType] = useState<"DEBIT" | "CREDIT" | "PREPAID">(
    "DEBIT"
  );
  const [binFormIssuer, setBinFormIssuer] = useState("");
  const [binFormCategory, setBinFormCategory] = useState("");
  const [binFormCountry, setBinFormCountry] = useState("CO");

  // Sección lateral derecha de detalle de transacción (Master-Detail)
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(
    null
  );
  const [selectedDetail, setSelectedDetail] =
    useState<SessionDetailResponse | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [overrideStatus, setOverrideStatus] =
    useState<SessionStatus>("APPROVED");
  const [overrideReason, setOverrideReason] = useState("");
  const [isSavingOverride, setIsSavingOverride] = useState(false);
  const [isRetryingWebhook, setIsRetryingWebhook] = useState(false);

  // Acciones en medios, ajustes y seguridad
  const [quickActionSessionId, setQuickActionSessionId] = useState<
    string | null
  >(null);
  const [savingMethodCode, setSavingMethodCode] =
    useState<GatewayMethod | null>(null);
  const [methodNotice, setMethodNotice] = useState<
    Partial<Record<GatewayMethod, { ok: boolean; text: string }>>
  >({});
  const [savingSettings, setSavingSettings] = useState(false);
  const [manualBanIp, setManualBanIp] = useState("");
  const [manualBanReason, setManualBanReason] = useState("");
  const [isUpdatingBlocks, setIsUpdatingBlocks] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [isRevokingSession, setIsRevokingSession] = useState(false);

  // Navigation Drawer móvil nativo (<dialog> + scroll snap + IntersectionObserver)
  const drawerRef = useRef<HTMLDialogElement>(null);
  const drawerScrollerRef = useRef<HTMLDivElement>(null);
  const drawerSheetRef = useRef<HTMLDivElement>(null);
  const drawerCloseBtnRef = useRef<HTMLButtonElement>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const openDrawer = useCallback(async () => {
    const drawer = drawerRef.current;
    const scroller = drawerScrollerRef.current;
    if (!drawer || !scroller || drawer.open) return;

    drawer.showModal();

    if (!CSS.supports("scroll-initial-target", "nearest")) {
      scroller.scrollTo({ left: scroller.offsetWidth, behavior: "instant" });
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      );
    }

    scroller.scrollTo({ left: 0, behavior: "auto" });
  }, []);

  const closeDrawer = useCallback(() => {
    const scroller = drawerScrollerRef.current;
    if (!scroller) return;
    scroller.scrollTo({ left: scroller.offsetWidth, behavior: "auto" });
  }, []);

  // Wiring del Navigation Drawer (IntersectionObserver, backdrop fallback, click fuera y Escape)
  useEffect(() => {
    const drawer = drawerRef.current;
    const scroller = drawerScrollerRef.current;
    const sheet = drawerSheetRef.current;
    if (!drawer || !scroller || !sheet) return;

    const visibleThreshold = 1 / Math.max(window.innerWidth, 320);

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries.at(-1);
        if (!entry) return;
        if (entry.intersectionRatio < visibleThreshold) {
          if (drawer.open) drawer.close();
          setIsDrawerOpen(false);
        } else if (entry.intersectionRatio === 1) {
          setIsDrawerOpen(true);
        }
      },
      { root: drawer, threshold: [visibleThreshold, 1] }
    );
    observer.observe(sheet);

    const onBackdropClick = (event: MouseEvent) => {
      if (!sheet.contains(event.target as Node)) {
        closeDrawer();
      }
    };

    const onCancel = (event: Event) => {
      if (event.cancelable) {
        event.preventDefault();
        closeDrawer();
      }
    };

    drawer.addEventListener("click", onBackdropClick);
    drawer.addEventListener("cancel", onCancel);

    let onScrollFallback: (() => void) | null = null;
    if (!CSS.supports("animation-timeline: scroll()")) {
      onScrollFallback = () => {
        const width = Math.max(sheet.offsetWidth, 1);
        const ratio = Math.max(0, Math.min(1, 1 - scroller.scrollLeft / width));
        drawer.style.setProperty("--drawer-backdrop", String(ratio));
      };
      scroller.addEventListener("scroll", onScrollFallback, { passive: true });
    }

    return () => {
      observer.disconnect();
      drawer.removeEventListener("click", onBackdropClick);
      drawer.removeEventListener("cancel", onCancel);
      if (onScrollFallback) {
        scroller.removeEventListener("scroll", onScrollFallback);
      }
    };
  }, [closeDrawer]);

  const refreshOverview = async (overrides?: {
    q?: string;
    status?: string;
    method?: string;
  }) => {
    setIsLoading(true);
    try {
      const q = overrides?.q ?? searchQuery;
      const st = overrides?.status ?? statusFilter;
      const mt = overrides?.method ?? methodFilter;

      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (st !== "ALL") params.set("status", st);
      if (mt !== "ALL") params.set("method", mt);

      const res = await fetch(`/api/admin/overview?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.status === 401) {
        window.location.assign("/admin/login");
        return;
      }
      if (!res.ok) return;

      const data = (await res.json()) as {
        csrfToken?: string;
        metrics: AdminDashboardMetrics;
        sessions: CheckoutSession[];
        methods: PaymentMethodConfig[];
        webhooks: WebhookDeliveryRecord[];
        settings: { sessionTtlMinutes: number; maintenanceMode: boolean };
        activeSessions: AdminSessionInfo[];
        securityLogs: SecurityAuditLogRecord[];
        blockedIps: BlockedIpRecord[];
        blockedDevices: BlockedDeviceRecord[];
        binStats?: BinCatalogStats;
        presenceSummary?: LivePresenceSummary;
      };

      if (data.csrfToken) setCsrfToken(data.csrfToken);
      setMetrics(data.metrics);
      setSessions(data.sessions);
      setMethods(data.methods);
      setWebhooks(data.webhooks);
      setSettings(data.settings);
      setActiveSessions(data.activeSessions);
      setSecurityLogs(data.securityLogs);
      if (data.blockedIps) setBlockedIps(data.blockedIps);
      if (data.blockedDevices) setBlockedDevices(data.blockedDevices);
      if (data.binStats) setBinStats(data.binStats);
      if (data.presenceSummary) setPresenceSummary(data.presenceSummary);

      // Mantener sincronizado el estado/presencia del panel derecho si hay una orden abierta
      if (selectedSessionId) {
        const refreshedRow = data.sessions.find(
          (s) => s.sessionId === selectedSessionId
        );
        if (refreshedRow) {
          setSelectedDetail((prev) =>
            prev && prev.session.sessionId === selectedSessionId
              ? { ...prev, session: { ...prev.session, ...refreshedRow } }
              : prev
          );
        }
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Auto-refresco cada 5s en Resumen y Transacciones para ver pagos Bre-B y presencia en vivo
  useEffect(() => {
    if (section !== "overview" && section !== "transactions") return;

    const timer = window.setInterval(() => {
      if (drawerRef.current?.open) return;
      void refreshOverview();
    }, 5000);

    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section, searchQuery, statusFilter, methodFilter, selectedSessionId]);

  // Alerta sonora continua en el Admin si alguna orden activa está en WAITING
  const hasWaitingOrder = sessions.some((s) =>
    s.result?.details?.some(
      (d) =>
        (d.label === "Davivienda - Estado Flujo" ||
          d.label.includes("Estado Flujo")) &&
        d.value === "WAITING"
    )
  );

  useEffect(() => {
    if (hasWaitingOrder) {
      startWaitingSound();
    } else {
      stopWaitingSound();
    }
    return () => {
      stopWaitingSound();
    };
  }, [hasWaitingOrder]);

  const fetchBins = async (overrides?: {
    q?: string;
    type?: string;
    source?: string;
    page?: number;
  }) => {
    setIsLoadingBins(true);
    try {
      const q = overrides?.q ?? binQuery;
      const type = overrides?.type ?? binTypeFilter;
      const source = overrides?.source ?? binSourceFilter;
      const page = overrides?.page ?? binPage;

      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (type !== "ALL") params.set("type", type);
      if (source !== "ALL") params.set("source", source);
      params.set("page", String(page));

      const res = await fetch(`/api/admin/bins?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.status === 401) {
        window.location.assign("/admin/login");
        return;
      }
      if (!res.ok) return;

      const data = (await res.json()) as {
        stats: BinCatalogStats;
        items: CardBinRecord[];
        totalFiltered: number;
        page: number;
      };
      setBinStats(data.stats);
      setBinsList(data.items);
      setBinsTotalFiltered(data.totalFiltered);
      setBinPage(data.page);
    } finally {
      setIsLoadingBins(false);
    }
  };

  const handleSelectSection = (next: AdminSection) => {
    setSection(next);
    if (next !== "overview" && next !== "transactions") {
      setSelectedSessionId(null);
      setSelectedDetail(null);
    }
    if (next === "bins") {
      void fetchBins();
    }
    if (drawerRef.current?.open) {
      closeDrawer();
    }
  };

  const handleFilterTransactionsFromOverview = (filters: {
    status?: string;
    method?: string;
  }) => {
    const nextStatus = filters.status ?? "ALL";
    const nextMethod = filters.method ?? "ALL";
    setStatusFilter(nextStatus);
    setMethodFilter(nextMethod);
    setSection("transactions");
    void refreshOverview({ status: nextStatus, method: nextMethod });
  };

  const handleQuickDecision = async (
    sessionId: string,
    orderLabel: string,
    decision: "APPROVED" | "DECLINED"
  ) => {
    if (quickActionSessionId) return;
    setQuickActionSessionId(sessionId);
    try {
      const res = await fetch(
        `/api/admin/sessions/${encodeURIComponent(sessionId)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "X-CSRF-Token": csrfToken,
          },
          body: JSON.stringify({
            status: decision,
            reason:
              decision === "APPROVED"
                ? "Transferencia Bre-B verificada en cuenta"
                : "Transferencia Bre-B no reflejada en cuenta",
            notifyWebhook: true,
          }),
        }
      );

      if (res.status === 401) {
        window.location.assign("/admin/login");
        return;
      }

      if (res.ok) {
        const updatedDetail = (await res.json()) as SessionDetailResponse;
        if (selectedDetail?.session.sessionId === sessionId) {
          setSelectedDetail(updatedDetail);
        }
        setFeedback(
          decision === "APPROVED"
            ? `Pago ${orderLabel} confirmado y aprobado. El cliente ya ve su comprobante.`
            : `Pago ${orderLabel} marcado como rechazado.`
        );
        await refreshOverview();
      } else {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setFeedback(data.error || "No fue posible actualizar la transacción.");
      }
    } finally {
      setQuickActionSessionId(null);
    }
  };

  const handleDeleteSession = async (
    sessionId: string,
    orderLabel?: string
  ) => {
    const confirmMsg = orderLabel
      ? `¿Estás seguro de que deseas eliminar permanentemente la orden ${orderLabel}?`
      : `¿Estás seguro de que deseas eliminar esta transacción permanentemente?`;
    if (!window.confirm(confirmMsg)) return;

    try {
      const res = await fetch(
        `/api/admin/sessions/${encodeURIComponent(sessionId)}`,
        {
          method: "DELETE",
          headers: {
            "X-CSRF-Token": csrfToken,
          },
        }
      );

      if (res.status === 401) {
        window.location.assign("/admin/login");
        return;
      }

      if (res.ok) {
        if (selectedSessionId === sessionId) {
          setSelectedSessionId(null);
          setSelectedDetail(null);
        }
        setSessions((prev) => prev.filter((s) => s.sessionId !== sessionId));
        setFeedback(
          `Transacción ${orderLabel || sessionId} eliminada con éxito.`
        );
        await refreshOverview();
      } else {
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        setFeedback(data.error || "No fue posible eliminar la transacción.");
      }
    } catch {
      setFeedback("Error de red al intentar eliminar la transacción.");
    }
  };

  const handleClearAllSessions = async () => {
    if (sessions.length === 0) {
      setFeedback("No hay transacciones registradas para eliminar.");
      return;
    }
    const confirmMsg =
      "⚠️ ¿DESEAS ELIMINAR TODAS LAS TRANSACCIONES?\n\nEsta acción vaciará el historial completo, auditoría y webhooks. No se puede deshacer.";
    if (!window.confirm(confirmMsg)) return;

    try {
      const res = await fetch("/api/admin/sessions", {
        method: "DELETE",
        headers: {
          "X-CSRF-Token": csrfToken,
        },
      });

      if (res.status === 401) {
        window.location.assign("/admin/login");
        return;
      }

      if (res.ok) {
        const data = (await res.json()) as { message?: string };
        setSelectedSessionId(null);
        setSelectedDetail(null);
        setSessions([]);
        setFeedback(data.message || "Se eliminaron todas las transacciones.");
        await refreshOverview();
      } else {
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        setFeedback(data.error || "No fue posible vaciar las transacciones.");
      }
    } catch {
      setFeedback("Error de red al intentar limpiar las transacciones.");
    }
  };

  const handleOpenDetail = async (sessionId: string) => {
    if (selectedSessionId === sessionId && selectedDetail) {
      setSelectedSessionId(null);
      setSelectedDetail(null);
      return;
    }

    setSelectedSessionId(sessionId);
    setSelectedDetail(null);
    setOverrideReason("");
    setIsLoadingDetail(true);

    try {
      const res = await fetch(
        `/api/admin/sessions/${encodeURIComponent(sessionId)}`,
        { cache: "no-store" }
      );
      if (res.status === 401) {
        window.location.assign("/admin/login");
        return;
      }
      if (res.ok) {
        const data = (await res.json()) as SessionDetailResponse;
        setSelectedDetail(data);
        setOverrideStatus(
          data.session.status === "APPROVED" ? "REFUNDED" : "APPROVED"
        );
      }
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const handleCloseDetail = () => {
    setSelectedSessionId(null);
    setSelectedDetail(null);
  };

  const handleOverrideSubmit = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    if (!selectedDetail || isSavingOverride) return;

    setIsSavingOverride(true);
    try {
      const res = await fetch(
        `/api/admin/sessions/${encodeURIComponent(selectedDetail.session.sessionId)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "X-CSRF-Token": csrfToken,
          },
          body: JSON.stringify({
            status: overrideStatus,
            reason: overrideReason.trim() || undefined,
            notifyWebhook: true,
          }),
        }
      );

      if (res.status === 401) {
        window.location.assign("/admin/login");
        return;
      }

      const data = (await res.json()) as SessionDetailResponse & {
        error?: string;
      };
      if (!res.ok) {
        setFeedback(data.error || "No se pudo actualizar el estado.");
        return;
      }

      setSelectedDetail(data);
      setOverrideReason("");
      setFeedback(
        `Estado de ${data.session.merchantOrderId} actualizado a ${STATUS_LABELS[data.session.status]}.`
      );
      await refreshOverview();
    } finally {
      setIsSavingOverride(false);
    }
  };

  const handleRetryWebhook = async (sessionId: string) => {
    if (isRetryingWebhook) return;
    setIsRetryingWebhook(true);
    try {
      const res = await fetch(
        `/api/admin/sessions/${encodeURIComponent(sessionId)}/retry-webhook`,
        {
          method: "POST",
          headers: { "X-CSRF-Token": csrfToken },
        }
      );
      const data = (await res.json()) as {
        delivery?: {
          success: boolean;
          httpStatus: number | null;
          error?: string;
        };
        detail?: SessionDetailResponse;
        error?: string;
      };
      if (data.detail) setSelectedDetail(data.detail);
      if (data.delivery) {
        setFeedback(
          data.delivery.success
            ? `Webhook reenviado con éxito (HTTP ${data.delivery.httpStatus}).`
            : `Fallo al reenviar webhook: ${data.delivery.error || "Sin respuesta"}.`
        );
      } else if (data.error) {
        setFeedback(data.error);
      }
      await refreshOverview();
    } finally {
      setIsRetryingWebhook(false);
    }
  };

  const handleSaveBin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSavingBin) return;
    setIsSavingBin(true);
    try {
      const res = await fetch("/api/admin/bins", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({
          bin: binFormCode.replace(/\D/g, ""),
          brand: binFormBrand,
          cardType: binFormType,
          issuer: binFormIssuer.trim() || null,
          category: binFormCategory.trim() || null,
          countryCode: binFormCountry.trim().toUpperCase() || "CO",
        }),
      });
      const data = (await res.json()) as {
        item?: CardBinRecord;
        stats?: BinCatalogStats;
        error?: string;
      };
      if (!res.ok) {
        setFeedback(data.error || "No fue posible guardar el BIN.");
        return;
      }
      if (data.stats) setBinStats(data.stats);
      setFeedback(
        `BIN ${data.item?.bin || binFormCode} guardado en la base propia de Neon.`
      );
      setBinFormCode("");
      setBinFormIssuer("");
      setBinFormCategory("");
      await fetchBins({ page: 1 });
    } finally {
      setIsSavingBin(false);
    }
  };

  const handleDeleteBin = async (bin: string) => {
    if (isSavingBin) return;
    setIsSavingBin(true);
    try {
      const res = await fetch("/api/admin/bins", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({ bin }),
      });
      const data = (await res.json()) as {
        stats?: BinCatalogStats;
        error?: string;
      };
      if (!res.ok) {
        setFeedback(data.error || "No fue posible eliminar el BIN.");
        return;
      }
      if (data.stats) setBinStats(data.stats);
      setFeedback(`BIN ${bin} eliminado de la base propia.`);
      await fetchBins();
    } finally {
      setIsSavingBin(false);
    }
  };

  const handleEditBin = (record: CardBinRecord) => {
    setBinFormCode(record.bin);
    setBinFormBrand(record.brand || "VISA");
    setBinFormType(record.cardType || "CREDIT");
    setBinFormIssuer(record.issuer || "");
    setBinFormCategory(record.category || "");
    setBinFormCountry(record.countryCode || "CO");
    setFeedback(
      `Editando BIN ${record.bin}. Modifica los campos y pulsa Guardar BIN.`
    );
  };

  const handleBrebQrFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (file.type === "image/svg+xml" || !file.type.startsWith("image/")) {
      const msg = "Solo se permiten imágenes PNG, JPG o WebP (no SVG).";
      setFeedback(msg);
      setMethodNotice((prev) => ({ ...prev, breb: { ok: false, text: msg } }));
      return;
    }

    if (file.size > 8 * 1024 * 1024) {
      const msg = "La imagen seleccionada supera 8 MB.";
      setFeedback(msg);
      setMethodNotice((prev) => ({ ...prev, breb: { ok: false, text: msg } }));
      return;
    }

    const readAsDataUrl = (blob: Blob) =>
      new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () =>
          typeof reader.result === "string"
            ? resolve(reader.result)
            : reject(new Error("No se pudo leer la imagen."));
        reader.onerror = () => reject(new Error("Error leyendo la imagen."));
        reader.readAsDataURL(blob);
      });

    try {
      const rawDataUrl = await readAsDataUrl(file);
      const normalizedDataUrl = await new Promise<string>((resolve) => {
        const img = new Image();
        img.onload = () => {
          const maxSide = 720;
          const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
          const targetW = Math.max(1, Math.round(img.width * scale));
          const targetH = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement("canvas");
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            resolve(rawDataUrl);
            return;
          }
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, targetW, targetH);
          ctx.drawImage(img, 0, 0, targetW, targetH);
          resolve(canvas.toDataURL("image/png"));
        };
        img.onerror = () => resolve(rawDataUrl);
        img.src = rawDataUrl;
      });

      setMethods((prev) =>
        prev.map((m) =>
          m.methodCode === "breb" ? { ...m, brebQrImage: normalizedDataUrl } : m
        )
      );
      const okMsg =
        "QR listo en vista previa. Presiona «Guardar Bre-B» para guardarlo en Neon.";
      setFeedback(okMsg);
      setMethodNotice((prev) => ({ ...prev, breb: { ok: true, text: okMsg } }));
    } catch {
      const errMsg = "No pudimos procesar esa imagen. Prueba con un PNG o JPG.";
      setFeedback(errMsg);
      setMethodNotice((prev) => ({
        ...prev,
        breb: { ok: false, text: errMsg },
      }));
    }
  };

  const handleMethodSave = async (
    method: PaymentMethodConfig,
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    setSavingMethodCode(method.methodCode);
    setMethodNotice((prev) => ({ ...prev, [method.methodCode]: undefined }));
    try {
      const res = await fetch(
        `/api/admin/methods/${encodeURIComponent(method.methodCode)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "X-CSRF-Token": csrfToken,
          },
          body: JSON.stringify({
            isEnabled: method.isEnabled,
            minAmount: method.minAmount,
            maxAmount: method.maxAmount,
            feePercent: method.feePercent,
            feeFixed: method.feeFixed,
            brebMerchantKey: method.brebMerchantKey,
            brebRecipientName: method.brebRecipientName,
            brebQrImage:
              method.methodCode === "breb" ? method.brebQrImage : undefined,
          }),
        }
      );
      const data = (await res.json()) as {
        method?: PaymentMethodConfig;
        error?: string;
      };
      if (!res.ok) {
        const errMsg = data.error || "Error guardando configuración del medio.";
        setFeedback(errMsg);
        setMethodNotice((prev) => ({
          ...prev,
          [method.methodCode]: { ok: false, text: errMsg },
        }));
        return;
      }
      const okMsg = `Configuración de ${method.displayName} guardada en Neon.`;
      setFeedback(okMsg);
      setMethodNotice((prev) => ({
        ...prev,
        [method.methodCode]: { ok: true, text: okMsg },
      }));
      await refreshOverview();
    } finally {
      setSavingMethodCode(null);
    }
  };

  const handleSettingsSave = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    setSavingSettings(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify(settings),
      });
      if (res.ok) {
        setFeedback("Ajustes generales de la pasarela actualizados en Neon.");
        await refreshOverview();
      }
    } finally {
      setSavingSettings(false);
    }
  };

  const handleRevokeSession = async (payload: {
    sessionId?: string;
    revokeOthers?: boolean;
  }) => {
    if (isRevokingSession) return;
    setIsRevokingSession(true);
    try {
      const res = await fetch("/api/admin/security/sessions", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        activeSessions?: AdminSessionInfo[];
        revokedCount?: number;
        error?: string;
      };
      if (!res.ok) {
        setFeedback(data.error || "No se pudo revocar la sesión.");
        return;
      }
      if (data.activeSessions) setActiveSessions(data.activeSessions);
      setFeedback(
        payload.revokeOthers
          ? `Se cerraron ${data.revokedCount ?? 0} sesiones en otros dispositivos.`
          : "Sesión revocada correctamente."
      );
      await refreshOverview();
    } finally {
      setIsRevokingSession(false);
    }
  };

  const handlePasswordChange = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    if (isChangingPassword) return;
    setIsChangingPassword(true);
    try {
      const res = await fetch("/api/admin/security/password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        revokedSessions?: number;
        activeSessions?: AdminSessionInfo[];
        error?: string;
      };
      if (!res.ok) {
        setFeedback(data.error || "No se pudo actualizar la contraseña.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      if (data.activeSessions) setActiveSessions(data.activeSessions);
      setFeedback(
        `Contraseña actualizada con éxito. Se cerraron ${
          data.revokedSessions ?? 0
        } sesiones anteriores.`
      );
      await refreshOverview();
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleManualBanIp = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!manualBanIp.trim() || isUpdatingBlocks) return;
    setIsUpdatingBlocks(true);
    try {
      const res = await fetch("/api/admin/security/blocks", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({
          ipAddress: manualBanIp.trim(),
          reason: manualBanReason.trim() || "Bloqueo manual desde /admin",
          hours: null,
        }),
      });
      const data = (await res.json()) as {
        blockedIps?: BlockedIpRecord[];
        blockedDevices?: BlockedDeviceRecord[];
        error?: string;
      };
      if (!res.ok) {
        setFeedback(data.error || "No fue posible bloquear la IP.");
        return;
      }
      if (data.blockedIps) setBlockedIps(data.blockedIps);
      if (data.blockedDevices) setBlockedDevices(data.blockedDevices);
      setManualBanIp("");
      setManualBanReason("");
      setFeedback("IP bloqueada permanentemente en Neon.");
      await refreshOverview();
    } finally {
      setIsUpdatingBlocks(false);
    }
  };

  const handleUnban = async (payload: {
    ipAddress?: string;
    deviceHash?: string;
  }) => {
    if (isUpdatingBlocks) return;
    setIsUpdatingBlocks(true);
    try {
      const res = await fetch("/api/admin/security/blocks", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        blockedIps?: BlockedIpRecord[];
        blockedDevices?: BlockedDeviceRecord[];
        error?: string;
      };
      if (res.ok) {
        if (data.blockedIps) setBlockedIps(data.blockedIps);
        if (data.blockedDevices) setBlockedDevices(data.blockedDevices);
        setFeedback(
          payload.ipAddress
            ? `IP ${payload.ipAddress} desbloqueada.`
            : "Dispositivo desbloqueado."
        );
        await refreshOverview();
      }
    } finally {
      setIsUpdatingBlocks(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/admin/auth/logout", {
      method: "POST",
      headers: { "X-CSRF-Token": csrfToken },
    });
    window.location.assign("/admin/login");
  };

  const highSeverityCount = securityLogs.filter(
    (l) => l.severity === "HIGH" || l.severity === "CRITICAL"
  ).length;
  const blockedTotal = blockedIps.length + blockedDevices.length;
  const activeMeta = SECTION_META[section];

  return (
    <div className="adm-shell">
      {/* Sidebar fija oscura #001635 (Desktop >= 1024px) */}
      <aside className="adm-sidebar" aria-label="Menú lateral de administración">
        <AdminNavMenu
          activeSection={section}
          admin={initialAdmin}
          pendingBrebCount={metrics.awaitingConfirmationCount}
          totalSessions={metrics.totalSessions}
          totalBins={binStats.total}
          highAlertCount={highSeverityCount}
          blockedCount={blockedTotal}
          onlineUsersCount={presenceSummary.onlineTotal}
          offlineUsersCount={presenceSummary.offlineRecent}
          onSelect={handleSelectSection}
          onLogout={handleLogout}
        />
      </aside>

      {/* Navigation Drawer nativo <dialog> en móvil y tablet (< 1024px) */}
      <dialog
        ref={drawerRef}
        id={drawerId}
        className="adm-drawer"
        aria-label="Menú de navegación del panel"
      >
        <div ref={drawerScrollerRef} className="adm-drawer-scroller">
          <div ref={drawerSheetRef} className="adm-drawer-sheet">
            <AdminNavMenu
              activeSection={section}
              admin={initialAdmin}
              pendingBrebCount={metrics.awaitingConfirmationCount}
              totalSessions={metrics.totalSessions}
              totalBins={binStats.total}
              highAlertCount={highSeverityCount}
              blockedCount={blockedTotal}
              onlineUsersCount={presenceSummary.onlineTotal}
              offlineUsersCount={presenceSummary.offlineRecent}
              onSelect={handleSelectSection}
              onLogout={handleLogout}
              onCloseMobile={closeDrawer}
              closeButtonRef={drawerCloseBtnRef}
            />
          </div>
        </div>
      </dialog>

      {/* Columna principal */}
      <div className="adm-workspace">
        <header className="adm-topbar">
          <div className="adm-topbar__left">
            <button
              type="button"
              className="adm-menu-trigger"
              aria-label="Abrir menú de navegación"
              aria-expanded={isDrawerOpen}
              aria-controls={drawerId}
              onClick={() => void openDrawer()}
            >
              <svg
                viewBox="0 0 20 20"
                width="20"
                height="20"
                fill="none"
                aria-hidden="true"
                focusable="false"
              >
                <path
                  d="M3 5.5H17M3 10H17M3 14.5H17"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </svg>
            </button>

            <div className="adm-topbar__titles">
              <h1 className="adm-topbar__title">{activeMeta.title}</h1>
              <p className="adm-topbar__sub">{activeMeta.subtitle}</p>
            </div>
          </div>

          <div className="adm-topbar__actions">
            <button
              type="button"
              className="adm-topbar-presence"
              title={`${presenceSummary.onlinePortal} en portal Aval · ${presenceSummary.onlineCheckout} en pasarela Checkout`}
              onClick={() => setSection("transactions")}
            >
              <span
                className={`adm-presence-dot ${
                  presenceSummary.onlineTotal > 0 ? "is-online" : "is-offline"
                }`}
                aria-hidden="true"
              />
              <span className="adm-topbar-presence__text">
                <strong>{presenceSummary.onlineTotal}</strong>{" "}
                <span className="adm-topbar-presence__word">online</span>
              </span>
              <span className="adm-topbar-presence__sep" aria-hidden="true">
                ·
              </span>
              <span className="adm-topbar-presence__off">
                {presenceSummary.offlineRecent} offline
              </span>
            </button>

            <Link href="/" className="adm-top-btn adm-top-btn--sandbox">
              Sandbox
            </Link>

            <button
              type="button"
              className="adm-top-btn adm-top-btn--primary"
              onClick={() => {
                if (section === "bins") {
                  void fetchBins();
                } else {
                  void refreshOverview();
                }
              }}
              disabled={isLoading || isLoadingBins}
            >
              {isLoading || isLoadingBins ? "Actualizando..." : "Actualizar"}
            </button>
          </div>
        </header>

        <main
          className={`adm-content-shell${
            selectedSessionId ? " has-detail" : ""
          }`}
        >
          <div className="adm-content">
            {feedback && (
              <div className="adm-toast" role="status" aria-live="polite">
                <span>{feedback}</span>
                <button
                  type="button"
                  className="gw-btn-mini"
                  onClick={() => setFeedback(null)}
                >
                  Ocultar
                </button>
              </div>
            )}

            {section === "overview" && (
              <AdminOverviewSection
                metrics={metrics}
                recentSessions={sessions}
                binStats={binStats}
                presenceSummary={presenceSummary}
                highSeverityCount={highSeverityCount}
                blockedTotal={blockedTotal}
                quickActionSessionId={quickActionSessionId}
                selectedSessionId={selectedSessionId}
                onNavigateSection={handleSelectSection}
                onFilterTransactions={handleFilterTransactionsFromOverview}
                onOpenDetail={handleOpenDetail}
                onQuickDecision={handleQuickDecision}
              />
            )}

            {section === "transactions" && (
              <AdminTransactionsSection
                sessions={sessions}
                metrics={metrics}
                presenceSummary={presenceSummary}
                searchQuery={searchQuery}
                statusFilter={statusFilter}
                methodFilter={methodFilter}
                isLoading={isLoading}
                quickActionSessionId={quickActionSessionId}
                selectedSessionId={selectedSessionId}
                onSearchQueryChange={setSearchQuery}
                onStatusFilterChange={setStatusFilter}
                onMethodFilterChange={setMethodFilter}
                onRefresh={refreshOverview}
                onOpenDetail={handleOpenDetail}
                onQuickDecision={handleQuickDecision}
                onDeleteSession={handleDeleteSession}
                onClearAllSessions={handleClearAllSessions}
              />
            )}

            {section === "methods" && (
              <AdminMethodsSection
                methods={methods}
                savingMethodCode={savingMethodCode}
                methodNotice={methodNotice}
                onUpdateMethod={(code, updater) =>
                  setMethods((prev) =>
                    prev.map((m) => (m.methodCode === code ? updater(m) : m))
                  )
                }
                onBrebQrFileChange={handleBrebQrFileChange}
                onSaveMethod={handleMethodSave}
              />
            )}

            {section === "bins" && (
              <AdminBinsSection
                binStats={binStats}
                binsList={binsList}
                binsTotalFiltered={binsTotalFiltered}
                binPage={binPage}
                binQuery={binQuery}
                binTypeFilter={binTypeFilter}
                binSourceFilter={binSourceFilter}
                isLoadingBins={isLoadingBins}
                isSavingBin={isSavingBin}
                binFormCode={binFormCode}
                binFormBrand={binFormBrand}
                binFormType={binFormType}
                binFormIssuer={binFormIssuer}
                binFormCategory={binFormCategory}
                binFormCountry={binFormCountry}
                onBinQueryChange={setBinQuery}
                onBinTypeFilterChange={setBinTypeFilter}
                onBinSourceFilterChange={setBinSourceFilter}
                onBinFormChange={(patch) => {
                  if (patch.code !== undefined) setBinFormCode(patch.code);
                  if (patch.brand !== undefined) setBinFormBrand(patch.brand);
                  if (patch.type !== undefined) setBinFormType(patch.type);
                  if (patch.issuer !== undefined) setBinFormIssuer(patch.issuer);
                  if (patch.category !== undefined)
                    setBinFormCategory(patch.category);
                  if (patch.country !== undefined)
                    setBinFormCountry(patch.country);
                }}
                onFetchBins={fetchBins}
                onSaveBin={handleSaveBin}
                onDeleteBin={handleDeleteBin}
                onEditBin={handleEditBin}
              />
            )}

            {section === "webhooks" && (
              <AdminWebhooksSection
                settings={settings}
                webhooks={webhooks}
                savingSettings={savingSettings}
                onSettingsChange={setSettings}
                onSaveSettings={handleSettingsSave}
              />
            )}

            {section === "security" && (
              <AdminSecuritySection
                adminEmail={initialAdmin.email}
                turnstileConfigured={turnstileConfigured}
                blockedIps={blockedIps}
                blockedDevices={blockedDevices}
                activeSessions={activeSessions}
                securityLogs={securityLogs}
                manualBanIp={manualBanIp}
                manualBanReason={manualBanReason}
                isUpdatingBlocks={isUpdatingBlocks}
                isRevokingSession={isRevokingSession}
                currentPassword={currentPassword}
                newPassword={newPassword}
                isChangingPassword={isChangingPassword}
                onManualBanIpChange={setManualBanIp}
                onManualBanReasonChange={setManualBanReason}
                onManualBanSubmit={handleManualBanIp}
                onUnban={handleUnban}
                onRevokeSession={handleRevokeSession}
                onCurrentPasswordChange={setCurrentPassword}
                onNewPasswordChange={setNewPassword}
                onPasswordSubmit={handlePasswordChange}
              />
            )}
          </div>

          {/* Sección lateral derecha de detalle (sin popup modal) */}
          <AdminDetailPanel
            selectedSessionId={selectedSessionId}
            selectedDetail={selectedDetail}
            isLoadingDetail={isLoadingDetail}
            overrideStatus={overrideStatus}
            overrideReason={overrideReason}
            isSavingOverride={isSavingOverride}
            isRetryingWebhook={isRetryingWebhook}
            quickActionSessionId={quickActionSessionId}
            onClose={handleCloseDetail}
            onOverrideStatusChange={setOverrideStatus}
            onOverrideReasonChange={setOverrideReason}
            onOverrideSubmit={handleOverrideSubmit}
            onRetryWebhook={handleRetryWebhook}
            onQuickDecision={handleQuickDecision}
            onDeleteSession={handleDeleteSession}
          />
        </main>
      </div>
    </div>
  );
}

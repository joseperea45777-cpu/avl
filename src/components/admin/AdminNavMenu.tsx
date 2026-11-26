"use client";

import type { AdminUser } from "@/lib/adminAuth";
import type { AdminSection } from "@/components/admin/adminUtils";

interface AdminNavMenuProps {
  activeSection: AdminSection;
  admin: AdminUser;
  pendingBrebCount: number;
  totalSessions: number;
  totalBins: number;
  highAlertCount: number;
  blockedCount: number;
  onlineUsersCount: number;
  offlineUsersCount: number;
  onSelect: (section: AdminSection) => void;
  onLogout: () => void;
  onCloseMobile?: () => void;
  closeButtonRef?: React.RefObject<HTMLButtonElement | null>;
}

function NavIcon({ section }: { section: AdminSection }) {
  const common = {
    viewBox: "0 0 20 20",
    width: 18,
    height: 18,
    fill: "none",
    "aria-hidden": true as const,
    focusable: false,
  };

  switch (section) {
    case "overview":
      return (
        <svg {...common}>
          <rect x="2.5" y="2.5" width="6.2" height="6.2" rx="1.6" stroke="currentColor" strokeWidth="1.6" />
          <rect x="11.3" y="2.5" width="6.2" height="6.2" rx="1.6" stroke="currentColor" strokeWidth="1.6" />
          <rect x="2.5" y="11.3" width="6.2" height="6.2" rx="1.6" stroke="currentColor" strokeWidth="1.6" />
          <rect x="11.3" y="11.3" width="6.2" height="6.2" rx="1.6" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
    case "transactions":
      return (
        <svg {...common}>
          <path d="M3.5 5.5H16.5M3.5 10H16.5M3.5 14.5H11.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="15" cy="14.5" r="2" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case "methods":
      return (
        <svg {...common}>
          <rect x="2.5" y="4.2" width="15" height="11.6" rx="2.2" stroke="currentColor" strokeWidth="1.6" />
          <path d="M2.5 8.2H17.5M6 12.2H9.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case "bins":
      return (
        <svg {...common}>
          <ellipse cx="10" cy="5.2" rx="6.5" ry="2.5" stroke="currentColor" strokeWidth="1.6" />
          <path d="M3.5 5.2V10C3.5 11.4 6.4 12.5 10 12.5C13.6 12.5 16.5 11.4 16.5 10V5.2" stroke="currentColor" strokeWidth="1.6" />
          <path d="M3.5 10V14.8C3.5 16.2 6.4 17.3 10 17.3C13.6 17.3 16.5 16.2 16.5 14.8V10" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
    case "webhooks":
      return (
        <svg {...common}>
          <path d="M6.5 13.5L13.5 6.5M7 6.5H13.5V13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="2.5" y="2.5" width="15" height="15" rx="3" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
    case "security":
      return (
        <svg {...common}>
          <path d="M10 2.4L16.4 5V9.8C16.4 13.6 13.7 16.7 10 17.8C6.3 16.7 3.6 13.6 3.6 9.8V5L10 2.4Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M7.5 10.1L9.3 11.9L12.8 8.3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
  }
}

export default function AdminNavMenu({
  activeSection,
  admin,
  pendingBrebCount,
  totalSessions,
  totalBins,
  highAlertCount,
  blockedCount,
  onlineUsersCount,
  offlineUsersCount,
  onSelect,
  onLogout,
  onCloseMobile,
  closeButtonRef,
}: AdminNavMenuProps) {
  const operationItems: Array<{
    id: AdminSection;
    label: string;
    badge?: string;
    badgeTone?: "warn" | "neutral" | "danger";
  }> = [
    {
      id: "overview",
      label: "Resumen",
      badge: pendingBrebCount > 0 ? `${pendingBrebCount}` : undefined,
      badgeTone: "warn",
    },
    {
      id: "transactions",
      label: "Transacciones",
      badge: String(totalSessions),
      badgeTone: "neutral",
    },
    {
      id: "methods",
      label: "Medios de pago",
      badge: "3",
      badgeTone: "neutral",
    },
  ];

  const platformItems: Array<{
    id: AdminSection;
    label: string;
    badge?: string;
    badgeTone?: "warn" | "neutral" | "danger";
  }> = [
    {
      id: "bins",
      label: "Base de BINs",
      badge: totalBins.toLocaleString("es-CO"),
      badgeTone: "neutral",
    },
    {
      id: "webhooks",
      label: "Webhooks y Ajustes",
    },
    {
      id: "security",
      label: "Seguridad",
      badge:
        highAlertCount > 0
          ? `${highAlertCount}`
          : blockedCount > 0
            ? `${blockedCount}`
            : undefined,
      badgeTone: highAlertCount > 0 ? "danger" : "neutral",
    },
  ];

  const initials = (admin.fullName || admin.email)
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");

  return (
    <div className="adm-nav-inner">
      <div className="adm-nav-brand">
        <div className="adm-nav-brand__left">
          <span className="adm-nav-brand__mark" aria-hidden="true">
            <svg viewBox="0 0 32 32" width="30" height="30" fill="none">
              <rect x="2" y="2" width="28" height="28" rx="8" fill="#0b7dbb" />
              <path
                d="M9.5 16.5L14 21L22.5 11.5"
                stroke="#ffffff"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <div>
            <p className="adm-nav-brand__title">
              Tu<strong>Marca</strong>
            </p>
            <div className="adm-nav-brand__sub">
              <span>Admin Pasarela</span>
              <span className="adm-nav-dots" aria-hidden="true">
                <i style={{ background: "#5dbaeb" }} />
                <i style={{ background: "#e62f27" }} />
                <i style={{ background: "#009340" }} />
              </span>
            </div>
          </div>
        </div>

        {onCloseMobile && (
          <button
            ref={closeButtonRef}
            type="button"
            className="adm-drawer-close"
            aria-label="Cerrar menú"
            autoFocus
            onClick={onCloseMobile}
          >
            ✕
          </button>
        )}
      </div>

      <nav className="adm-nav-groups" aria-label="Navegación del panel administrador">
        <div className="adm-nav-group">
          <p className="adm-nav-group__label">Operación</p>
          <ul className="adm-nav-list">
            {operationItems.map((item) => {
              const isCurrent = activeSection === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    className={`adm-nav-item${isCurrent ? " is-active" : ""}`}
                    aria-current={isCurrent ? "page" : undefined}
                    onClick={() => onSelect(item.id)}
                  >
                    <span className="adm-nav-item__icon">
                      <NavIcon section={item.id} />
                    </span>
                    <span className="adm-nav-item__text">{item.label}</span>
                    {item.badge && (
                      <span
                        className={`adm-nav-badge adm-nav-badge--${
                          item.badgeTone || "neutral"
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="adm-nav-group">
          <p className="adm-nav-group__label">Plataforma y Seguridad</p>
          <ul className="adm-nav-list">
            {platformItems.map((item) => {
              const isCurrent = activeSection === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    className={`adm-nav-item${isCurrent ? " is-active" : ""}`}
                    aria-current={isCurrent ? "page" : undefined}
                    onClick={() => onSelect(item.id)}
                  >
                    <span className="adm-nav-item__icon">
                      <NavIcon section={item.id} />
                    </span>
                    <span className="adm-nav-item__text">{item.label}</span>
                    {item.badge && (
                      <span
                        className={`adm-nav-badge adm-nav-badge--${
                          item.badgeTone || "neutral"
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </nav>

      <div className="adm-nav-footer">
        <div className="adm-nav-presence-box">
          <div className="adm-nav-presence-row">
            <span className="adm-nav-presence-label">
              <span
                className={`adm-presence-dot${
                  onlineUsersCount > 0 ? " is-online" : ""
                }`}
                aria-hidden="true"
              />
              En línea
            </span>
            <strong>{onlineUsersCount}</strong>
          </div>
          <div className="adm-nav-presence-row">
            <span className="adm-nav-presence-label">
              <span className="adm-presence-dot is-offline" aria-hidden="true" />
              Offline (24h)
            </span>
            <strong>{offlineUsersCount}</strong>
          </div>
        </div>

        <div className="adm-nav-status-pill">
          <span className="adm-live-dot" aria-hidden="true" />
          <span>Escudo activo · Solo CO</span>
        </div>

        <div className="adm-nav-user">
          <span className="adm-nav-avatar" aria-hidden="true">
            {initials || "AD"}
          </span>
          <div className="adm-nav-user__meta">
            <strong title={admin.email}>{admin.email}</strong>
            <span>{admin.role}</span>
          </div>
        </div>

        <button type="button" className="adm-nav-logout" onClick={onLogout}>
          <svg
            viewBox="0 0 20 20"
            width="16"
            height="16"
            fill="none"
            aria-hidden="true"
            focusable="false"
          >
            <path
              d="M7.5 16.5H4.8C3.8 16.5 3 15.7 3 14.7V5.3C3 4.3 3.8 3.5 4.8 3.5H7.5M12.5 13.5L16.5 10L12.5 6.5M16.2 10H7.5"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span>Cerrar sesión</span>
        </button>
      </div>
    </div>
  );
}

"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

const STORAGE_KEY = "tumarca_portal_visitor_id";

function getOrCreateVisitorId(): string {
  try {
    const existing = window.sessionStorage.getItem(STORAGE_KEY);
    if (existing && existing.length >= 12) return existing;
    const rand =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID().replace(/-/g, "")
        : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
    const next = `prt_${rand}`;
    window.sessionStorage.setItem(STORAGE_KEY, next);
    return next;
  } catch {
    return `prt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export default function PortalPresenceTracker() {
  const pathname = usePathname();

  useEffect(() => {
    const visitorId = getOrCreateVisitorId();
    const currentPath = pathname || "/";

    const sendPing = () => {
      if (document.visibilityState === "hidden") return;
      void fetch("/api/presence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        keepalive: true,
        body: JSON.stringify({
          action: "ping",
          visitorId,
          path: currentPath,
        }),
      }).catch(() => {});
    };

    const sendLeave = () => {
      const payload = JSON.stringify({
        action: "leave",
        visitorId,
        path: currentPath,
      });
      try {
        if (typeof navigator.sendBeacon === "function") {
          navigator.sendBeacon(
            "/api/presence",
            new Blob([payload], { type: "application/json" })
          );
          return;
        }
      } catch {
        // Fallback abajo
      }
      void fetch("/api/presence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        keepalive: true,
        body: payload,
      }).catch(() => {});
    };

    sendPing();
    const interval = window.setInterval(sendPing, 14000);

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        sendPing();
      } else {
        sendLeave();
      }
    };

    window.addEventListener("pagehide", sendLeave);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("pagehide", sendLeave);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [pathname]);

  return null;
}

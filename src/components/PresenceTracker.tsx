"use client";

import { useEffect } from "react";

interface PresenceTrackerProps {
  sessionId?: string;
}

const STORAGE_KEY = "tumarca_gw_visitor_id";

function getOrCreateVisitorId(): string {
  try {
    const existing = window.sessionStorage.getItem(STORAGE_KEY);
    if (existing && existing.length >= 12) return existing;
    const rand =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID().replace(/-/g, "")
        : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
    const next = `chk_${rand}`;
    window.sessionStorage.setItem(STORAGE_KEY, next);
    return next;
  } catch {
    return `chk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export default function PresenceTracker({ sessionId }: PresenceTrackerProps) {
  useEffect(() => {
    const visitorId = getOrCreateVisitorId();
    const path = window.location.pathname || "/";
    if (path.startsWith("/admin")) return;

    const sendPing = () => {
      if (document.visibilityState === "hidden") return;
      void fetch("/api/presence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        keepalive: true,
        body: JSON.stringify({
          action: "ping",
          visitorId,
          surface: "checkout",
          path: window.location.pathname || path,
          sessionId: sessionId || null,
        }),
      }).catch(() => {});
    };

    const sendLeave = () => {
      const payload = JSON.stringify({
        action: "leave",
        visitorId,
        surface: "checkout",
        path: window.location.pathname || path,
        sessionId: sessionId || null,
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
        credentials: "same-origin",
        keepalive: true,
        body: payload,
      }).catch(() => {});
    };

    sendPing();
    const interval = window.setInterval(sendPing, 12000);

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
      sendLeave();
    };
  }, [sessionId]);

  return null;
}

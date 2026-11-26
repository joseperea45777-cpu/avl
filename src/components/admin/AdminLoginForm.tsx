"use client";

import "@/styles/admin.css";
import { useEffect, useRef, useState } from "react";
import TurnstileWidget from "@/components/TurnstileWidget";
import { computeDeviceFingerprint } from "@/lib/deviceFingerprint";

export default function AdminLoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [deviceFingerprint, setDeviceFingerprint] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const formLoadedAtRef = useRef<number>(Date.now());
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    formLoadedAtRef.current = Date.now();
    void computeDeviceFingerprint().then(setDeviceFingerprint);
  }, []);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    if (!email.trim()) {
      setError("Ingresa tu correo de administrador.");
      emailRef.current?.focus();
      return;
    }
    if (!password) {
      setError("Ingresa tu contraseña.");
      passwordRef.current?.focus();
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
          honeypot,
          formLoadedAt: formLoadedAtRef.current,
          turnstileToken,
          deviceFingerprint,
        }),
      });

      const text = await response.text();
      let data: { error?: string } = {};
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        data = { error: text || `Error en el servidor (${response.status})` };
      }

      if (!response.ok) {
        throw new Error(data.error || "Credenciales inválidas.");
      }

      window.location.assign("/admin");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No fue posible iniciar sesión."
      );
      setIsSubmitting(false);
    }
  };

  return (
    <main className="adm-login-wrap">
      <section className="adm-login-card" aria-labelledby="admin-login-title">
        <div className="adm-login-card__head">
          <p className="gw-header__eyebrow">Pasarela TuMarca · Neon DB</p>
          <h1 id="admin-login-title" className="adm-login-card__title">
            Panel Administrador
          </h1>
          <div className="color-dots" aria-hidden="true">
            <span className="color-dots__dot color-dots__dot--navy" />
            <span className="color-dots__dot color-dots__dot--red" />
            <span className="color-dots__dot color-dots__dot--blue" />
            <span className="color-dots__dot color-dots__dot--green" />
          </div>
          <p className="adm-login-card__sub">
            Inicia sesión para gestionar transacciones, métodos de pago y
            seguridad.
          </p>
        </div>

        <form
          className="gw-form"
          method="POST"
          action="/api/admin/auth/login"
          aria-labelledby="admin-login-title"
          noValidate
          onSubmit={handleSubmit}
        >
          {/* Campo trampa anti-bots (invisible para humanos y lectores de pantalla) */}
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              insetInlineStart: "-9999px",
              opacity: 0,
              pointerEvents: "none",
            }}
          >
            <input
              type="text"
              name="company_website"
              tabIndex={-1}
              autoComplete="off"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
            />
          </div>

          <div className="gw-field">
            <label htmlFor="email" className="gw-label">
              Correo electrónico{" "}
              <span className="gw-label__req" aria-hidden="true">
                *
              </span>
            </label>
            <div className="gw-input-wrap">
              <input
                ref={emailRef}
                id="email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="username"
                spellCheck={false}
                enterKeyHint="next"
                required
                value={email}
                placeholder="admin@tumarca.com"
                className="gw-input"
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          <div className="gw-field">
            <label htmlFor="current-password" className="gw-label">
              Contraseña{" "}
              <span className="gw-label__req" aria-hidden="true">
                *
              </span>
            </label>
            <div className="gw-input-wrap">
              <input
                ref={passwordRef}
                id="current-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                enterKeyHint="done"
                required
                value={password}
                placeholder="Tu contraseña segura"
                className="gw-input adm-input--password"
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="adm-pass-toggle"
                aria-pressed={showPassword}
                aria-label={
                  showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
                }
                onClick={() => setShowPassword((prev) => !prev)}
              >
                {showPassword ? "Ocultar" : "Mostrar"}
              </button>
            </div>
          </div>

          <TurnstileWidget onToken={setTurnstileToken} />

          {error && (
            <div className="gw-alert-box" role="alert">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="gw-btn-primary"
            style={{ inlineSize: "100%" }}
            disabled={isSubmitting}
          >
            {isSubmitting ? "Verificando acceso..." : "Iniciar sesión"}
          </button>
        </form>
      </section>
    </main>
  );
}

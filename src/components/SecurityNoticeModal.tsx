"use client";

import { useEffect, useId, useRef } from "react";

/**
 * Bandera en memoria de la sesión actual del documento:
 * - Al abrir la web o recargar (F5), el popup siempre se muestra.
 * - Al navegar internamente entre rutas con Next.js, no vuelve a interrumpir.
 */
let hasDismissedSecurityModal = false;

const SITE_BRAND_NAME = "TuMarca";
const SITE_OFFICIAL_DOMAIN = "www.tumarca.com";

export default function SecurityNoticeModal() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      hasDismissedSecurityModal = true;
      // Limpiar returnValue para evitar fugas entre cierres por Esc o botones
      dialog.returnValue = "";
    };

    dialog.addEventListener("close", handleClose);

    // Fallback de light-dismiss cuando el navegador aún no soporta closedby="any" (ej. Safari)
    let cleanupFallback: (() => void) | undefined;
    if (!("closedBy" in HTMLDialogElement.prototype)) {
      const isOutside = (event: PointerEvent) => {
        const rect = dialog.getBoundingClientRect();
        return (
          event.clientX < rect.left ||
          event.clientX > rect.right ||
          event.clientY < rect.top ||
          event.clientY > rect.bottom
        );
      };

      let pressedOutside = false;
      const onPointerDown = (event: PointerEvent) => {
        pressedOutside = isOutside(event);
      };
      const onPointerUp = (event: PointerEvent) => {
        if (pressedOutside && isOutside(event)) {
          dialog.close();
        }
        pressedOutside = false;
      };

      dialog.addEventListener("pointerdown", onPointerDown);
      dialog.addEventListener("pointerup", onPointerUp);
      cleanupFallback = () => {
        dialog.removeEventListener("pointerdown", onPointerDown);
        dialog.removeEventListener("pointerup", onPointerUp);
      };
    }

    if (!hasDismissedSecurityModal && !dialog.open) {
      dialog.showModal();
    }

    return () => {
      dialog.removeEventListener("close", handleClose);
      cleanupFallback?.();
    };
  }, []);

  const closedByProps = { closedby: "any" } as Record<string, string>;

  return (
    <dialog
      ref={dialogRef}
      className="security-modal"
      aria-labelledby={titleId}
      {...closedByProps}
    >
      <form method="dialog" className="security-modal__form">
        <button
          type="submit"
          value="dismiss"
          className="security-modal__close"
          aria-label="Cerrar aviso de seguridad"
        >
          <svg
            viewBox="0 0 24 24"
            width="24"
            height="24"
            fill="none"
            aria-hidden="true"
            focusable="false"
          >
            <path
              d="M5 5L19 19M19 5L5 19"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </svg>
        </button>

        <header className="security-modal__header">
          <span className="security-modal__badge" aria-hidden="true">
            !
          </span>
          <h1 id={titleId} className="security-modal__title">
            Protege tu información.
          </h1>
        </header>

        <p className="security-modal__intro">
          Realiza tus pagos únicamente a través de los canales oficiales de{" "}
          {SITE_BRAND_NAME}.
        </p>

        <ul className="security-modal__list">
          <li className="security-modal__item">
            <svg
              className="security-modal__check"
              viewBox="0 0 18 18"
              width="16"
              height="16"
              fill="none"
              aria-hidden="true"
              focusable="false"
            >
              <path
                d="M3.5 9.5L7.2 13.2L14.5 5.2"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>
              Verifica la dirección web{" "}
              <strong className="security-modal__domain">
                {SITE_OFFICIAL_DOMAIN}
              </strong>{" "}
              antes de ingresar tus datos.
            </span>
          </li>

          <li className="security-modal__item">
            <svg
              className="security-modal__check"
              viewBox="0 0 18 18"
              width="16"
              height="16"
              fill="none"
              aria-hidden="true"
              focusable="false"
            >
              <path
                d="M3.5 9.5L7.2 13.2L14.5 5.2"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>No compartas contraseñas ni códigos de seguridad.</span>
          </li>

          <li className="security-modal__item">
            <svg
              className="security-modal__check"
              viewBox="0 0 18 18"
              width="16"
              height="16"
              fill="none"
              aria-hidden="true"
              focusable="false"
            >
              <path
                d="M3.5 9.5L7.2 13.2L14.5 5.2"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>
              Si la información o apariencia del sitio se ve diferente a la
              habitual, como en los logos, letra, contenido y desplazamientos,
              verifica que te encuentres en un canal oficial.
            </span>
          </li>
        </ul>

        <div className="security-modal__actions">
          <button
            type="submit"
            value="continue"
            className="security-modal__cta"
            autoFocus
          >
            Continuar
          </button>
        </div>
      </form>
    </dialog>
  );
}

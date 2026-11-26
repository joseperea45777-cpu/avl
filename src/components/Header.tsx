"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

interface NavItem {
  label: string;
  href: string;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Inicio", href: "/" },
  { label: "¿Qué quieres pagar hoy?", href: "/que-puedo-pagar" },
  { label: "Validar mi pago", href: "/#validar-pago" },
  { label: "Centro de ayuda", href: "/#centro-ayuda" },
];

const LOGIN_OPTIONS: NavItem[] = [
  { label: "Soy cliente", href: "/#soy-cliente" },
  { label: "Soy recaudador", href: "/#soy-recaudador" },
];

function isPopoverOpen(el: HTMLElement): boolean {
  try {
    if (el.matches(":popover-open")) return true;
  } catch {
    // Navegadores sin soporte para el selector :popover-open
  }
  return el.classList.contains(":popover-open");
}

export default function Header() {
  const pathname = usePathname();
  const isIsolated = Boolean(
    pathname?.startsWith("/checkout") ||
    pathname?.startsWith("/test") ||
    pathname?.startsWith("/admin")
  );

  if (isIsolated) return null;

  const isCheckout = Boolean(pathname?.startsWith("/pago"));
  const rawId = useId().replace(/:/g, "");
  const menuId = `site-menu-${rawId}`;
  const submenuId = `ingresa-menu-${rawId}`;

  const [activeHref, setActiveHref] = useState<string>(pathname || "/");
  const [isWideState, setIsWideState] = useState<boolean>(false);

  const headerRef = useRef<HTMLElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const siteMenuRef = useRef<HTMLUListElement>(null);
  const navDropdownRef = useRef<HTMLLIElement>(null);
  const dropdownTriggerRef = useRef<HTMLButtonElement>(null);
  const submenuRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    setActiveHref(pathname || "/");
  }, [pathname]);

  useEffect(() => {
    if (isCheckout) return;

    // Feature detect obligatorio: cargar polyfill solo cuando falta soporte nativo
    if (
      typeof HTMLElement !== "undefined" &&
      !Object.hasOwn(HTMLElement.prototype, "popover")
    ) {
      import("@oddbird/popover-polyfill").catch(() => {});
    }

    const header = headerRef.current;
    const inner = innerRef.current;
    const siteMenu = siteMenuRef.current;
    const navDropdown = navDropdownRef.current;
    const dropdownTrigger = dropdownTriggerRef.current;
    const submenu = submenuRef.current;

    if (
      !header ||
      !inner ||
      !siteMenu ||
      !navDropdown ||
      !dropdownTrigger ||
      !submenu
    ) {
      return;
    }

    const canHover = window.matchMedia("(hover: hover)");
    const supportsPositionArea = CSS.supports("position-area", "block-end");

    let isWide = false;
    let hasInitialized = false;
    let lastCollapsedWidth = 0;
    let lastHeaderWidth = 0;
    let lastMenuInlineWidth = 0;
    let isHoverPreview = false;

    const positionSubmenuFallback = () => {
      if (supportsPositionArea || !isWide) return;
      const triggerRect = dropdownTrigger.getBoundingClientRect();
      submenu.style.minWidth = `${Math.round(triggerRect.width)}px`;
      const menuRect = submenu.getBoundingClientRect();
      const margin = 8;

      let top = triggerRect.bottom;
      if (top + menuRect.height > window.innerHeight - margin) {
        top = Math.max(margin, triggerRect.top - menuRect.height);
      }

      const maxLeft = Math.max(margin, window.innerWidth - menuRect.width - margin);
      const left = Math.min(Math.max(margin, triggerRect.left), maxLeft);

      submenu.style.top = `${Math.round(top)}px`;
      submenu.style.left = `${Math.round(left)}px`;
    };

    const applyLayoutState = (wide: boolean, wasMenuOpen: boolean) => {
      isWide = wide;
      header.classList.toggle("is-wide", wide);
      setIsWideState(wide);

      if (wide) {
        siteMenu.removeAttribute("popover");
        submenu.setAttribute("popover", "auto");
        submenu.hidden = false;
        dropdownTrigger.setAttribute("aria-expanded", "false");
        isHoverPreview = false;
      } else {
        siteMenu.setAttribute("popover", "auto");
        submenu.removeAttribute("popover");
        submenu.hidden = true;
        submenu.style.top = "";
        submenu.style.left = "";
        submenu.style.minWidth = "";
        dropdownTrigger.setAttribute("aria-expanded", "false");
        isHoverPreview = false;
        lastCollapsedWidth = header.clientWidth;

        if (wasMenuOpen && typeof siteMenu.showPopover === "function") {
          try {
            siteMenu.showPopover();
          } catch {
            // Ignorar si el popover ya está abierto
          }
        }
      }
    };

    const syncLayout = (forceMeasure = false) => {
      const currentWidth = header.clientWidth;

      if (!forceMeasure && hasInitialized) {
        if (!isWide && currentWidth <= lastCollapsedWidth) {
          return;
        }
        if (
          isWide &&
          currentWidth === lastHeaderWidth &&
          siteMenu.offsetWidth === lastMenuInlineWidth
        ) {
          return;
        }
      }

      const wasMenuOpen =
        !isWide && siteMenu.hasAttribute("popover") && isPopoverOpen(siteMenu);

      header.classList.add("is-measuring");
      header.classList.add("is-wide");
      siteMenu.removeAttribute("popover");
      submenu.removeAttribute("popover");
      submenu.hidden = true;

      const fitsInline = inner.scrollWidth <= inner.clientWidth;
      lastHeaderWidth = currentWidth;
      if (fitsInline) {
        lastMenuInlineWidth = siteMenu.offsetWidth;
      }
      hasInitialized = true;

      applyLayoutState(fitsInline, wasMenuOpen);

      requestAnimationFrame(() => {
        header.classList.remove("is-measuring");
      });
    };

    const handleSubmenuToggle = (event: Event) => {
      const toggleEvent = event as ToggleEvent;
      const open = toggleEvent.newState === "open";
      dropdownTrigger.setAttribute("aria-expanded", String(open));
      if (!open) {
        isHoverPreview = false;
      } else if (!supportsPositionArea) {
        positionSubmenuFallback();
      }
    };

    const handleTriggerClick = (event: MouseEvent) => {
      if (!isWide) {
        const willOpen = submenu.hidden;
        submenu.hidden = !willOpen;
        dropdownTrigger.setAttribute("aria-expanded", String(willOpen));
        return;
      }

      if (isHoverPreview && isPopoverOpen(submenu)) {
        isHoverPreview = false;
        event.preventDefault();
      }
    };

    const handlePointerEnter = (event: PointerEvent) => {
      if (!isWide || !canHover.matches || event.pointerType === "touch") return;
      if (isPopoverOpen(submenu)) return;

      if (typeof submenu.showPopover === "function") {
        try {
          isHoverPreview = true;
          (submenu.showPopover as (options?: { source?: HTMLElement }) => void)({
            source: dropdownTrigger,
          });
        } catch {
          try {
            submenu.showPopover();
          } catch {
            isHoverPreview = false;
          }
        }
      }
    };

    const handlePointerLeave = (event: PointerEvent) => {
      if (!isWide || !isHoverPreview || event.pointerType === "touch") return;
      if (isPopoverOpen(submenu) && typeof submenu.hidePopover === "function") {
        try {
          submenu.hidePopover();
        } catch {
          // Ignorar
        }
      }
      isHoverPreview = false;
    };

    const handleFocusOut = (event: FocusEvent) => {
      if (!isWide) return;
      const related = event.relatedTarget as Node | null;
      if (related && !navDropdown.contains(related)) {
        if (isPopoverOpen(submenu) && typeof submenu.hidePopover === "function") {
          try {
            submenu.hidePopover();
          } catch {
            // Ignorar
          }
        }
      }
    };

    submenu.addEventListener("toggle", handleSubmenuToggle);
    dropdownTrigger.addEventListener("click", handleTriggerClick);
    navDropdown.addEventListener("pointerenter", handlePointerEnter);
    navDropdown.addEventListener("pointerleave", handlePointerLeave);
    navDropdown.addEventListener("focusout", handleFocusOut);

    const resizeObserver = new ResizeObserver(() => {
      syncLayout(false);
    });
    resizeObserver.observe(header);
    resizeObserver.observe(siteMenu);

    if (document.fonts?.ready) {
      document.fonts.ready.then(() => syncLayout(true));
    }

    syncLayout(true);

    return () => {
      resizeObserver.disconnect();
      submenu.removeEventListener("toggle", handleSubmenuToggle);
      dropdownTrigger.removeEventListener("click", handleTriggerClick);
      navDropdown.removeEventListener("pointerenter", handlePointerEnter);
      navDropdown.removeEventListener("pointerleave", handlePointerLeave);
      navDropdown.removeEventListener("focusout", handleFocusOut);
    };
  }, [isCheckout]);

  const handleNavClick = (href: string) => {
    setActiveHref(href);
    const siteMenu = siteMenuRef.current;
    if (
      !isWideState &&
      siteMenu &&
      isPopoverOpen(siteMenu) &&
      typeof siteMenu.hidePopover === "function"
    ) {
      try {
        siteMenu.hidePopover();
      } catch {
        // Ignorar
      }
    }
  };

  if (isCheckout) {
    return (
      <header className="site-header site-header--checkout">
        <div className="header-inner header-inner--checkout">
          <Link className="site-logo" href="/" aria-label="TuMarca — Ir al inicio">
            <span className="site-logo__mark" aria-hidden="true">
              <svg viewBox="0 0 32 32" width="28" height="28" fill="none" focusable="false">
                <rect x="2" y="2" width="28" height="28" rx="8" fill="#001635" />
                <path
                  d="M9.5 16.5L14 21L22.5 11.5"
                  stroke="#5DBAEB"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <span className="site-logo__name">
              Tu<strong>Marca</strong>
            </span>
          </Link>

          <Link className="header-return-link" href="/">
            Volver al inicio
          </Link>
        </div>
      </header>
    );
  }

  const menuButtonPopoverProps = {
    popoverTarget: menuId,
    popoverTargetAction: "toggle",
  } as Record<string, unknown>;

  const siteMenuPopoverProps = (
    isWideState ? {} : { popover: "auto" }
  ) as Record<string, unknown>;

  const submenuTriggerPopoverProps = {
    popoverTarget: submenuId,
  } as Record<string, unknown>;

  const submenuPopoverProps = (
    isWideState ? { popover: "auto" } : {}
  ) as Record<string, unknown>;

  return (
    <header
      className={isWideState ? "site-header is-wide" : "site-header"}
      ref={headerRef}
    >
      <div className="header-inner" ref={innerRef}>
        {/* Espacio de marca propia: reemplaza este bloque por tu logo cuando lo tengas */}
        <Link
          className="site-logo"
          href="/"
          aria-label="TuMarca — Ir al inicio"
          onClick={() => handleNavClick("/")}
        >
          <span className="site-logo__mark" aria-hidden="true">
            <svg viewBox="0 0 32 32" width="28" height="28" fill="none" focusable="false">
              <rect x="2" y="2" width="28" height="28" rx="8" fill="#001635" />
              <path
                d="M9.5 16.5L14 21L22.5 11.5"
                stroke="#5DBAEB"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span className="site-logo__name">
            Tu<strong>Marca</strong>
          </span>
        </Link>

        <nav className="site-nav" aria-label="Navegación principal">
          <button
            className="menu-button"
            type="button"
            aria-controls={menuId}
            {...menuButtonPopoverProps}
          >
            <span>Menú</span>
            <span className="menu-button__bars" aria-hidden="true">
              <span className="menu-button__bar" />
              <span className="menu-button__bar" />
              <span className="menu-button__bar" />
            </span>
          </button>

          <ul
            id={menuId}
            ref={siteMenuRef}
            className="site-menu"
            {...siteMenuPopoverProps}
          >
            {NAV_ITEMS.map((item) => {
              const isCurrent =
                activeHref === item.href ||
                (item.href === "/que-puedo-pagar" &&
                  activeHref.startsWith("/categoria"));
              return (
                <li key={item.href}>
                  <Link
                    className="nav-link"
                    href={item.href}
                    aria-current={isCurrent ? "page" : undefined}
                    onClick={() => handleNavClick(item.href)}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}

            <li className="nav-dropdown" ref={navDropdownRef}>
              <button
                ref={dropdownTriggerRef}
                className="dropdown-trigger"
                type="button"
                aria-expanded="false"
                aria-controls={submenuId}
                {...submenuTriggerPopoverProps}
              >
                <span className="dropdown-trigger__inner">
                  <span>Ingresa</span>
                  <svg
                    className="dropdown-chevron"
                    viewBox="0 0 20 20"
                    width="18"
                    height="18"
                    fill="none"
                    aria-hidden="true"
                    focusable="false"
                  >
                    <path
                      d="M5.5 7.75L10 12.25L14.5 7.75"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
              </button>

              <ul
                id={submenuId}
                ref={submenuRef}
                className="dropdown-list"
                {...submenuPopoverProps}
              >
                {LOGIN_OPTIONS.map((option) => (
                  <li key={option.href}>
                    <Link
                      className="dropdown-link"
                      href={option.href}
                      onClick={() => handleNavClick(option.href)}
                    >
                      {option.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </li>

            <li className="nav-cta-item">
              <Link
                className="nav-cta"
                href="/#registrate"
                onClick={() => handleNavClick("/#registrate")}
              >
                Regístrate
              </Link>
            </li>
          </ul>
        </nav>
      </div>
    </header>
  );
}

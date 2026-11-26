"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

interface InfoSlide {
  id: string;
  title: string;
  description: string;
  ctaLabel: string;
  ctaHref: string;
  image: {
    src: string;
    alt: string;
    variant: "portrait" | "wide";
  };
}

const INFO_SLIDES: InfoSlide[] = [
  {
    id: "no-olvides",
    title: "No olvides",
    description:
      "Tener a la mano el número de referencia de pago o datos de tu obligación y recursos disponibles para realizar tu pago de manera ágil.",
    ctaLabel: "Saber más",
    ctaHref: "/que-puedo-pagar",
    image: {
      src: "/img/info/slide-1.png",
      alt: "Usuario revisando sus datos de pago en el celular",
      variant: "portrait",
    },
  },
  {
    id: "registrate-con-seguridad",
    title: "Regístrate y accede con seguridad",
    description:
      "Cuentas con un portal de pagos con usuario y contraseña donde estará protegida tu información personal y financiera.",
    ctaLabel: "Saber más",
    ctaHref: "/#registrate",
    image: {
      src: "/img/info/slide-2.png",
      alt: "Usuaria ingresando de forma segura a su portal desde el celular",
      variant: "portrait",
    },
  },
  {
    id: "paga-desde-cualquier-banco",
    title: "Paga desde cualquier banco con facilidad",
    description:
      "Puedes hacer pagos rápidos usando tus cuentas de ahorros, cuentas corrientes, tarjetas o billeteras digitales con total seguridad.",
    ctaLabel: "Saber más",
    ctaHref: "/que-puedo-pagar",
    image: {
      src: "/img/info/slide-3.png",
      alt: "Usuarias celebrando la facilidad de pagar sus servicios en línea",
      variant: "wide",
    },
  },
];

export default function InfoCarousel() {
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [statusMessage, setStatusMessage] = useState("");

  const settledIndexRef = useRef(0);
  const pendingTargetRef = useRef<number | null>(null);
  const requestStartScrollRef = useRef<number | null>(null);
  const queuedDirectionRef = useRef<-1 | 1 | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const debounceTimerRef = useRef<number | null>(null);
  const unlockRafsRef = useRef<number[]>([]);

  const getSlides = (): HTMLElement[] => {
    const track = trackRef.current;
    if (!track) return [];
    return Array.from(track.children) as HTMLElement[];
  };

  const getVisualOrder = (slides: HTMLElement[]): HTMLElement[] =>
    [...slides].sort(
      (a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left
    );

  const getNearestDomIndex = (): number => {
    const track = trackRef.current;
    const slides = getSlides();
    if (!track || slides.length === 0) return 0;

    const trackRect = track.getBoundingClientRect();
    const trackCenter = trackRect.left + trackRect.width / 2;

    let nearestIdx = 0;
    let minDist = Number.POSITIVE_INFINITY;

    slides.forEach((slide, idx) => {
      const rect = slide.getBoundingClientRect();
      const slideCenter = rect.left + rect.width / 2;
      const dist = Math.abs(slideCenter - trackCenter);
      if (dist < minDist) {
        minDist = dist;
        nearestIdx = idx;
      }
    });

    return nearestIdx;
  };

  const clearUnlockRafs = () => {
    unlockRafsRef.current.forEach((id) => window.cancelAnimationFrame(id));
    unlockRafsRef.current = [];
  };

  const updateParking = (domIndex: number | null, lockOverflow: boolean) => {
    const track = trackRef.current;
    const slides = getSlides();
    if (!track || slides.length < 3) return;

    const anchorSlide =
      slides[domIndex ?? settledIndexRef.current] ?? slides[0];
    const currentProp = track.style.getPropertyValue("--current");
    const nextProp = domIndex === null ? "" : String(domIndex);

    if (currentProp === nextProp) return;

    const beforeLeft = anchorSlide.getBoundingClientRect().left;
    const prevSnap = track.style.scrollSnapType;

    track.style.scrollSnapType = "none";
    if (lockOverflow) {
      clearUnlockRafs();
      track.style.overflowX = "hidden";
    }

    if (domIndex === null) {
      track.style.removeProperty("--current");
    } else {
      track.style.setProperty("--current", nextProp);
    }

    const afterLeft = anchorSlide.getBoundingClientRect().left;
    const delta = afterLeft - beforeLeft;

    if (Math.abs(delta) > 0.5) {
      track.scrollBy({ left: delta, behavior: "instant" });
    }

    track.style.scrollSnapType = prevSnap;

    if (lockOverflow) {
      const r1 = window.requestAnimationFrame(() => {
        const r2 = window.requestAnimationFrame(() => {
          track.style.overflowX = "";
        });
        unlockRafsRef.current.push(r2);
      });
      unlockRafsRef.current.push(r1);
    }
  };

  const scrollToSlideElement = (targetSlide: HTMLElement) => {
    const track = trackRef.current;
    if (!track) return;

    const trackRect = track.getBoundingClientRect();
    const slideRect = targetSlide.getBoundingClientRect();
    const offset =
      slideRect.left +
      slideRect.width / 2 -
      (trackRect.left + trackRect.width / 2);

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    requestStartScrollRef.current = track.scrollLeft;
    track.scrollBy({
      left: offset,
      behavior: prefersReduced ? "instant" : "smooth",
    });
  };

  const stepByDirection = (direction: -1 | 1) => {
    const track = trackRef.current;
    const slides = getSlides();
    if (!track || slides.length === 0) return;

    if (!track.style.getPropertyValue("--current") && slides.length >= 3) {
      queuedDirectionRef.current = direction;
      return;
    }

    const visual = getVisualOrder(slides);
    const baseDomIndex =
      pendingTargetRef.current !== null
        ? pendingTargetRef.current
        : getNearestDomIndex();
    const baseSlide = slides[baseDomIndex];
    const visualPos = visual.indexOf(baseSlide);

    const nextVisualPos = visualPos + direction;
    if (nextVisualPos < 0 || nextVisualPos >= visual.length) {
      queuedDirectionRef.current = direction;
      return;
    }

    const targetSlide = visual[nextVisualPos];
    const targetDomIndex = slides.indexOf(targetSlide);

    pendingTargetRef.current = targetDomIndex;
    setActiveIndex(targetDomIndex);
    scrollToSlideElement(targetSlide);
  };

  const goToMarker = (targetDomIndex: number) => {
    const track = trackRef.current;
    const slides = getSlides();
    if (!track || !slides[targetDomIndex]) return;

    const currentDomIndex =
      pendingTargetRef.current !== null
        ? pendingTargetRef.current
        : getNearestDomIndex();

    if (targetDomIndex === currentDomIndex) return;

    if (slides.length >= 3) {
      updateParking(null, false);
    }

    pendingTargetRef.current = targetDomIndex;
    queuedDirectionRef.current = null;
    setActiveIndex(targetDomIndex);
    scrollToSlideElement(slides[targetDomIndex]);
  };

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    if (!CSS.supports("order: sibling-count()")) {
      track.style.setProperty("--children-count", String(track.children.length));
    }

    settledIndexRef.current = 0;
    updateParking(0, false);

    // Centrar limpiamente la primera tarjeta al montar para mostrar peek a ambos lados
    const firstSlide = track.children[0] as HTMLElement | undefined;
    if (firstSlide) {
      const trackRect = track.getBoundingClientRect();
      const slideRect = firstSlide.getBoundingClientRect();
      const delta =
        slideRect.left +
        slideRect.width / 2 -
        (trackRect.left + trackRect.width / 2);
      if (Math.abs(delta) > 0.5) {
        track.scrollBy({ left: delta, behavior: "instant" });
      }
    }

    const handleSettled = () => {
      if (
        pendingTargetRef.current !== null &&
        requestStartScrollRef.current !== null &&
        Math.abs(track.scrollLeft - requestStartScrollRef.current) < 1
      ) {
        const slides = getSlides();
        const targetSlide = slides[pendingTargetRef.current];
        if (targetSlide) {
          const trackRect = track.getBoundingClientRect();
          const slideRect = targetSlide.getBoundingClientRect();
          const remaining = Math.abs(
            slideRect.left +
              slideRect.width / 2 -
              (trackRect.left + trackRect.width / 2)
          );
          if (remaining > 2) return;
        }
      }

      const nearest = getNearestDomIndex();

      if (
        pendingTargetRef.current !== null &&
        pendingTargetRef.current !== nearest
      ) {
        return;
      }

      pendingTargetRef.current = null;
      requestStartScrollRef.current = null;

      setActiveIndex(nearest);

      const hasQueued = queuedDirectionRef.current !== null;
      updateParking(nearest, !hasQueued);

      if (nearest !== settledIndexRef.current) {
        settledIndexRef.current = nearest;
        setStatusMessage(
          `Diapositiva ${nearest + 1} de ${INFO_SLIDES.length}: ${INFO_SLIDES[nearest].title}`
        );
      }

      if (queuedDirectionRef.current !== null) {
        const dir = queuedDirectionRef.current;
        queuedDirectionRef.current = null;
        stepByDirection(dir);
      }
    };

    const supportsScrollEnd = "onscrollend" in window;

    const handleScroll = () => {
      if (pendingTargetRef.current === null) {
        if (rafIdRef.current === null) {
          rafIdRef.current = window.requestAnimationFrame(() => {
            rafIdRef.current = null;
            const nearest = getNearestDomIndex();
            setActiveIndex((prev) => (prev === nearest ? prev : nearest));
          });
        }
      }

      if (!supportsScrollEnd) {
        if (debounceTimerRef.current !== null) {
          window.clearTimeout(debounceTimerRef.current);
        }
        debounceTimerRef.current = window.setTimeout(() => {
          debounceTimerRef.current = null;
          handleSettled();
        }, 140);
      }
    };

    track.addEventListener("scroll", handleScroll, { passive: true });
    if (supportsScrollEnd) {
      track.addEventListener("scrollend", handleSettled);
    }

    return () => {
      track.removeEventListener("scroll", handleScroll);
      if (supportsScrollEnd) {
        track.removeEventListener("scrollend", handleSettled);
      }
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
      }
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
      clearUnlockRafs();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="info-band">
      <section
        className="info-carousel"
        aria-roledescription="carousel"
        aria-label="Información importante"
      >
        {/* Controles previos/siguientes antes del track en orden DOM */}
        <div className="info-controls-bar">
          <button
            type="button"
            className="benefits-arrow-btn"
            aria-label="Tarjeta informativa anterior"
            onClick={() => stepByDirection(-1)}
          >
            <svg
              viewBox="0 0 20 20"
              width="18"
              height="18"
              fill="none"
              aria-hidden="true"
              focusable="false"
            >
              <path
                d="M12.25 4.75L7 10L12.25 15.25"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>

          <nav
            className="benefits-markers"
            aria-label="Elegir tarjeta informativa"
          >
            {INFO_SLIDES.map((slide, index) => (
              <button
                key={slide.id}
                type="button"
                className="benefits-marker"
                aria-label={`Ir a la tarjeta ${index + 1}: ${slide.title}`}
                aria-current={activeIndex === index ? "true" : undefined}
                onClick={() => goToMarker(index)}
              />
            ))}
          </nav>

          <button
            type="button"
            className="benefits-arrow-btn"
            aria-label="Tarjeta informativa siguiente"
            onClick={() => stepByDirection(1)}
          >
            <svg
              viewBox="0 0 20 20"
              width="18"
              height="18"
              fill="none"
              aria-hidden="true"
              focusable="false"
            >
              <path
                d="M7.75 4.75L13 10L7.75 15.25"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>

        <div
          ref={trackRef}
          className="info-track"
          tabIndex={0}
          role="group"
          aria-label="Tarjetas informativas"
        >
          {INFO_SLIDES.map((slide, index) => (
            <div
              key={slide.id}
              className="info-slide"
              role="group"
              aria-roledescription="slide"
              aria-label={`${index + 1} de ${INFO_SLIDES.length}`}
            >
              <article className="info-card">
                <div className="info-card__copy">
                  <h2 className="info-card__title">{slide.title}</h2>
                  <p className="info-card__text">{slide.description}</p>
                  <Link href={slide.ctaHref} className="info-card__btn">
                    {slide.ctaLabel}
                  </Link>
                </div>

                <div className="info-card__media">
                  <img
                    className={`info-card__img info-card__img--${slide.image.variant}`}
                    src={slide.image.src}
                    alt={slide.image.alt}
                    loading="lazy"
                    decoding="async"
                  />
                </div>
              </article>
            </div>
          ))}
        </div>

        <p className="sr-only" role="status" aria-live="polite">
          {statusMessage}
        </p>
      </section>

      {/* Bloque "Regístrate y realiza tus pagos más rápido" sobre el mismo fondo #f0faff */}
      <section
        className="register-banner"
        id="registrate"
        aria-labelledby="register-banner-title"
      >
        <div className="register-banner__inner">
          <h2 className="register-banner__title" id="register-banner-title">
            Regístrate y realiza tus pagos más rápido
          </h2>
          <p className="register-banner__subtitle">
            Ten acceso a pagos recurrentes e historial de pagos
          </p>
          <div className="register-banner__actions">
            <Link href="/#registrate" className="register-banner__btn">
              Regístrate
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

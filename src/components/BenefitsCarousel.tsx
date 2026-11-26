"use client";

import { useEffect, useRef, useState } from "react";

interface BenefitSlide {
  id: string;
  subtitle: string;
  description: string;
  images: {
    main: { src: string; alt: string };
    topRight: { src: string; alt: string };
    bottomRight: { src: string; alt: string };
  };
}

const BENEFIT_SLIDES: BenefitSlide[] = [
  {
    id: "en-un-solo-lugar",
    subtitle: "En un sólo lugar",
    description:
      "Accede a más de 25 mil convenios públicos y privados para pago a nivel nacional 24 horas disponibles.",
    images: {
      main: {
        src: "/img/carrusel/slide-1-a.png",
        alt: "Persona realizando un pago en línea desde su celular con tarjeta",
      },
      topRight: {
        src: "/img/carrusel/slide-1-b.png",
        alt: "Clientes pagando en un restaurante con datáfono",
      },
      bottomRight: {
        src: "/img/carrusel/slide-1-c.png",
        alt: "Grupo de amigas pagando entradas y refrigerios con facilidad",
      },
    },
  },
  {
    id: "medios-de-pago-preferidos",
    subtitle: "Tus medios de pago preferidos",
    description:
      "Realiza tus pagos con tus cuentas bancarias, Tarjetas de Crédito de cualquier entidad financiera y PSE en un solo lugar sin costos adicionales y de forma segura.",
    images: {
      main: {
        src: "/img/carrusel/slide-2-a.png",
        alt: "Pasajera realizando un pago seguro desde su celular y portátil",
      },
      topRight: {
        src: "/img/carrusel/slide-2-b.png",
        alt: "Cliente pagando con su celular sin contacto en una barra",
      },
      bottomRight: {
        src: "/img/carrusel/slide-2-c.png",
        alt: "Usuaria mostrando su celular para pagar desde cualquier lugar",
      },
    },
  },
  {
    id: "gratis-disponible-y-seguro",
    subtitle: "Gratis, disponible y seguro",
    description:
      "Encuentra un servicio disponible las 24 horas, con procesos simples y seguros a 0 costo.",
    images: {
      main: {
        src: "/img/carrusel/slide-3-a.png",
        alt: "Usuaria sonriendo mientras paga con tarjeta desde su celular",
      },
      topRight: {
        src: "/img/carrusel/slide-3-b.png",
        alt: "Pago ágil con tarjeta en un comercio",
      },
      bottomRight: {
        src: "/img/carrusel/slide-3-c.png",
        alt: "Acercamiento de pago sin contacto en terminal",
      },
    },
  },
];

export default function BenefitsCarousel() {
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [statusMessage, setStatusMessage] = useState("");

  // Refs internas para sincronizar scroll nativo, parking CSS y clics rápidos sin drift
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

  const updateParking = (
    domIndex: number | null,
    lockOverflow: boolean
  ) => {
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

    // Si estamos viajando en orden DOM por un clic de marcador, guardar dirección y reproducir al asentarse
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

    // Restaurar orden DOM sin bloquear overflow para que el viaje por marcador siga el orden secuencial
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

    // Fallback de sibling-count() solo en navegadores sin soporte nativo
    if (!CSS.supports("order: sibling-count()")) {
      track.style.setProperty("--children-count", String(track.children.length));
    }

    // Sincronización inicial silenciosa (sin anunciar en role="status" al cargar la página)
    settledIndexRef.current = 0;
    updateParking(0, false);

    const handleSettled = () => {
      // Ignorar un settle que pertenezca a un scroll previo antes de que arranque el nuevo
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

      // Si otro scroll empezó hacia un target distinto, no cancelar el viaje en curso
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
          `Diapositiva ${nearest + 1} de ${BENEFIT_SLIDES.length}: ${BENEFIT_SLIDES[nearest].subtitle}`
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
    <section
      className="benefits-section"
      aria-roledescription="carousel"
      aria-label="Beneficios"
    >
      <div className="benefits-carousel">
        {/* Controles previos/siguientes antes del track en orden DOM */}
        <div className="benefits-controls-bar">
          <button
            type="button"
            className="benefits-arrow-btn"
            aria-label="Diapositiva anterior"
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

          <nav className="benefits-markers" aria-label="Elegir diapositiva">
            {BENEFIT_SLIDES.map((slide, index) => (
              <button
                key={slide.id}
                type="button"
                className="benefits-marker"
                aria-label={`Ir a la diapositiva ${index + 1}: ${slide.subtitle}`}
                aria-current={activeIndex === index ? "true" : undefined}
                onClick={() => goToMarker(index)}
              />
            ))}
          </nav>

          <button
            type="button"
            className="benefits-arrow-btn"
            aria-label="Diapositiva siguiente"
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
          className="benefits-track"
          tabIndex={0}
          role="group"
          aria-label="Diapositivas de beneficios"
        >
          {BENEFIT_SLIDES.map((slide, index) => (
            <div
              key={slide.id}
              className="benefits-slide"
              role="group"
              aria-roledescription="slide"
              aria-label={`${index + 1} de ${BENEFIT_SLIDES.length}`}
            >
              <div className="benefits-header">
                <h2 className="benefits-copy__heading">Beneficios</h2>

                <div className="color-dots" aria-hidden="true">
                  <span className="color-dots__dot color-dots__dot--navy" />
                  <span className="color-dots__dot color-dots__dot--red" />
                  <span className="color-dots__dot color-dots__dot--blue" />
                  <span className="color-dots__dot color-dots__dot--green" />
                </div>
              </div>

              <div className="benefits-collage">
                <div className="benefits-collage__left">
                  <img
                    className="benefits-collage__img benefits-collage__img--main"
                    src={slide.images.main.src}
                    alt={slide.images.main.alt}
                    width={258}
                    height={413}
                    loading={index === 0 ? "eager" : "lazy"}
                  />
                </div>
                <div className="benefits-collage__right">
                  <img
                    className="benefits-collage__img benefits-collage__img--top"
                    src={slide.images.topRight.src}
                    alt={slide.images.topRight.alt}
                    width={261}
                    height={210}
                    loading={index === 0 ? "eager" : "lazy"}
                  />
                  <img
                    className="benefits-collage__img benefits-collage__img--bottom"
                    src={slide.images.bottomRight.src}
                    alt={slide.images.bottomRight.alt}
                    width={166}
                    height={140}
                    loading={index === 0 ? "eager" : "lazy"}
                  />
                </div>
              </div>

              <div className="benefits-body">
                <h3 className="benefits-copy__subtitle">{slide.subtitle}</h3>
                <p className="benefits-copy__text">{slide.description}</p>
              </div>
            </div>
          ))}
        </div>

        <p className="sr-only" role="status" aria-live="polite">
          {statusMessage}
        </p>
      </div>
    </section>
  );
}

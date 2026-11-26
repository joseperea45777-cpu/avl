"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useId, useRef, useState } from "react";

interface SearchResult {
  idConv: string;
  name: string;
  category: string;
}

const ACCENT_GROUPS: Record<string, string> = {
  a: "[aáàäâAÁÀÄÂ]",
  e: "[eéèëêEÉÈËÊ]",
  i: "[iíìïîIÍÌÏÎ]",
  o: "[oóòöôOÓÒÖÔ]",
  u: "[uúùüûUÚÙÜÛ]",
  n: "[nñNÑ]",
};

function formatDisplayName(name: string): string {
  return name
    .toLowerCase()
    .replace(/(^|\s)([^\s])/g, (_, space: string, ch: string) => space + ch.toUpperCase());
}

function buildHighlightRegex(query: string): RegExp | null {
  const tokens = query
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (tokens.length === 0) return null;

  const uniqueTokens = Array.from(new Set(tokens)).sort(
    (a, b) => b.length - a.length
  );

  const parts = uniqueTokens.map((token) =>
    token
      .split("")
      .map(
        (ch) =>
          ACCENT_GROUPS[ch] ?? ch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
      )
      .join("")
  );

  try {
    return new RegExp(`(${parts.join("|")})`, "gi");
  } catch {
    return null;
  }
}

function HighlightedName({ name, query }: { name: string; query: string }) {
  const formatted = formatDisplayName(name);
  const regex = buildHighlightRegex(query);
  if (!regex) return <>{formatted}</>;

  const parts = formatted.split(regex);
  return (
    <>
      {parts.map((part, idx) =>
        idx % 2 === 1 ? (
          <span key={idx} className="home-search-highlight">
            {part}
          </span>
        ) : (
          <Fragment key={idx}>{part}</Fragment>
        )
      )}
    </>
  );
}

export default function HomeSearchBar() {
  const router = useRouter();
  const inputId = useId();
  const listId = useId();

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [total, setTotal] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setTotal(0);
      setIsOpen(false);
      setIsLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setIsLoading(true);
      try {
        const res = await fetch(
          `/api/convenios?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal }
        );
        if (!res.ok) return;
        const data = (await res.json()) as {
          total: number;
          results: SearchResult[];
        };
        setResults(data.results);
        setTotal(data.total);
        setIsOpen(true);
      } catch {
        // Ignorar abortos o errores transitorios
      } finally {
        setIsLoading(false);
      }
    }, 150);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
        setIsFocused(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (results.length > 0) {
      setIsOpen(false);
      router.push(`/pago/${encodeURIComponent(results[0].idConv)}`);
      return;
    }
    if (query.trim().length >= 2) {
      setIsOpen(true);
    }
  };

  const isLabelFloated = isFocused || query.length > 0;

  return (
    <section className="home-search-section" aria-labelledby="home-search-title">
      <div className="color-dots color-dots--compact" aria-hidden="true">
        <span className="color-dots__dot color-dots__dot--navy" />
        <span className="color-dots__dot color-dots__dot--red" />
        <span className="color-dots__dot color-dots__dot--blue" />
        <span className="color-dots__dot color-dots__dot--green" />
      </div>

      <form className="home-search-row" role="search" onSubmit={handleSubmit}>
        <h1 className="home-search-title" id="home-search-title">
          ¿Qué deseas pagar hoy?
        </h1>

        <div className="home-search-controls" ref={containerRef}>
          <div className="home-search-field-wrap">
            <div
              className={`home-search-pill${isOpen ? " is-open" : ""}${
                isLabelFloated ? " is-active" : ""
              }`}
            >
              <label
                className={`home-search-label${
                  isLabelFloated ? " is-floated" : ""
                }`}
                htmlFor={inputId}
              >
                Escribe el nombre del convenio
              </label>

              <svg
                className="home-search-pill__icon"
                viewBox="0 0 24 24"
                width="18"
                height="18"
                fill="none"
                aria-hidden="true"
                focusable="false"
              >
                <circle
                  cx="11"
                  cy="11"
                  r="6.75"
                  stroke="currentColor"
                  strokeWidth="1.6"
                />
                <path
                  d="M19.5 19.5L16 16"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>

              <input
                id={inputId}
                className="home-search-pill__input"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onFocus={() => {
                  setIsFocused(true);
                  if (query.trim().length >= 2) setIsOpen(true);
                }}
                onBlur={() => setIsFocused(false)}
                autoComplete="off"
                maxLength={80}
                aria-expanded={isOpen}
                aria-controls={isOpen ? listId : undefined}
              />
            </div>

            {isOpen && (
              <div className="home-search-dropdown" id={listId}>
                <div className="home-search-dropdown__divider" aria-hidden="true" />

                {isLoading ? (
                  <p className="home-search-dropdown__status">
                    Buscando convenios...
                  </p>
                ) : results.length === 0 ? (
                  <p className="home-search-dropdown__status">
                    No se encontraron convenios para &ldquo;{query.trim()}&rdquo;
                  </p>
                ) : (
                  <>
                    <ul className="home-search-dropdown__list">
                      {results.map((item) => (
                        <li key={item.idConv}>
                          <button
                            type="button"
                            className="home-search-dropdown__item"
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => {
                              setQuery(formatDisplayName(item.name));
                              setIsOpen(false);
                              router.push(`/pago/${encodeURIComponent(item.idConv)}`);
                            }}
                          >
                            <HighlightedName name={item.name} query={query} />
                          </button>
                        </li>
                      ))}
                    </ul>

                    {total > 20 && (
                      <div className="home-search-dropdown__footer">
                        <span
                          className="home-search-dropdown__alert-icon"
                          aria-hidden="true"
                        >
                          !
                        </span>
                        <p className="home-search-dropdown__alert-text">
                          Existen más de 20 resultados, te sugerimos detallar tu
                          búsqueda. Si quieres ver la lista completa da clic{" "}
                          <Link
                            href="/que-puedo-pagar"
                            className="home-search-dropdown__all"
                            onClick={() => setIsOpen(false)}
                          >
                            AQUÍ
                          </Link>
                        </p>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>

          <button className="btn-search-desktop" type="submit">
            Buscar
          </button>

          <button
            className="btn-search-mobile"
            type="submit"
            aria-label="Buscar convenio"
          >
            <svg
              viewBox="0 0 24 24"
              width="20"
              height="20"
              fill="none"
              aria-hidden="true"
              focusable="false"
            >
              <circle
                cx="11"
                cy="11"
                r="6.5"
                stroke="currentColor"
                strokeWidth="2.2"
              />
              <path
                d="M19.5 19.5L15.8 15.8"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
      </form>
    </section>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { COLOMBIA_DEPARTMENTS } from "@/data/categories";
import type { CategoryPageResult } from "@/lib/convenios";

interface CategoryExplorerProps {
  slug: string;
  categoryLabel: string;
  initialData: CategoryPageResult;
}

const STOP_WORDS = new Set([
  "DE",
  "DEL",
  "LA",
  "LAS",
  "EL",
  "LOS",
  "Y",
  "E",
  "EN",
  "POR",
  "PARA",
  "CON",
]);

function getInitials(name: string): string {
  const clean = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9\s]/g, " ")
    .trim()
    .toUpperCase();

  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length === 0) return "CV";

  const significant = words.filter((w, i) => i === 0 || !STOP_WORDS.has(w));
  if (significant.length >= 2) {
    return `${significant[0][0]}${significant[1][0]}`;
  }
  return significant[0].slice(0, 2);
}

function ConvenioLogo({ logo, name }: { logo: string; name: string }) {
  const isDefaultUrl =
    !logo || logo.toLowerCase().includes("agreement-default");
  const [failed, setFailed] = useState(isDefaultUrl);

  useEffect(() => {
    setFailed(!logo || logo.toLowerCase().includes("agreement-default"));
  }, [logo]);

  if (failed) {
    return (
      <div className="agreement-logo-fallback" aria-hidden="true">
        {getInitials(name)}
      </div>
    );
  }

  return (
    <img
      className="agreement-logo-img"
      src={logo}
      alt=""
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  );
}

function buildPageList(current: number, total: number): Array<number | "ellipsis"> {
  if (total <= 5) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }

  const pages: Array<number | "ellipsis"> = [1];

  if (current > 3) {
    pages.push("ellipsis");
  }

  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);

  for (let p = start; p <= end; p++) {
    pages.push(p);
  }

  if (current < total - 2) {
    pages.push("ellipsis");
  }

  pages.push(total);
  return pages;
}

export default function CategoryExplorer({
  slug,
  categoryLabel,
  initialData,
}: CategoryExplorerProps) {
  const searchId = useId();
  const deptId = useId();
  const limitId = useId();

  const [data, setData] = useState<CategoryPageResult>(initialData);
  const [query, setQuery] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [department, setDepartment] = useState("");
  const [limit, setLimit] = useState<number>(initialData.limit);
  const [page, setPage] = useState<number>(initialData.page);
  const [isLoading, setIsLoading] = useState(false);

  const isFirstRender = useRef(true);
  const gridTopRef = useRef<HTMLDivElement>(null);

  const fetchPage = async (
    nextPage: number,
    nextLimit: number,
    nextQuery: string,
    nextDept: string,
    signal?: AbortSignal
  ) => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(nextPage),
        limit: String(nextLimit),
      });
      if (nextQuery.trim()) params.set("q", nextQuery.trim());
      if (nextDept) params.set("dept", nextDept);

      const res = await fetch(
        `/api/categoria/${encodeURIComponent(slug)}?${params.toString()}`,
        { signal }
      );
      if (!res.ok) return;
      const payload = (await res.json()) as CategoryPageResult;
      setData(payload);
    } catch {
      // Ignorar abortos de peticiones previas
    } finally {
      setIsLoading(false);
    }
  };

  // Búsqueda en vivo con debounce ligero al escribir
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setAppliedQuery(query);
      setPage(1);
      fetchPage(1, limit, query, department, controller.signal);
    }, 220);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAppliedQuery(query);
    setPage(1);
    fetchPage(1, limit, query, department);
  };

  const handleDepartmentChange = (nextDept: string) => {
    setDepartment(nextDept);
    setPage(1);
    fetchPage(1, limit, query, nextDept);
  };

  const handleLimitChange = (nextLimit: number) => {
    setLimit(nextLimit);
    setPage(1);
    fetchPage(1, nextLimit, appliedQuery, department);
  };

  const handlePageChange = (nextPage: number) => {
    if (nextPage < 1 || nextPage > data.totalPages || nextPage === page) return;
    setPage(nextPage);
    fetchPage(nextPage, limit, appliedQuery, department);
    gridTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const shownUpTo =
    data.total === 0
      ? 0
      : Math.min(data.page * data.limit, data.total);

  const pageNumbers = buildPageList(data.page, data.totalPages);

  return (
    <section
      className="cat-explorer"
      aria-label={`Convenios de ${categoryLabel}`}
      ref={gridTopRef}
    >
      {/* Fila de búsqueda y filtros */}
      <search>
        <form className="cat-filter-bar" onSubmit={handleSubmit}>
          <div className="cat-search-box">
            <svg
              className="cat-search-box__icon"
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
            <label htmlFor={searchId} className="sr-only">
              Escribe el nombre o código del convenio
            </label>
            <input
              id={searchId}
              name="q"
              type="search"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              value={query}
              placeholder="Escribe el nombre o código del convenio"
              className="cat-search-box__input"
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div className="cat-filter-actions">
            <div className="cat-select-wrap cat-select-wrap--dept">
              <label htmlFor={deptId} className="cat-select-float-label">
                Departamento
              </label>
              <select
                id={deptId}
                name="dept"
                value={department}
                className="cat-select"
                onChange={(e) => handleDepartmentChange(e.target.value)}
              >
                <option value="">Seleccionar</option>
                {COLOMBIA_DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
              <svg
                className="cat-select-chevron"
                viewBox="0 0 20 20"
                width="16"
                height="16"
                fill="none"
                aria-hidden="true"
                focusable="false"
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

            <button type="submit" className="cat-search-btn">
              Buscar
            </button>
          </div>
        </form>
      </search>

      {/* Fila Mostrar + Contador */}
      <div className="cat-toolbar">
        <div className="cat-select-wrap cat-select-wrap--show">
          <label htmlFor={limitId} className="cat-select-float-label">
            Mostrar
          </label>
          <select
            id={limitId}
            name="limit"
            value={limit}
            className="cat-select cat-select--compact"
            onChange={(e) => handleLimitChange(Number(e.target.value))}
          >
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={40}>40</option>
            <option value={80}>80</option>
          </select>
          <svg
            className="cat-select-chevron"
            viewBox="0 0 20 20"
            width="14"
            height="14"
            fill="none"
            aria-hidden="true"
            focusable="false"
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

        <p className="cat-results-count" role="status" aria-live="polite">
          {shownUpTo.toLocaleString("es-CO")} de{" "}
          {data.total.toLocaleString("es-CO")} resultados
        </p>
      </div>

      {/* Grilla de tarjetas de convenios */}
      {data.items.length === 0 ? (
        <div className="cat-empty-state">
          <p className="cat-empty-state__title">
            No encontramos convenios con ese filtro en {categoryLabel}.
          </p>
          {(query || department) && (
            <button
              type="button"
              className="cat-empty-state__reset"
              onClick={() => {
                setQuery("");
                setAppliedQuery("");
                setDepartment("");
                setPage(1);
                fetchPage(1, limit, "", "");
              }}
            >
              Limpiar filtros
            </button>
          )}
        </div>
      ) : (
        <div
          className={`cat-agreements-grid${isLoading ? " is-loading" : ""}`}
        >
          {data.items.map((item) => (
            <article key={item.idConv} className="agreement-card">
              <div className="agreement-card__top">
                <ConvenioLogo logo={item.logo} name={item.name} />
              </div>

              <div className="agreement-card__bottom">
                <h2 className="agreement-card__title">
                  <Link
                    href={`/pago/${encodeURIComponent(item.idConv)}`}
                    className="agreement-card__primary-link"
                  >
                    {item.name.toUpperCase()}
                  </Link>
                </h2>
              </div>

              <div className="agreement-card__hover" aria-hidden="true">
                <span className="agreement-card__pill agreement-card__pill--primary">
                  Pagar
                </span>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Paginación circular marina */}
      {data.totalPages > 1 && (
        <nav className="cat-pagination" aria-label="Paginación de convenios">
          <button
            type="button"
            className="cat-page-control"
            aria-label="Página anterior"
            disabled={data.page <= 1}
            onClick={() => handlePageChange(data.page - 1)}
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

          <div className="cat-page-numbers">
            {pageNumbers.map((entry, idx) =>
              entry === "ellipsis" ? (
                <span
                  key={`ellipsis-${idx}`}
                  className="cat-page-ellipsis"
                  aria-hidden="true"
                >
                  …
                </span>
              ) : (
                <button
                  key={entry}
                  type="button"
                  className={`cat-page-number${
                    entry === data.page ? " is-active" : ""
                  }`}
                  aria-current={entry === data.page ? "page" : undefined}
                  aria-label={`Ir a la página ${entry}`}
                  onClick={() => handlePageChange(entry)}
                >
                  {entry}
                </button>
              )
            )}
          </div>

          <button
            type="button"
            className="cat-page-control"
            aria-label="Página siguiente"
            disabled={data.page >= data.totalPages}
            onClick={() => handlePageChange(data.page + 1)}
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
        </nav>
      )}
    </section>
  );
}

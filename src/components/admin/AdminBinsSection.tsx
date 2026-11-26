"use client";

import { useId, useRef } from "react";
import type { BinCatalogStats, CardBinRecord } from "@/types/gateway";

interface AdminBinsSectionProps {
  binStats: BinCatalogStats;
  binsList: CardBinRecord[];
  binsTotalFiltered: number;
  binPage: number;
  binQuery: string;
  binTypeFilter: string;
  binSourceFilter: string;
  isLoadingBins: boolean;
  isSavingBin: boolean;
  binFormCode: string;
  binFormBrand: string;
  binFormType: "DEBIT" | "CREDIT" | "PREPAID";
  binFormIssuer: string;
  binFormCategory: string;
  binFormCountry: string;
  onBinQueryChange: (val: string) => void;
  onBinTypeFilterChange: (val: string) => void;
  onBinSourceFilterChange: (val: string) => void;
  onBinFormChange: (patch: {
    code?: string;
    brand?: string;
    type?: "DEBIT" | "CREDIT" | "PREPAID";
    issuer?: string;
    category?: string;
    country?: string;
  }) => void;
  onFetchBins: (overrides?: {
    q?: string;
    type?: string;
    source?: string;
    page?: number;
  }) => void;
  onSaveBin: (event: React.FormEvent<HTMLFormElement>) => void;
  onDeleteBin: (bin: string) => void;
  onEditBin: (record: CardBinRecord) => void;
}

export default function AdminBinsSection({
  binStats,
  binsList,
  binsTotalFiltered,
  binPage,
  binQuery,
  binTypeFilter,
  binSourceFilter,
  isLoadingBins,
  isSavingBin,
  binFormCode,
  binFormBrand,
  binFormType,
  binFormIssuer,
  binFormCategory,
  binFormCountry,
  onBinQueryChange,
  onBinTypeFilterChange,
  onBinSourceFilterChange,
  onBinFormChange,
  onFetchBins,
  onSaveBin,
  onDeleteBin,
  onEditBin,
}: AdminBinsSectionProps) {
  const uid = useId().replace(/:/g, "");
  const binsCaptionId = `adm-bins-caption-${uid}`;
  const detailsRef = useRef<HTMLDetailsElement>(null);

  const handleStartEdit = (record: CardBinRecord) => {
    onEditBin(record);
    if (detailsRef.current) {
      detailsRef.current.open = true;
      detailsRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  };

  return (
    <div className="adm-stack">
      {/* Estadísticas compactas */}
      <div className="adm-bin-stats-strip">
        <div className="adm-bin-stat-pill">
          <span className="adm-bin-stat-pill__label">Total BINs</span>
          <strong>{binStats.total.toLocaleString("es-CO")}</strong>
        </div>
        <div className="adm-bin-stat-pill adm-bin-stat-pill--debit">
          <span className="adm-bin-stat-pill__label">Débito</span>
          <strong>{binStats.debit.toLocaleString("es-CO")}</strong>
        </div>
        <div className="adm-bin-stat-pill adm-bin-stat-pill--credit">
          <span className="adm-bin-stat-pill__label">Crédito</span>
          <strong>{binStats.credit.toLocaleString("es-CO")}</strong>
        </div>
        <div className="adm-bin-stat-pill">
          <span className="adm-bin-stat-pill__label">Base Colombia</span>
          <strong>{binStats.localSeed.toLocaleString("es-CO")}</strong>
        </div>
        <div className="adm-bin-stat-pill">
          <span className="adm-bin-stat-pill__label">Auto-aprendidos</span>
          <strong>{binStats.externalLearned.toLocaleString("es-CO")}</strong>
        </div>
        <div className="adm-bin-stat-pill">
          <span className="adm-bin-stat-pill__label">Manuales</span>
          <strong>{binStats.adminManual.toLocaleString("es-CO")}</strong>
        </div>
      </div>

      {/* Formulario secundario colapsable (<details> nativo conforme a content-first-noise-reduction) */}
      <details ref={detailsRef} className="adm-disclosure">
        <summary className="adm-disclosure__summary">
          <span>+ Agregar o corregir un BIN manualmente</span>
          <span className="adm-disclosure__hint">
            {binFormCode ? `Editando ${binFormCode}` : "6 a 8 dígitos · prioridad máxima"}
          </span>
        </summary>

        <form
          className="adm-disclosure__body"
          method="POST"
          action="/api/admin/bins"
          onSubmit={onSaveBin}
        >
          <p className="gw-hint" style={{ margin: 0 }}>
            Los BINs guardados manualmente siempre prevalecen sobre la base
            inicial y los registros auto-aprendidos.
          </p>

          <div className="adm-bin-form-grid">
            <div className="gw-field">
              <label htmlFor={`bin-code-${uid}`} className="gw-label">
                BIN (6 a 8 dígitos) *
              </label>
              <input
                id={`bin-code-${uid}`}
                type="text"
                inputMode="numeric"
                maxLength={8}
                required
                className="gw-input"
                placeholder="Ej. 402530"
                value={binFormCode}
                onChange={(e) =>
                  onBinFormChange({
                    code: e.target.value.replace(/\D/g, "").slice(0, 8),
                  })
                }
              />
            </div>

            <div className="gw-field">
              <label htmlFor={`bin-brand-${uid}`} className="gw-label">
                Franquicia
              </label>
              <div className="gw-input-wrap">
                <select
                  id={`bin-brand-${uid}`}
                  className="gw-input gw-select"
                  value={binFormBrand}
                  onChange={(e) => onBinFormChange({ brand: e.target.value })}
                >
                  <option value="VISA">VISA</option>
                  <option value="MASTERCARD">MASTERCARD</option>
                  <option value="AMEX">AMEX</option>
                  <option value="DINERS">DINERS</option>
                  <option value="DISCOVER">DISCOVER</option>
                </select>
                <svg
                  className="gw-select-chevron"
                  viewBox="0 0 20 20"
                  width="18"
                  height="18"
                  fill="none"
                  aria-hidden="true"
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
            </div>

            <div className="gw-field">
              <label htmlFor={`bin-type-${uid}`} className="gw-label">
                Tipo *
              </label>
              <div className="gw-input-wrap">
                <select
                  id={`bin-type-${uid}`}
                  className="gw-input gw-select"
                  value={binFormType}
                  onChange={(e) =>
                    onBinFormChange({
                      type: e.target.value as "DEBIT" | "CREDIT" | "PREPAID",
                    })
                  }
                >
                  <option value="DEBIT">Débito</option>
                  <option value="CREDIT">Crédito</option>
                  <option value="PREPAID">Prepago</option>
                </select>
                <svg
                  className="gw-select-chevron"
                  viewBox="0 0 20 20"
                  width="18"
                  height="18"
                  fill="none"
                  aria-hidden="true"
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
            </div>

            <div className="gw-field">
              <label htmlFor={`bin-issuer-${uid}`} className="gw-label">
                Banco emisor
              </label>
              <input
                id={`bin-issuer-${uid}`}
                type="text"
                className="gw-input"
                placeholder="Ej. BANCOLOMBIA, NU COLOMBIA, NEQUI"
                value={binFormIssuer}
                onChange={(e) => onBinFormChange({ issuer: e.target.value })}
              />
            </div>

            <div className="gw-field">
              <label htmlFor={`bin-cat-${uid}`} className="gw-label">
                Categoría (opcional)
              </label>
              <input
                id={`bin-cat-${uid}`}
                type="text"
                className="gw-input"
                placeholder="Ej. CLASSIC, PLATINUM, GOLD"
                value={binFormCategory}
                onChange={(e) => onBinFormChange({ category: e.target.value })}
              />
            </div>

            <div className="gw-field">
              <label htmlFor={`bin-country-${uid}`} className="gw-label">
                País (ISO-2)
              </label>
              <input
                id={`bin-country-${uid}`}
                type="text"
                maxLength={2}
                className="gw-input"
                placeholder="CO"
                value={binFormCountry}
                onChange={(e) =>
                  onBinFormChange({
                    country: e.target.value.toUpperCase().slice(0, 2),
                  })
                }
              />
            </div>
          </div>

          <div className="adm-filters__actions">
            <button
              type="submit"
              className="gw-btn-primary"
              disabled={isSavingBin}
            >
              {isSavingBin ? "Guardando BIN..." : "Guardar BIN"}
            </button>
          </div>
        </form>
      </details>

      {/* Buscador y Tabla principal de BINs */}
      <section className="adm-card" aria-labelledby={binsCaptionId}>
        <search>
          <form
            className="adm-filters"
            onSubmit={(e) => {
              e.preventDefault();
              onFetchBins({ page: 1 });
            }}
          >
            <div className="gw-field">
              <label htmlFor={`bq-${uid}`} className="gw-label">
                Buscar BIN, banco o franquicia
              </label>
              <input
                id={`bq-${uid}`}
                type="search"
                className="gw-input"
                placeholder="Ej. 244000, BANCOLOMBIA, DAVIVIENDA..."
                value={binQuery}
                onChange={(e) => onBinQueryChange(e.target.value)}
              />
            </div>

            <div className="gw-field">
              <label htmlFor={`bt-${uid}`} className="gw-label">
                Tipo
              </label>
              <div className="gw-input-wrap">
                <select
                  id={`bt-${uid}`}
                  className="gw-input gw-select"
                  value={binTypeFilter}
                  onChange={(e) => {
                    onBinTypeFilterChange(e.target.value);
                    onFetchBins({ type: e.target.value, page: 1 });
                  }}
                >
                  <option value="ALL">Todos</option>
                  <option value="DEBIT">Débito</option>
                  <option value="CREDIT">Crédito</option>
                  <option value="PREPAID">Prepago</option>
                </select>
                <svg
                  className="gw-select-chevron"
                  viewBox="0 0 20 20"
                  width="18"
                  height="18"
                  fill="none"
                  aria-hidden="true"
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
            </div>

            <div className="gw-field">
              <label htmlFor={`bs-${uid}`} className="gw-label">
                Origen
              </label>
              <div className="gw-input-wrap">
                <select
                  id={`bs-${uid}`}
                  className="gw-input gw-select"
                  value={binSourceFilter}
                  onChange={(e) => {
                    onBinSourceFilterChange(e.target.value);
                    onFetchBins({ source: e.target.value, page: 1 });
                  }}
                >
                  <option value="ALL">Todos</option>
                  <option value="local_seed">Base Colombia</option>
                  <option value="external_learned">Auto-aprendidos</option>
                  <option value="admin_manual">Manuales</option>
                </select>
                <svg
                  className="gw-select-chevron"
                  viewBox="0 0 20 20"
                  width="18"
                  height="18"
                  fill="none"
                  aria-hidden="true"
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
            </div>

            <div className="adm-filters__actions">
              <button
                type="submit"
                className="gw-btn-primary"
                disabled={isLoadingBins}
              >
                {isLoadingBins ? "Buscando..." : "Buscar"}
              </button>
            </div>
          </form>
        </search>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby={binsCaptionId}
          className="adm-table-wrapper adm-table-wrapper--tall"
        >
          <table className="adm-table adm-table--bins">
            <caption id={binsCaptionId}>
              Base propia de BINs en Neon ({binsTotalFiltered} resultados ·
              página {binPage} de {Math.max(1, Math.ceil(binsTotalFiltered / 30))}
              )
            </caption>
            <thead>
              <tr>
                <th scope="col">BIN</th>
                <th scope="col">Franquicia</th>
                <th scope="col">Tipo</th>
                <th scope="col">Banco emisor</th>
                <th scope="col">País / Origen</th>
                <th scope="col">Consultas</th>
                <th scope="col">Acción</th>
              </tr>
            </thead>
            <tbody>
              {binsList.length === 0 ? (
                <tr>
                  <td colSpan={7} className="adm-empty">
                    No hay BINs que coincidan con el filtro actual.
                  </td>
                </tr>
              ) : (
                binsList.map((row) => (
                  <tr key={row.bin}>
                    <th scope="row">
                      <code className="adm-mono">{row.bin}</code>
                    </th>
                    <td>
                      <strong>{row.brand}</strong>
                      {row.category && (
                        <span className="adm-cell-sub">{row.category}</span>
                      )}
                    </td>
                    <td>
                      <span
                        className={`adm-bin-badge adm-bin-badge--${
                          row.cardType || "UNKNOWN"
                        }`}
                      >
                        {row.cardType === "DEBIT"
                          ? "Débito"
                          : row.cardType === "CREDIT"
                            ? "Crédito"
                            : row.cardType === "PREPAID"
                              ? "Prepago"
                              : "Sin tipo"}
                      </span>
                    </td>
                    <td>{row.issuer || "—"}</td>
                    <td>
                      <strong>{row.countryCode || "—"}</strong>
                      <span className="adm-cell-sub">
                        {row.source === "admin_manual"
                          ? "Manual"
                          : row.source === "external_learned"
                            ? "Auto-aprendido"
                            : "Base Colombia"}
                      </span>
                    </td>
                    <td>{row.hitCount}</td>
                    <td>
                      <div className="adm-row-actions">
                        <button
                          type="button"
                          className="gw-btn-mini"
                          onClick={() => handleStartEdit(row)}
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          className="adm-btn-reject"
                          disabled={isSavingBin}
                          onClick={() => onDeleteBin(row.bin)}
                        >
                          Eliminar
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {binsTotalFiltered > 30 && (
          <div className="adm-pagination">
            <button
              type="button"
              className="gw-btn-outline"
              disabled={binPage <= 1 || isLoadingBins}
              onClick={() => onFetchBins({ page: binPage - 1 })}
            >
              ← Anterior
            </button>
            <span className="gw-hint">
              Mostrando {(binPage - 1) * 30 + 1}–
              {Math.min(binPage * 30, binsTotalFiltered)} de {binsTotalFiltered}
            </span>
            <button
              type="button"
              className="gw-btn-outline"
              disabled={binPage * 30 >= binsTotalFiltered || isLoadingBins}
              onClick={() => onFetchBins({ page: binPage + 1 })}
            >
              Siguiente →
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

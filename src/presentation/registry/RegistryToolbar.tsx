import type { RegistrySort } from "./registry-utils";

export interface RegistryFacet {
  label: string;
  active: boolean;
  onClick: () => void;
}

export function RegistryToolbar({
  id,
  query,
  onQueryChange,
  status,
  statusOptions,
  onStatusChange,
  sort,
  onSortChange,
  facets,
  total,
  shown,
  onReset,
  active
}: {
  id: string;
  query: string;
  onQueryChange: (value: string) => void;
  status: string;
  statusOptions: readonly { value: string; label: string }[];
  onStatusChange: (value: string) => void;
  sort: RegistrySort;
  onSortChange: (value: RegistrySort) => void;
  facets: readonly RegistryFacet[];
  total: number;
  shown: number;
  onReset: () => void;
  active: boolean;
}) {
  return (
    <section className="ledger-toolbar" aria-label="Registry search and filters">
      <div className="ledger-toolbar__top">
        <label className="field ledger-toolbar__search" htmlFor={`${id}-search`}>
          <span>Search register</span>
          <input
            id={`${id}-search`}
            type="search"
            value={query}
            onChange={event => onQueryChange(event.target.value)}
            placeholder="Filter by name, supplier, or reference…"
          />
        </label>

        <div className="ledger-toolbar__controls">
          <label className="field" htmlFor={`${id}-status`}>
            <span>Status</span>
            <select id={`${id}-status`} value={status} onChange={event => onStatusChange(event.target.value)}>
              {statusOptions.map(option => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </label>

          <label className="field" htmlFor={`${id}-sort`}>
            <span>Sort order</span>
            <select id={`${id}-sort`} value={sort} onChange={event => onSortChange(event.target.value as RegistrySort)}>
              <option value="name-asc">Name (A–Z)</option>
              <option value="name-desc">Name (Z–A)</option>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="status">Status</option>
            </select>
          </label>

          {active && (
            <button type="button" className="btn btn--quiet btn--sm" onClick={onReset}>
              Reset filters
            </button>
          )}
        </div>
      </div>

      <div className="ledger-toolbar__facets">
        <div className="ledger-facet-group" role="group" aria-label="Quick status filters">
          {facets.map(facet => (
            <button
              key={facet.label}
              type="button"
              className={`ledger-facet ${facet.active ? "ledger-facet--active" : ""}`}
              aria-pressed={facet.active}
              onClick={facet.onClick}
            >
              {facet.label}
            </button>
          ))}
        </div>
        <span className="ledger-toolbar__summary">
          Showing {shown} of {total} {total === 1 ? "record" : "records"}
        </span>
      </div>
    </section>
  );
}

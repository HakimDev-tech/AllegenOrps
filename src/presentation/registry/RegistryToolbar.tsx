import type { RegistrySort } from "./registry-utils";

export interface RegistryFilterOption {
  value: string;
  label: string;
}

export interface RegistryFacetControl {
  key: string;
  label: string;
  value: string;
  options: RegistryFilterOption[];
  onChange: (value: string) => void;
}

const SORT_OPTIONS: RegistryFilterOption[] = [
  { value: "name-asc", label: "Name A–Z" },
  { value: "name-desc", label: "Name Z–A" },
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "status", label: "Status" }
];

export function RegistryToolbar({
  id,
  query,
  onQueryChange,
  status,
  statusOptions,
  onStatusChange,
  sort,
  onSortChange,
  facets = [],
  total,
  shown,
  onReset,
  active
}: {
  id: string;
  query: string;
  onQueryChange: (value: string) => void;
  status: string;
  statusOptions: RegistryFilterOption[];
  onStatusChange: (value: string) => void;
  sort: RegistrySort;
  onSortChange: (value: RegistrySort) => void;
  facets?: RegistryFacetControl[];
  total: number;
  shown: number;
  onReset: () => void;
  active: boolean;
}) {
  return <section className="registry-toolbar" aria-label="Search, filter and sort records">
    <div className="registry-toolbar__controls">
      <label className="registry-control registry-control--search" htmlFor={id + "-search"}>
        <span>Search records</span>
        <input id={id + "-search"} type="search" value={query} onChange={event => onQueryChange(event.target.value)} placeholder="Search by name or details…" />
      </label>
      <label className="registry-control" htmlFor={id + "-status"}>
        <span>Status</span>
        <select id={id + "-status"} value={status} onChange={event => onStatusChange(event.target.value)}>
          {statusOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </label>
      {facets.map(facet => <label className="registry-control" htmlFor={id + "-" + facet.key} key={facet.key}>
        <span>{facet.label}</span>
        <select id={id + "-" + facet.key} value={facet.value} onChange={event => facet.onChange(event.target.value)}>
          {facet.options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </label>)}
      <label className="registry-control" htmlFor={id + "-sort"}>
        <span>Sort by</span>
        <select id={id + "-sort"} value={sort} onChange={event => onSortChange(event.target.value as RegistrySort)}>
          {SORT_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </label>
    </div>
    <div className="registry-toolbar__summary">
      <span><strong>{shown}</strong> of <strong>{total}</strong> current records</span>
      {active && <button type="button" className="button button--quiet" onClick={onReset}>Clear filters</button>}
    </div>
  </section>;
}

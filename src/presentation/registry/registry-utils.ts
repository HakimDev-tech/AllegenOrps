export type RegistrySort = "name-asc" | "name-desc" | "newest" | "oldest" | "status";

export interface RegistryFilterConfig<T> {
  query: string;
  status: string;
  facets?: Readonly<Record<string, string>>;
  sort: RegistrySort;
  getStatus: (record: T) => string;
  getFacets?: (record: T) => Readonly<Record<string, string>>;
  getSearchText: (record: T) => string;
  getName: (record: T) => string;
  getDate: (record: T) => string;
}

const collator = new Intl.Collator("en-GB", { sensitivity: "base", numeric: true });

export function filterRegistryRecords<T>(
  records: readonly T[],
  config: RegistryFilterConfig<T>
): T[] {
  const query = config.query.trim().toLocaleLowerCase("en-GB");
  const entries = records.map((record, index) => ({ record, index }));

  return entries
    .filter(({ record }) => {
      if (config.status !== "ALL" && config.getStatus(record) !== config.status) return false;

      const recordFacets = config.getFacets?.(record) ?? {};
      for (const [key, selected] of Object.entries(config.facets ?? {})) {
        if (selected !== "ALL" && recordFacets[key] !== selected) return false;
      }

      return !query || config.getSearchText(record).toLocaleLowerCase("en-GB").includes(query);
    })
    .sort((left, right) => {
      const a = left.record;
      const b = right.record;
      let comparison = 0;

      switch (config.sort) {
        case "name-desc":
          comparison = collator.compare(config.getName(b), config.getName(a));
          break;
        case "newest":
          comparison = config.getDate(b).localeCompare(config.getDate(a));
          break;
        case "oldest":
          comparison = config.getDate(a).localeCompare(config.getDate(b));
          break;
        case "status":
          comparison = collator.compare(config.getStatus(a), config.getStatus(b));
          break;
        case "name-asc":
        default:
          comparison = collator.compare(config.getName(a), config.getName(b));
          break;
      }

      if (comparison !== 0) return comparison;
      const nameComparison = collator.compare(config.getName(a), config.getName(b));
      return nameComparison || left.index - right.index;
    })
    .map(({ record }) => record);
}

import { describe, expect, it } from "vitest";
import { filterRegistryRecords, type RegistrySort } from "../../src/presentation/registry/registry-utils";

interface RecordItem {
  name: string;
  status: string;
  supplier: string;
  stage: string;
  createdAt: string;
  description: string;
}

const records: RecordItem[] = [
  { name: "Wholemeal flour", status: "VERIFIED", supplier: "Mill Co", stage: "STORAGE", createdAt: "2026-12-01T10:00:00.000Z", description: "Wheat flour specification" },
  { name: "Almond flour", status: "UNVERIFIED", supplier: "Nut House", stage: "PREPARATION", createdAt: "2026-12-03T10:00:00.000Z", description: "Ground almonds" },
  { name: "White flour", status: "VERIFIED", supplier: "Mill Co", stage: "PREPARATION", createdAt: "2026-12-02T10:00:00.000Z", description: "Refined wheat flour" },
  { name: "Shared mixer", status: "REVIEW_REQUIRED", supplier: "UNSPECIFIED", stage: "PREPARATION", createdAt: "2026-12-04T10:00:00.000Z", description: "Shared equipment scenario" }
];

function run(config: Partial<{
  query: string;
  status: string;
  facets: Readonly<Record<string, string>>;
  sort: RegistrySort;
}> = {}) {
  return filterRegistryRecords(records, {
    query: config.query ?? "",
    status: config.status ?? "ALL",
    facets: config.facets ?? {},
    sort: config.sort ?? "name-asc",
    getStatus: item => item.status,
    getFacets: item => ({ supplier: item.supplier, stage: item.stage }),
    getSearchText: item => [item.name, item.description, item.supplier].join(" "),
    getName: item => item.name,
    getDate: item => item.createdAt
  });
}

describe("registry filtering and sorting", () => {
  it("returns all records sorted by name by default", () => {
    expect(run().map(item => item.name)).toEqual(["Almond flour", "Shared mixer", "White flour", "Wholemeal flour"]);
  });

  it("searches across record names and detail fields without case sensitivity", () => {
    expect(run({ query: "WHEAT" }).map(item => item.name)).toEqual(["White flour", "Wholemeal flour"]);
  });

  it("combines status and multiple business facets", () => {
    expect(run({ status: "VERIFIED", facets: { supplier: "Mill Co", stage: "PREPARATION" } }).map(item => item.name)).toEqual(["White flour"]);
  });

  it("sorts by newest and oldest dates deterministically", () => {
    expect(run({ sort: "newest" })[0].name).toBe("Shared mixer");
    expect(run({ sort: "oldest" })[0].name).toBe("Wholemeal flour");
  });

  it("sorts by status with a name tie-breaker", () => {
    expect(run({ sort: "status" }).map(item => item.name)).toEqual(["Almond flour", "Shared mixer", "White flour", "Wholemeal flour"]);
  });

  it("returns an empty result when the combined filters do not match", () => {
    expect(run({ query: "flour", status: "REVIEW_REQUIRED", facets: { supplier: "Mill Co" } })).toEqual([]);
  });

  it("does not mutate the input array", () => {
    const original = records.map(item => item.name);
    run({ sort: "newest" });
    expect(records.map(item => item.name)).toEqual(original);
  });
});

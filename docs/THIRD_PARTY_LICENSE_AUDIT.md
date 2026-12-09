# Third-party licence inventory — preliminary

**Inventory date:** 9 December 2026  
**Scope:** installed dependency packages under `node_modules/.pnpm` after `pnpm install --frozen-lockfile` on the proprietary-licensing branch. This includes development and test dependencies as well as runtime dependencies.

## Result

A metadata scan found 96 unique installed package/version pairs:
- MIT: 84
- Apache-2.0: 4
- ISC: 6
- BSD-3-Clause: 1
- CC-BY-4.0: 1
- Unknown/missing package licence metadata: 0

This is a preliminary package-metadata inventory, not a completed legal audit. The repository-level provenance review on 9 December 2026 confirmed that the inventory does not include actual licence/NOTICE text collection, a production-only dependency trace, or a final shipped notices bundle. The scanner reads each installed package's `package.json` licence field. It does not prove that the metadata is accurate, inspect every transitive distribution artifact, or establish whether all required copyright and attribution notices are included in the shipped bundle.

## Non-MIT licences requiring notice review

| Package | Version | Declared licence |
|---|---:|---|
| baseline-browser-mapping | 2.11.41 | Apache-2.0 |
| expect-type | 1.4.0 | Apache-2.0 |
| fake-indexeddb | 6.2.9 | Apache-2.0 |
| typescript | 5.8.3 | Apache-2.0 |
| caniuse-lite | 1.0.30001829 | CC-BY-4.0 |
| electron-to-chromium | 1.5.497 | ISC |
| lru-cache | 5.1.1 | ISC |
| picocolors | 1.1.1 | ISC |
| semver | 6.3.2 | ISC |
| siginfo | 2.0.0 | ISC |
| yallist | 3.1.1 | ISC |
| source-map-js | 1.2.2 | BSD-3-Clause |

The remaining 84 installed package/version pairs declare MIT. Exact package names and versions are present in the installed lockfile-resolved dependency tree at the time of this scan; rerun the inventory whenever the lockfile changes.

## Required before commercial distribution

1. Re-run the inventory against the exact production-only dependency tree and final packaged artefacts.
2. Inspect each package's actual licence file and copyright/NOTICE material; do not rely only on the `package.json` SPDX string.
3. Include required third-party licence and attribution texts with the commercial distribution, including Apache-2.0, CC-BY-4.0, ISC and BSD-3-Clause obligations.
4. Check fonts, icons, illustrations, screenshots, copied code, generated assets, browser APIs and build artefacts separately.
5. Confirm that no GPL/AGPL or other reciprocal/copyleft component has been introduced and assess any unusual licence terms.
6. Have the final notice bundle reviewed before paid release.

## Production dependency distinction\n\nThe current `package.json` declares `react`, `react-dom` and `zod` as runtime dependencies. `@types/react`, `@types/react-dom`, `@vitejs/plugin-react`, `fake-indexeddb`, `typescript`, `vite` and `vitest` are development/test dependencies. This direct-dependency classification does not replace analysis of transitive packages actually included in the production bundle.\n\nThe detailed repository review and limitations are recorded in [PROVENANCE_AUDIT.md](PROVENANCE_AUDIT.md).\n\n## Important distinction

The proprietary AllergenOps licence applies only to code and assets owned by the licensor. It does not relicense dependencies or remove rights granted by third-party licences. The proprietary EULA must expressly preserve those third-party rights.

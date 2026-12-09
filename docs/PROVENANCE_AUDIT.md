# AllergenOps — provenance and third-party rights audit

**Audit date:** 9 December 2026  
**Repository:** `HakimDev-tech/AllegenOrps`  
**Reviewed branch:** `feat/14-4-proprietary-licensing`  
**PR:** #15 — open, draft, unmerged  
**Audit type:** repository-level technical review; not legal advice, a forensic originality analysis, or proof of ownership.

## 1. Executive conclusion

**Result: project ownership declaration recorded; third-party, historical-licence and platform/legal compliance checks remain open.**

The Git author identity discrepancy is resolved by the owner's self-declaration that both identities belong to the same person. Repository metadata also associates the GitHub noreply identity with the repository owner account (GitHub user ID 217803801). This is useful corroboration, but does not prove ownership of every source file or asset.

The owner confirms that the application's code, interface, icon and project resources were produced specifically for AllergenOps under the owner's architecture, design decisions and direction. The owner declares these project-created materials as assets of the project, subject to applicable law and the rights of third-party components. No external icon pack or source was identified for `public/allergenops-icon.svg`.

The dependency inventory is useful but remains metadata-based. Actual licence texts and notices have not been collected into a distribution bundle, and the exact production dependency tree has not been separately audited.

**Critical licensing finding:** the repository is public; the default `main` branch and PR #15's base branch `feat/14-2-distribution-readiness` still contain the MIT licence. PR #15's head branch replaces it with a prospective proprietary notice, but that branch and its source remain publicly readable. The corrected proprietary notice now explicitly acknowledges public source accessibility and no longer calls it confidential.

The owner's project-asset declaration is recorded. It does not override third-party licences, historical MIT permissions, applicable law or marketplace requirements. The proprietary release remains blocked until those independent obligations are addressed.

## 2. Scope and method

Reviewed through GitHub repository metadata and file/commit APIs:
- repository visibility, owner identity and default branch;
- repository branch list (17 branches at the time of inspection);
- repository fork/network metadata (zero forks and zero network forks reported);
- releases endpoint (empty list);
- Git tags/refs endpoint (not conclusively enumerable in this inspection);
- PR #15 state, base/head branches and changed-file diff;
- `package.json`, `pnpm-lock.yaml`, `.gitignore`, `README.md`, `vite.config.ts`;
- `public/allergenops-icon.svg` and `public/manifest.webmanifest`;
- existing `CHAIN_OF_TITLE_AUDIT.md` and `THIRD_PARTY_LICENSE_AUDIT.md`;
- code-search results for SVG, raster image extensions, font files/imports, external URLs, embedded data URLs and licence markers;
- available commit metadata for package/lockfile-related commits.

A full local Git clone could not be completed in this audit environment because outbound DNS/network access to github.com was unavailable. GitHub code search indexes the default branch, not the PR head branch. Therefore, search results are not a complete file-system or full-history scan of the reviewed feature branch. Exact branch files listed above were fetched directly. This limitation is material and must remain visible in any compliance statement.

## 3. Authorship and chain of title

### Observed identities

The earlier repository-history inspection recorded:
- `Abdelhakim K.` / `217803801+HakimDev-tech@users.noreply.github.com`: 460 commits;
- `Hakim` / `abdelhakimkoumad@gmail.com`: 2 commits.

**Owner declaration, 9 December 2026:** the owner confirms both identities belong to the same person. The two commits attributed to the second identity were reported as package metadata and lockfile changes.

Repository metadata identifies the owner as `HakimDev-tech`, GitHub user ID `217803801`; the numeric ID matches the numeric portion of the noreply address. This corroborates account association, not the legal identity or authorship of every change.

### Owner's project-asset declaration

The owner states that the codebase, interface, icon and other resources were created specifically for AllergenOps as part of the project, with the owner acting as architect and directing the product and implementation. The owner claims these project-created materials as project assets. This declaration is the project's recorded ownership position; it does not extend to third-party packages, copied material, external data or components governed by separate licences. Any independently identified third-party contribution must be handled under its applicable licence or written assignment.

## 4. Asset and source provenance

### Observed assets

The reviewed public assets include:
- `public/allergenops-icon.svg`: a 461-byte SVG composed of basic geometric primitives (rounded rectangle, outlined warning triangle, exclamation mark and baseline), using flat fills/strokes. No author, source, licence, attribution or creation record is embedded.
- `public/manifest.webmanifest`: references that SVG as the application icon; it does not introduce a separate image asset.

The indexed source search returned no obvious `.woff`, `.ttf`, `.png` or `.webp` assets, no `@import`/Google Fonts reference, and no obvious embedded `data:image` resource. Search results are not a complete file inventory; this is a negative search result, not proof that no such asset exists anywhere in the branch or build output.

The external URLs found in indexed documentation point to UK Food Standards Agency guidance; a test fixture uses `https://invalid` as a deliberately invalid example. No remote image/font dependency was identified in the searches performed.

### Assessment

The icon is recorded as a project-created asset under the owner's architecture and direction, and is included in the owner's project-asset declaration. The technical review found no embedded author/source/licence metadata or external asset reference in the SVG. This classification does not establish trademark clearance or eliminate the need to respect third-party rights. Remaining action: perform a complete branch and build-output asset inventory before release, including hidden files, screenshots, favicons, fonts and embedded assets.

## 5. Dependency and licence review

### Direct dependencies in package.json

Runtime:
- `react`
- `react-dom`
- `zod`

Development/test:
- `@types/react`
- `@types/react-dom`
- `@vitejs/plugin-react`
- `fake-indexeddb`
- `typescript`
- `vite`
- `vitest`

The lockfile is pnpm lockfile v9 and pins the resolved dependency graph. The existing metadata inventory reports 96 unique package/version pairs: 84 MIT, 4 Apache-2.0, 6 ISC, 1 BSD-3-Clause and 1 CC-BY-4.0, with no missing `package.json` licence fields in that scan.

### Non-MIT packages requiring notice review

The existing inventory identifies:
- Apache-2.0: `baseline-browser-mapping`, `expect-type`, `fake-indexeddb`, `typescript`;
- CC-BY-4.0: `caniuse-lite`;
- ISC: `electron-to-chromium`, `lru-cache`, `picocolors`, `semver`, `siginfo`, `yallist`;
- BSD-3-Clause: `source-map-js`.

Some listed packages are development/test tooling and may not ship in the production bundle. That must be determined from a production build and dependency trace rather than assumed.

### What remains incomplete

The metadata field is not the licence text. This review did not retrieve and compare every package's actual `LICENSE`, `NOTICE`, copyright header or bundled distribution file. The production-only dependency graph and final packaged artefacts were not available for inspection. No consolidated third-party notices file was generated.

Before paid distribution:
1. Re-run a reproducible licence scanner against the exact lockfile and production bundle.
2. Collect the actual licence and NOTICE texts for every shipped component.
3. Check Apache-2.0 notice/attribution requirements and CC-BY-4.0 attribution requirements; retain ISC/BSD/MIT notices as required.
4. Confirm no additional fonts, icons, source maps, bundled browser data or generated artefacts carry separate terms.
5. Produce and ship a third-party notices bundle and have it reviewed.
6. Re-run the audit whenever dependencies or the lockfile change.

## 6. Historical MIT grant and repository visibility

Verified repository state at audit time:
- repository visibility: **public**;
- default branch: `main`;
- `main:LICENSE`: MIT;
- PR #15 base `feat/14-2-distribution-readiness:LICENSE`: MIT;
- PR #15 head `feat/14-4-proprietary-licensing:LICENSE`: prospective proprietary notice;
- PR #15: open, draft, unmerged.

The old MIT notice grants broad permissions to recipients of copies distributed under it, subject to its terms. A later proprietary notice cannot retroactively withdraw those grants. Historical commits remain publicly accessible. Further, the proprietary transition branch itself is public while the repository is public; replacing the licence text does not make the source confidential.

This review confirmed the following public GitHub metadata at the time of inspection:
- forks: 0;
- network forks: 0;
- published releases: none returned by the releases endpoint;
- tags: not conclusively enumerated because the tags/refs endpoint was unavailable.

These observations do not prove that no one has cloned, downloaded, mirrored, archived or otherwise received the source. No complete list of external forks, mirrors, downloaded copies, preview recipients or third-party redistributions could be established. Their existence/absence remains **NOT VERIFIED**.

### Practical consequence

The commercially defensible path is prospective: keep the historical MIT grant intact, identify which future code/assets are actually owned and not already subject to third-party grants, then distribute future proprietary builds without publishing their proprietary source. Whether any specific future binary contains MIT-licensed code and what restrictions can validly apply to that binary requires legal review; do not assume the new notice makes all existing code exclusive.

## 7. Findings register

| ID | Finding | Status | Severity |
|---|---|---|---|
| P-01 | Two Git author identities | Owner-confirmed same person; self-declaration | Resolved with caveat |
| P-02 | Project source and design assets | Owner declares project-created materials as AllergenOps project assets; third-party exceptions remain subject to their licences | Owner declaration recorded; exceptions audit open |
| P-03 | SVG icon provenance | Project-created asset included in owner's project-asset declaration; no external source identified | Recorded; trademark/third-party checks remain |
| P-04 | Other visual/font assets | No obvious matches in indexed search; full branch/build inventory incomplete | Open |
| P-05 | Dependency metadata inventory | 96 package/version pairs; metadata only | Partial |
| P-06 | Actual third-party licence/NOTICE texts | Not collected into release bundle | Blocker |
| P-07 | Production-only dependency tree | Not separately audited | Open |
| P-08 | Historical MIT copies/grants | MIT on main and PR base; past recipients not enumerated | Material legal issue |
| P-09 | Repository/source confidentiality | Public repository and public feature branch | Blocker for source secrecy |
| P-10 | Forks/releases/tags/external copies | Zero forks and no releases reported; tags and external copies not verified | Partially verified |
| P-11 | Proprietary notice wording | Public accessibility is now stated accurately; notice still requires legal review | Review required |
| P-12 | Legal chain-of-title opinion | Not obtained | Blocker |

## 8. Release decision

**NOT YET CLEARED for paid proprietary distribution.** The owner’s project-asset declaration is recorded; remaining release blockers concern third-party obligations, historical MIT grants, seller/platform eligibility, product terms and applicable legal/regulatory requirements.

The following must be completed before a commercial release:
- [x] Owner declaration recorded: code, interface, icon and project resources were created specifically for AllergenOps under the owner's architecture and direction and are claimed as project assets, subject to third-party rights and applicable law.
- [ ] Complete contributor/history and source scan to identify any third-party exceptions.
- [ ] Complete branch/build asset inventory is produced.
- [ ] Production-only dependency inventory and third-party notice bundle are completed.
- [ ] Full contributor/PR history and external archives/distributions are reviewed; tags must be enumerated.
- [ ] Legal advice addresses the historical MIT grant and future proprietary binary/source strategy.
- [ ] Public repository/source exposure is addressed. Any visibility change requires explicit owner authorization.
- [ ] The proprietary notice and EULA are legally reviewed.
- [ ] No paid build is distributed until all above gates and applicable regulatory, seller/platform, customer-terms and support gates pass. Market validation and operator pilots are scheduled as a later post-completion phase, not as a prerequisite to finishing the current build/documentation work.

**No repository visibility change, PR merge, production deployment, payment activation or paid distribution was performed as part of this audit.**

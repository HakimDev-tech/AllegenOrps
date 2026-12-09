# Intellectual-property chain-of-title review — preliminary

**Review date:** 9 December 2026  
**Status:** technical repository inspection only; not a legal opinion or proof of ownership. See the detailed [PROVENANCE_AUDIT.md](PROVENANCE_AUDIT.md) for scope, findings and release gates.

## 1. Repository and authorship observations

The inspected Git history contains two distinct author identity strings:

| Git author name | Git author email | Observed commits |
|---|---|---:|
| Abdelhakim K. | 217803801+HakimDev-tech@users.noreply.github.com | 460 |
| Hakim | abdelhakimkoumad@gmail.com | 2 |

The first identity uses the repository owner's GitHub noreply address. The second identity is a separate email address and name in Git metadata. **Owner confirmation received on 9 December 2026:** the repository owner states that both identities belong to the same person. The two commits under the second identity change package metadata and the dependency lockfile. This resolves the identity discrepancy as an owner self-declaration; Git metadata and this confirmation are not independent legal proof of ownership or authorship. The underlying code, asset provenance and third-party rights still require review.

The current copyright notice says “Abdelhakim K.” This is not a complete legal seller identity. Use the correct legal name and legal form in the final EULA and notices after confirming them with counsel.

## 2. Repository content observations

The application source is primarily original TypeScript/TSX, CSS, HTML, JSON and Markdown. The inspected public/src tree contains one SVG app icon and no obvious bundled font files. No external font import or remote image URL was found in the basic marker scan.

This is not proof that every source fragment, icon, visual design, text, test fixture or generated file is original. The owner stated on 9 December 2026 that ChatGPT generated `public/allergenops-icon.svg` at the owner's request. Record this as an owner declaration, not independent proof of originality, exclusivity or legal ownership. Inspect each remaining file's provenance, including copied snippets, templates, AI-generated assets, external examples and contributions made outside Git.

## 3. Dependency inventory

The preliminary installed dependency metadata scan is recorded in [THIRD_PARTY_LICENSE_AUDIT.md](THIRD_PARTY_LICENSE_AUDIT.md). It identified 96 installed package/version pairs with declared licence metadata and no missing licence fields.

That scan is not a final notice bundle. The actual licence texts, copyright notices, attribution conditions and production-only dependency tree remain to be inspected.

## 4. Historical MIT distribution

The repository previously carried an MIT licence and is publicly accessible. Replacing the current branch's LICENSE file does not revoke rights granted to anyone who received an MIT-licensed copy. Historical commits remain accessible in Git history. The current transition must be prospective and must not be represented as making historical MIT code exclusive. At the time of the 9 December 2026 review, the default `main` branch and PR #15 base branch still carried MIT, while the PR head carried a prospective proprietary notice. The repository and PR branch were both publicly accessible.

Before a paid release, determine:
- which versions, archives and preview builds were distributed while MIT was present;
- whether any external forks, mirrors, downloads or copies exist;
- whether any contributor or contractor supplied code/assets under a separate agreement;
- whether the planned commercial product includes code already distributed under MIT and what that means for exclusivity.

## 5. Required owner confirmations

- [x] Owner confirmed on 9 December 2026 that both Git author identities above belong to the same person (self-declaration; not independent legal proof).
- [ ] Confirm that the named copyright holder owns all original application code and visual assets, or has written assignments/licences from all other contributors.
- [x] Owner declaration recorded: ChatGPT generated `public/allergenops-icon.svg` at the owner's request. [ ] Preserve the generation record if available and review originality/exclusivity and applicable terms; [ ] confirm provenance and commercial-use rights for every other visual/text asset.
- [ ] Confirm no code was copied from projects with incompatible licences.
- [x] GitHub repository metadata reports zero forks and zero network forks; the releases endpoint returned an empty list on 9 December 2026.
- [ ] Tags could not be conclusively enumerated: the Git tags/refs endpoint was unavailable during this inspection. External mirrors, archives, downloads and prior customer/evaluator distributions also remain unverified.
- [ ] Decide whether the repository will become private before any future proprietary source is pushed. A proprietary licence notice does not hide a public repository.
- [ ] Obtain legal advice on the effect of prior MIT distributions and the planned prospective proprietary model.

## 6. Additional audit findings

- The owner confirmed both Git author identities refer to the same person; this is a self-declaration, not independent proof.
- The owner states ChatGPT generated the SVG app icon at the owner's request. This declaration is recorded, but independent originality/exclusivity and applicable terms remain to be reviewed.
- Search of the indexed default-branch source found no obvious bundled WOFF/TTF/PNG/WebP assets, remote font imports or embedded image data URLs. This is not a complete branch/build inventory.
- The dependency scan remains metadata-only; actual licence and NOTICE texts and the production-only dependency tree have not been audited.
- The proprietary notice no longer describes the source as “confidential”; the repository and branch remain publicly accessible.
- GitHub metadata reports zero forks and no published releases at audit time. Tags and external distributions remain unverified.

## 7. Commercial release decision

Do not make a claim of exclusive ownership or distribute a paid proprietary build until the outstanding chain-of-title items are confirmed and documented. Preserve historical MIT notices and all third-party rights.

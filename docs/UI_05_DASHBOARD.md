# UI-05 — Operational dashboard

## Objective
Replace the generic five-card overview with an evidence-led operational control room. The dashboard surfaces current record counts, outstanding human review workload, and recently created current revisions.

## Scope
- Reorganise the overview presentation only.
- Keep all displayed values derived from the existing current-revision collections and pending-work selectors in `App.tsx`.
- Link each register/workload row to its existing destination.
- Preserve the distinction between ingredient verification, recipe approval and cross-contact review.
- Use explicit wording that review is a human responsibility; a zero queue is not a food-safety certification.

## Implementation
- `src/App.tsx`: replace the OverviewPage presentation; no domain, application, repository, persistence, calculation, export or workflow code changed.
- `src/presentation/overview.css`: dashboard-specific responsive layout and visual treatment.
- Dashboard sections: workspace status, register snapshot, human control points, recent records.
- Responsive breakpoints: 900px and 650px; reduced-motion and forced-colours accommodations included.

## Data semantics
- Ingredient count, recipe count and cross-contact count use the current latest revision per aggregate.
- Pending counts reuse the existing pending selectors from the application shell.
- Approved, verified and active counts are status filters over current revisions only.
- Recent records are sorted by `createdAt` and limited to six; the table reports creation date, not last modification date.
- The review total is the sum of the three existing pending buckets. It is not a new workflow state.

## Validation
- Source-level review required after implementation.
- Run the repository's typecheck, lint and production build scripts before merge.
- Manual checks still required at desktop, tablet and narrow mobile widths, plus keyboard navigation, screen reader semantics and forced-colours mode.
- No hosted deployment is required for this phase; the repository will be made private as part of the owner's release plan.

## Explicit non-goals
- No new database fields or queries.
- No new alerts, notifications, workflow transitions or review actions.
- No fabricated activity feed or operational metrics.
- No claim of compliance, certification or absence of allergen risk.

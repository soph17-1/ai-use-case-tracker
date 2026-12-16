---
version: 1
slug: "src-features-workspaces-managerdashboardpage-jsx"
primary_target: "src/features/workspaces/ManagerDashboardPage.jsx"
related_targets: []
---

# Manager Dashboard surface brief

- **Scope:** New manager-only dashboard route at `/manager/dashboard`, extending the established AI Use-Case Tracker workspace.
- **Mode:** Operate.
- **Audience and job:** An authenticated manager reviews complete weekly savings and AI adoption summaries from authorized use-case records.
- **Proof:** The four assignment-defined metrics, calculated from a fresh, complete manager-authorized dataset.
- **Constraints:** Preserve existing authentication, role guards, RLS, Manager Review, and manager employee-workspace behavior. No new dependencies or fabricated/live fixture data.
- **Direction:** Inherit the light warm-neutral workspace and restrained status palette. Use a report-like hierarchy, numeric summaries, and restrained CSS bars with accessible table equivalents.

## Direction contract

**THESIS:** Give managers one dependable weekly report that distinguishes savings already in use from broader submitted adoption; avoid a uniform grid of interchangeable metric cards.

**OWN-WORLD:** Inherit the canvas, surface, ink, oxide accent, focus, typography, and spacing tokens in `DESIGN.md`. Use aligned numbers, fine rules, compact tables, and restrained horizontal bars; no gradients, decorative panels, or color-only meaning.

**STORY:** Managers first see weekly hours saved by use cases in use, then can compare all-status counts, department hours, and tool counts. Each heading names scope and unit; empty, loading, error, and genuine zero states remain distinct.

**FIRST VIEWPORT:** Workspace navigation remains above a centered dashboard report. Place the page title and one concise explanation first, followed by the in-use weekly-hours summary; present the three all-status breakdowns below as labeled report sections. On narrow screens, stack sections and keep numeric summaries beside their labels.

**FORM:** `seed: none (pinned)` — “Prefer restrained CSS-based horizontal bars and accessible numeric summaries without chart dependencies.”

**FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"

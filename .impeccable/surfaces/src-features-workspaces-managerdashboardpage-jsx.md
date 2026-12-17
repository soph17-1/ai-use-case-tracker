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
- **Proof:** The four specified dashboard metrics, calculated from a fresh, complete manager-authorized dataset.
- **Constraints:** Preserve existing authentication, role guards, RLS, Manager Review, and manager employee-workspace behavior. No new dependencies or fabricated/live fixture data.
- **Direction:** Build the approved Modern Warm SaaS dashboard from Image 2: ivory canvas, white report surfaces, terracotta and sage accents, compact persistent sidebar, KPI row, status donut, then department and tool comparisons.

## Direction contract

**THESIS:** Make weekly AI adoption legible at a glance by putting savings, status distribution, department impact, and tool usage in one carefully ordered report; avoid a generic grid of interchangeable cards.

**OWN-WORLD:** Use warm ivory `#F7F5F0`, near-white surfaces, dark ink, muted terracotta, and sage. Use Inter/system sans throughout, 12–16px panel corners, thin warm borders, tabular numerals, a four-status donut, and text-backed bar comparisons; no gradients or color-only meaning.

**STORY:** Managers first see weekly hours saved by use cases in use, then can compare all-status counts, department hours, and tool counts. Each heading names scope and unit; empty, loading, error, and genuine zero states remain distinct.

**FIRST VIEWPORT:** At 1440px, a 250px desktop sidebar frames a fluid report with title and subtitle, two equal KPI panels, then a wide status panel with an accessible donut and legend; department-hours and AI-tool bars follow in two columns. At 820px navigation becomes a compact top workspace header; at 390px everything stacks, with the legend and numeric labels retained.

**FORM:** `seed: none (pinned)` — “Use Image 2 as the primary visual reference. I want the actual application to closely resemble its visual style, component treatment, typography, spacing, colors, and hierarchy.”

**FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"

---
version: 1
slug: "src-features-workspaces-managerworkspacepage-jsx"
primary_target: "src/features/workspaces/ManagerWorkspacePage.jsx"
related_targets: ["src/features/manager-review/ManagerReviewList.jsx"]
---

# Manager Review surface brief

- **Scope:** Manager-only review workspace at `/manager`, inheriting the approved AI Use-Case Tracker Modern Warm SaaS world.
- **Mode:** Operate.
- **Audience and job:** A manager scans employee use cases, narrows current results, and reviews a selected use case without losing unsaved feedback.
- **Proof:** All returned records remain reachable through client-side pages; visible status counts and record ranges derive from the returned filtered result set.
- **Constraints:** Preserve the existing manager RPC, filters, review save handler, drafts, stale-response protection, role boundaries, sidebar, Dashboard, and database. Use mock fixtures only for tests; no new dependencies.
- **Direction:** Match the approved desktop reference with a compact header, four status summaries, a rounded white list surface, compact filters, a 10-row page, and a persistent review panel. Adapt to a compact tablet table with stacked detail and mobile expandable records.

## Direction contract

**THESIS:** Keep the whole review loop in one workspace: managers scan the current result set on the left and edit the selected record on the right, without sending them into a modal or a separate page.

**OWN-WORLD:** Inherit the approved ivory `#F7F5F0` canvas, white panels, `#E5DFD5` borders, Inter/system sans, dark terracotta actions, sage support, warm status badges, and 12–16px panel radii. Use compact row typography, aligned tabular hours, subtle separators, and visible focus; no gradients or extra decoration.

**STORY:** Managers see status totals for the active result set, filter records, select a row, inspect its problem and metadata, edit status and feedback, and save. All 16 mocked records remain reachable across client-side pages; changing page or closing the panel retains drafts by record ID.

**FIRST VIEWPORT:** At 1440px, keep the shared sidebar, title and subtitle, four status cards, and a two-column review surface with filters and the 10-row list on the left and the selected record panel on the right. At 820px, use a compact table above the selected panel. At 390px, show title, author, status, and hours in each expandable record, with details and controls inside.

**FORM:** `seed: none (pinned)` — “Use this screenshot as the primary visual reference for the Manager Review redesign. Match its layout, rounded cards, typography, color palette, status badges, filters, and review panel as closely as possible.”

**FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"

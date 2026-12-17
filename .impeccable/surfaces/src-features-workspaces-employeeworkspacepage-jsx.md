---
version: 1
slug: "src-features-workspaces-employeeworkspacepage-jsx"
primary_target: "src/features/workspaces/EmployeeWorkspacePage.jsx"
related_targets: ["src/features/use-cases/UseCaseList.jsx", "src/features/use-cases/UseCaseForm.jsx", "src/features/workspaces/WorkspaceLayout.jsx"]
---

# Employee Workspace surface brief

- **Scope:** Employee use-case workspace at \`/employee\`, plus the specifically approved removal of the GitHub link from the shared authenticated sidebar.
- **Mode:** Operate.
- **Audience and job:** Employees record their own workplace AI use cases, maintain those records, and read manager-provided status and feedback.
- **Proof:** The list shows only the signed-in employee's records newest first; create, edit, delete, validation, read-only review fields, loading, empty, and error states remain correct.
- **Constraints:** Preserve authentication, ownership checks, Supabase service calls, status/comment protections, default \`Idea\` behavior, dashboard, review page, and all other sidebar elements. No schema, RLS, service, business-logic, dependency, or live-database changes. Keep the global GitHub footer and destination unchanged.
- **Direction:** Closely follow the supplied Employee Workspace image within the approved Modern Warm SaaS system: ivory canvas, white rounded list/form surfaces, thin warm borders, terracotta actions, sage status accents, aligned hours, and a concise table. Keep mobile records expandable and the form non-modal.

## Direction contract

**THESIS:** Let employees scan their current use cases and open a nearby form without leaving the list, while keeping status and manager feedback visible but read-only.

**OWN-WORLD:** Inherit the approved \`#F7F5F0\` canvas, white surfaces, \`#E5DFD5\` borders, Inter/system sans, \`#8B4534\` primary actions, terracotta active states, sage status cues, and 12–16px panel radii. Preserve the brand mark and existing component tokens; use no gradients or additional dependencies.

**STORY:** Employees see their own newest-first records, open Add or Edit, correct inline validation, save without losing drafts on failure, or cancel. Status and manager feedback remain read-only. The global GitHub footer remains available while the sidebar account and navigation stay intact.

**FIRST VIEWPORT:** At 1440px, place the page title, subtitle, and Add action above a white list surface. When Add or Edit is active, place the form beside the list; when closed, let the list use the available width. At 820px, keep rows readable and stack an active form below the list. At 390px, show title, tool, hours, and status first in expandable records; put remaining details and actions inside. The form uses one column and receives focus when opened.

**FORM:** \`seed: none (pinned)\` — “Use the attached Employee Workspace desktop reference as the desired visual direction.”

**FINISH:** "unreviewed and undocumented is unfinished; verify the mocked CRUD states and responsive screenshots, complete Impeccable finish review, and update DESIGN.md without changing other approved pages"

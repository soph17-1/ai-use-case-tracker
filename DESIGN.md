# Design System

## Design Intent

Create a modern warm SaaS workspace that pairs the warmth of the product's existing identity with the structure and polish of a professional operations tool.

The product should feel clear and dependable, with a warm and encouraging voice. Use an ivory canvas, clean near-white surfaces, terracotta actions, and sage supporting cues. Strong alignment and restrained surfaces should make employee and manager tasks easy to scan without feeling cramped.

Use a light theme only. Preserve the existing product behavior, authentication architecture, route behavior, database logic, and documented product scope.

## Colors

Use a restrained warm-neutral foundation with terracotta for primary actions and active navigation. Use sage for supporting accents and the `In use` status. Keep color purposeful: hierarchy, actions, focus, and status. Avoid gradients, glow, large decorative color fields, and color used only as decoration.

| Token | HEX | Use |
|---|---|---|
| `--color-canvas` | `#F7F5F0` | Warm ivory application background |
| `--color-surface` | `#FFFFFF` | Clean near-white cards, navigation, and content surfaces |
| `--color-surface-raised` | `#FFFFFF` | Form controls and raised content |
| `--color-surface-subtle` | `#F1EEE8` | Quiet grouped areas and neutral status backgrounds |
| `--color-ink` | `#292E2B` | Primary text and headings |
| `--color-ink-muted` | `#545A50` | Supporting text and secondary labels |
| `--color-border-strong` | `#827B70` | Input outlines, table rules, and important boundaries |
| `--color-border-soft` | `#E5DFD5` | Card edges and quiet separators |
| `--color-accent` | `#8B4534` | Primary actions and selected navigation |
| `--color-accent-hover` | `#713728` | Hover and pressed action state |
| `--color-accent-soft` | `#A45D45` | Mark, chart bars, and decorative visualization only |
| `--color-active-nav` | `#F1E5DE` | Soft terracotta selected-route surface |
| `--color-on-accent` | `#FFFFFF` | Text/icons on accent-filled controls |
| `--color-sage` | `#365746` | Supporting accent, KPI emphasis, and `In use` status foreground |
| `--color-sage-surface` | `#E4ECE6` | Quiet sage status and supporting surface |
| `--color-avatar-surface` | `#DEE8E0` | Account initials avatar surface |
| `--color-chart-track` | `#F0EDE7` | Neutral SVG donut and bar tracks |
| `--color-status-idea` | `#B1AA9B` | Idea segment marker |
| `--color-status-testing` | `#C6A05A` | Testing segment marker |
| `--color-status-in-use` | `#567363` | In-use segment and department bars |
| `--color-status-rejected` | `#A45D45` | Rejected segment marker |
| `--color-focus` | `#185A52` | Keyboard focus indicator |
| `--color-error` | `#762E22` | Error text and important destructive actions |
| `--color-error-surface` | `#F0DCD6` | Error and destructive confirmation surface |

Contrast checks for core text and state pairs:

- Primary ink on canvas: **12.68:1**
- Muted ink on canvas: **6.52:1**
- Accent text on near-white surface: **7.00:1**
- White text on accent: **7.00:1**
- Sage text on sage surface: **6.69:1**
- Focus color on near-white surface: **8.01:1**
- Strong border on canvas: **3.84:1**

Contrast values use the WCAG relative-luminance formula. Recheck final rendered combinations whenever tokens or surface colors change.

### Status colors

Every status badge must include its visible text label. Color is a supporting cue, never the only way to identify status.

| Status | Foreground | Background | Text/background contrast |
|---|---|---|---:|
| `Idea` | `#46453F` | `#F1EEE8` | 8.31:1 |
| `Testing` | `#59400A` | `#F4E4BC` | 7.71:1 |
| `In use` | `#365746` | `#E4ECE6` | 6.69:1 |
| `Rejected` | `#762E22` | `#F0DCD6` | 7.29:1 |

## Typography

Use the existing Inter/system sans-serif stack throughout the interface. Keep the established stack and system fallbacks; do not add font downloads or dependencies.

- **Interface text and headings:** `Inter, ui-sans-serif, system-ui, sans-serif`.
- Use tabular numerals for hours and dashboard values where supported.
- Proposed sizes: page title 32 px desktop / 28 px mobile; section heading 22–24 px; body 16 px; table and supporting text 14–16 px. Do not use tiny uppercase text for essential labels.

## Spacing and Layout

Use a 4 px base spacing unit:

`4, 8, 12, 16, 20, 24, 32, 40, 48 px`

- Keep the information density compact while preserving clear grouping and readable line-height.
- Use a persistent desktop sidebar with clear active-route treatment. At widths of 900 px and below, move to compact top navigation that keeps all available role-specific routes visible and keyboard accessible.
- At phone widths, let navigation links wrap into a compact grid; keep account name, role, and sign-out reachable without a menu drawer.
- Suggested desktop content maximum: 1440 px, with 24 px page gutters. Use 16 px gutters on narrow screens.
- Keep forms single-column and constrain their maximum width to approximately 640 px.
- Let review tables use the available desktop width. Separate major sections through alignment, spacing, and rules rather than floating card stacks.
- Table rows should be compact but readable, with a proposed minimum height of 48 px.

### Shape and elevation tokens

Use the shared CSS tokens so controls and surfaces stay consistent:

| Token | Value | Use |
|---|---:|---|
| `--radius-control` | `6px` | Buttons, inputs, and navigation links |
| `--radius-badge` | `4px` | Compact status and role labels |
| `--radius-panel` | `14px` | Forms, messages, and dashboard panels |
| `--shadow-surface` | `0 1px 3px rgb(41 45 42 / 5%)` | Optional subtle lift for a surface |

Prefer a clear border or a soft shadow on a given surface, not both. Use shadows sparingly.

### Application mark

Use the terracotta four-outline mark with its asymmetric 2×2 arrangement of rounded rectangles. The application name remains adjacent to the mark in the workspace sidebar and authentication entry points. Keep the mark as authored SVG, without an added icon dependency, and check that its outlines remain distinct at favicon sizes.

### Shared workspace layout

- On desktop, keep product identity and role-appropriate route links in the persistent sidebar; place account name, role, and sign-out together at its base.
- On tablet and mobile, reflow the same links into compact top navigation. Keep link labels visible, the current route obvious, and targets at least 44 px high where space permits.
- Keep the GitHub footer in normal document flow, aligned with the usable page area and reachable after long content.
- Keep the repository link in the shared footer only; authenticated sidebars contain navigation and account controls without a GitHub link.

## Components

### Forms

- Use visible, persistent labels; placeholders may provide examples but must not replace labels.
- Keep forms quiet and clear, usually in a single column with related fields grouped together.
- Use clear helper text and inline validation messages. Associate errors with their controls and preserve entered values when safe.
- Show loading and disabled states during submission.
- Use the database-backed department list where the workflow requires a department.
- Keep signup fields aligned with the existing authentication contract: full name, email, password, and department. Do not expose role selection.

### Buttons and links

- Use one filled oxide primary action per local task area.
- Use outlined secondary actions and text-style tertiary actions.
- Use restrained corner rounding (about 4–6 px); avoid pill-shaped controls.
- Provide hover, pressed, disabled, loading, and keyboard-focus states.
- Use clear text labels for important actions. Do not rely on icon-only actions without accessible names.
- Keep inline links underlined or otherwise clearly distinguishable from surrounding text.

### Manager Review

- Manager Review and Manager Dashboard are separate pages.
- Keep Manager Review's table as the central review surface, with clear column headings and aligned values.
- Use filters for the specified status and department fields.
- Align hours and other numeric values consistently.
- Show statuses as text-labeled badges using the accessible status pairs above.
- Show four compact status summaries derived from the currently returned result set. Label whether status or department filters are active; do not imply filtered counts are organization-wide.
- Use a compact filter toolbar and a white, rounded master-detail surface. On desktop, keep review controls in a persistent right-side panel with the selected case's problem details.
- Paginate the returned set client-side by 10, show the current range and matching total, reset to the first page when filters change, and keep all returned records reachable.
- On tablet, keep the compact table and stack the review panel below it. On phones, show title, employee, status, and hours first, then place the remaining details and review controls in an expandable item.
- On phones, show key fields first and let users open each item to see remaining details. The disclosure control must have an accessible name and keyboard behavior.
- Do not use horizontal scrolling as the only way to reach essential review information on a phone.

### Manager Dashboard

- Present the four required metrics using clear numbers and text. The status distribution uses an accessible SVG donut paired with a visible legend containing the same labels and counts; the graphic is supplemental and must not make color the only way to read status.
- At desktop, place the weekly-hours and total-use-case KPIs first, the status donut and legend across the report next, then department-hours and AI-tool comparisons side by side. Stack these at phone widths.
- **Total weekly hours saved:** count only use cases with status `In use`.
- **Use-case counts by status:** count all use cases.
- **Weekly hours saved by department:** include all use cases.
- **Most-used AI tools:** count all use cases.
- Keep summaries concise and avoid adding metrics or interpretations beyond the documented product scope.
- Preserve the definitions and data access already enforced by the application and database.

### Employee Workspace

- Use the shared page heading style and a clear terracotta “Add use case” action.
- Show the signed-in employee's newest-first records in a white, rounded surface with a dynamic count, compact separators, and aligned tool, hours, status, feedback, and action columns.
- Keep problem details available without crowding the compact row. On mobile, show title, tool, hours, and status first, then expose department, problem, and manager feedback through a keyboard-accessible disclosure.
- Status and manager feedback are read-only employee information. The employee form contains only title, problem, AI tool, department, and weekly hours.
- Keep the form closed until Add or Edit is selected. Beside the list at wide desktop widths, stack it after the list at tablet and phone widths; use the available content width for the list when the form is closed.
- Provide a helpful empty state with a first-record action and do not insert illustrative employee data into a real workspace.
- Keep Edit recognizable and Delete visually distinct, with the existing confirmation and save/error behavior.

## Accessibility

- Target WCAG 2.2 AA. Normal text must meet at least 4.5:1 contrast; large text at least 3:1. Important control boundaries, focus indicators, and graphical state cues should meet 3:1 against adjacent colors.
- Support keyboard navigation with a clearly visible 2 px focus ring and offset. Do not remove the browser focus indication without an equivalent.
- Associate labels, descriptions, and validation messages programmatically with form controls.
- Announce loading, success, and error states to assistive technology without moving focus unexpectedly.
- Status, validation, and selected state must not be communicated by color alone.
- Preserve readable text at 200% zoom and reflow at narrow widths.
- Use at least 44 × 44 px hit areas for primary touch targets where layout permits.
- Respect reduced-motion preferences; motion should be brief and informational, never required to understand state.

## Responsive Behavior

- At desktop widths, use a side rail and compact, aligned tables.
- At phone widths, use compact top navigation, stacked forms, and key-fields-first Manager Review summaries with expandable details.
- Keep primary actions reachable without requiring horizontal scrolling.
- Test forms, filters, tables, status labels, and dashboard summaries at narrow and wide widths.

## Patterns to Avoid

- AI-themed gradients, glows, robot imagery, “AI orb” illustrations, or decorative neural-network motifs.
- Overly soft SaaS styling: excessive rounded cards, pastel washes, floating panels, and pill controls.
- Overly dense enterprise styling: tiny text, heavy gridlines, crowded filters, and too many simultaneous metrics.
- Color-only status communication, placeholder-only form labels, and icon-only actions without accessible names.
- Unsupported productivity claims, invented testimonials, or metrics beyond the documented product scope.

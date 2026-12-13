# Design System

## Design Intent

Create a refined modern workspace that joins the warmth of an editorial workbench with the precision of an operations console.

The product should feel clear and dependable, with a warm and encouraging voice. Its visual character comes from considered typography, disciplined alignment, warm material tones, and precise status cues. Compact information density should help employees and managers scan records without making the interface feel cramped.

Use a light theme only. Preserve the existing product behavior, authentication architecture, route behavior, database logic, and homework scope.

## Color Strategy

Use a restrained warm-neutral foundation with a deep oxide accent. Keep color purposeful: hierarchy, actions, focus, and status. Avoid gradients, glow, large decorative color fields, and color used only as decoration.

| Token | HEX | Use |
|---|---|---|
| `--color-canvas` | `#F3EFE7` | Main page background |
| `--color-surface` | `#FBF8F1` | Form and content surfaces |
| `--color-surface-subtle` | `#E8E2D7` | Quiet grouped areas and neutral status backgrounds |
| `--color-ink` | `#252923` | Primary text and headings |
| `--color-ink-muted` | `#545A50` | Supporting text and secondary labels |
| `--color-border-strong` | `#867E70` | Input outlines, table rules, and important boundaries |
| `--color-accent` | `#7C3829` | Primary actions and selected navigation |
| `--color-accent-hover` | `#612B22` | Hover and pressed action state |
| `--color-on-accent` | `#FFFFFF` | Text/icons on accent-filled controls |
| `--color-focus` | `#185A52` | Keyboard focus indicator |

Contrast checks for proposed pairs:

- Primary ink on canvas: **12.89:1**
- Muted ink on canvas: **6.20:1**
- Accent text on surface: **8.07:1**
- White text on accent: **8.55:1**
- Focus color on surface: **7.55:1**
- Strong border on canvas: **3.50:1**

### Status colors

Every status badge must include its visible text label. Color is a supporting cue, never the only way to identify status.

| Status | Foreground | Background | Text/background contrast |
|---|---|---|---:|
| `Idea` | `#46453F` | `#E8E2D7` | 7.46:1 |
| `Testing` | `#59400A` | `#F4E4BC` | 7.71:1 |
| `In use` | `#27513A` | `#DDE9DE` | 7.22:1 |
| `Rejected` | `#762E22` | `#F0DCD6` | 7.29:1 |

## Typography

Use Source Serif 4 for editorial page headings and Inter for controls, body copy, tables, and metrics. These are preferred faces; do not install or download fonts without separate approval. Use system fallbacks if the preferred font is unavailable.

- **Headings:** `"Source Serif 4", Georgia, "Times New Roman", serif`.
- **Interface text:** `Inter, ui-sans-serif, system-ui, sans-serif`.
- Use the serif selectively for page titles and major section headings; avoid serif text in dense data cells, form controls, and status labels.
- Use tabular numerals for hours and dashboard values where supported.
- Proposed sizes: page title 32 px desktop / 28 px mobile; section heading 22–24 px; body 16 px; table and supporting text 14–16 px. Do not use tiny uppercase text for essential labels.

## Spacing and Layout

Use a 4 px base spacing unit:

`4, 8, 12, 16, 20, 24, 32, 40, 48 px`

- Keep the information density compact while preserving clear grouping and readable line-height.
- Use a flexible hybrid navigation layout: persistent side navigation on larger screens and compact top navigation on phones.
- Suggested layout transition: switch the navigation treatment around 768 px. Keep breakpoints adjustable to content and testing.
- Suggested desktop content maximum: 1440 px, with 24 px page gutters. Use 16 px gutters on narrow screens.
- Keep forms single-column and constrain their maximum width to approximately 640 px.
- Let review tables use the available desktop width. Separate major sections through alignment, spacing, and rules rather than floating card stacks.
- Table rows should be compact but readable, with a proposed minimum height of 48 px.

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
- On phones, show key fields first and let users open each item to see remaining details. The disclosure control must have an accessible name and keyboard behavior.
- Do not use horizontal scrolling as the only way to reach essential review information on a phone.

### Manager Dashboard

- Present the four required metrics using clear numbers and tables; charts are optional.
- **Total weekly hours saved:** count only use cases with status `In use`.
- **Use-case counts by status:** count all use cases.
- **Weekly hours saved by department:** include all use cases.
- **Most-used AI tools:** count all use cases.
- Keep summaries concise and avoid adding metrics or interpretations beyond the homework scope.
- Preserve the definitions and data access already enforced by the application and database.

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
- Unsupported productivity claims, invented testimonials, or metrics beyond the homework scope.

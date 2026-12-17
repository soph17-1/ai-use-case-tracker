---
name: new-dashboard-card
description: Add or revise a reusable AI Use-Case Tracker manager dashboard metric with verified definitions, complete manager-authorized data, and accessible presentation.
---

# New Dashboard Card

Use when adding or changing a manager dashboard metric, card, table, or visualization. This skill specializes the dashboard’s calculations and presentation; use `feature-development` for the broader feature workflow.

## Workflow

1. Verify the requested metric against `PRODUCT.md`, `README.md`, and the relevant implementation. Record its population, status scope, unit, and aggregation. If the sources are ambiguous or conflict, report that before choosing a definition.
2. Inspect the existing dashboard, React components, Supabase service, manager RPC, and database authorization. Reuse the authenticated manager data path and department lookup. Establish that retrieval is complete: inspect response limits and pagination behavior, and use stable pagination or an authorized aggregate query if needed. Never present a truncated result as a complete metric.
3. Put calculations in small reusable functions separate from presentation. Prefer a configurable React metric component with label, value, description, and unit props; keep domain-specific calculations outside that component.
4. Follow `DESIGN.md`. For significant dashboard UI work, apply `$impeccable` in Operate mode. Use responsive, scan-friendly presentation, accessible labels, visible focus, and text/table equivalents for charts. Do not communicate meaning by color alone.
5. Distinguish loading, query error, no records, and real zero values. Use live authorized data only; never present fixture or fabricated values as real statistics. Preserve fractional hours through calculation and round only for display.
6. Validate the calculations against the deterministic fixture below using the existing test setup. Do not add a test dependency for this skill.

## Required metric definitions

The specification and `PRODUCT.md` define these scopes:

- **Total weekly hours saved — In use only:** sum `hours_saved_per_week` only for records whose status is exactly `In use`.
- **Use-case count by status — all statuses:** count all records in each allowed status: `Idea`, `Testing`, `In use`, and `Rejected`. Include zero-count statuses.
- **Weekly hours saved by department — all statuses:** sum hours for every record in each department, including `Idea`, `Testing`, and `Rejected`. The department metric is not restricted to `In use`.
- **Most-used AI tools — all statuses:** count records by `ai_tool` across all statuses, regardless of hours. Use the database values `ChatGPT`, `Claude`, `Copilot`, `Gemini`, and `Other`; retain tied leaders.

Label differing scopes in the dashboard (for example, “In use only” and “All statuses”). Do not add metrics or infer alternate business rules.

## Security and complete data

Use the existing authenticated Supabase client and manager-authorized service/RPC. Frontend role checks are presentation only; database authorization is authoritative. Never use or expose a service-role key. Do not change RLS, grants, or database functions as part of a card task unless that change is separately approved.

Confirm the result includes every required record. Check the effective Supabase/PostgREST row limit and whether the request paginates; a successful response alone does not prove completeness. If the result may be capped, fetch all pages with deterministic ordering or use a narrowly authorized server-side aggregate. Handle pagination errors explicitly and do not show partial aggregates as final values.

## Deterministic calculation fixture

Use these five records (hours are weekly):

| Department | Status | AI tool | Hours |
|---|---|---|---:|
| Sales | In use | ChatGPT | 1.25 |
| Sales | In use | Claude | 2.5 |
| IT | Testing | Copilot | 7 |
| IT | Rejected | ChatGPT | 0.5 |
| Finance | Idea | Other | 0 |

Expected results:

- Total weekly hours, **In use only**: `3.75`.
- Status counts, **all statuses**: Idea `1`, Testing `1`, In use `2`, Rejected `1`.
- Department hours, **all statuses**: Sales `3.75`, IT `7.5`, Finance `0`.
- Tool counts, **all statuses**: ChatGPT `2`, Claude `1`, Copilot `1`, Gemini `0`, Other `1`.

The fixture checks fractional and zero hours, all statuses, and every allowed tool. It is test data only and must never be rendered as live dashboard data.

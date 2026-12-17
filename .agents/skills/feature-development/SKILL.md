---
name: feature-development
description: Plan, implement, test, review, and prepare an approved AI Use-Case Tracker feature using the repository's React, Supabase, design, and delivery conventions.
---

# Feature Development

Use this skill for one approved feature at a time, including Employee Use Case Management, Manager Review, Manager Dashboard, and future features.

## 1. Load only relevant instructions

- Read applicable sections of `AGENTS.md`, `PRODUCT.md`, and `DESIGN.md`; inspect existing code and migrations before proposing changes.
- Treat `docs/project-spec.txt` as the primary assignment requirements source when it is available. Its absence is a documented limitation: tell the user it is missing, rely only on requirements established by available project instructions, and request the specification if an important requirement cannot be established. Do not invent assignment requirements.
- Preserve established architecture and conventions. Avoid unrelated files, new dependencies, optional stretch goals, and unapproved business rules.
- Apply only the sections of this skill relevant to the current feature.

## 2. Plan and obtain approval

Before implementation, present a concise plan covering:

1. User-visible behavior and acceptance criteria.
2. Likely files and database changes, including security implications.
3. Design-system considerations.
4. Automated tests to add or run, and checks requiring live Supabase or deployment access.
5. Any unresolved requirements or material risks.

Wait for explicit approval before implementation. Approval to edit instructions or propose a plan does not approve application, database, infrastructure, commit, push, merge, or deployment changes. Do not request approval again for an action already explicitly approved.

## 3. Implement React and Supabase changes

- Follow existing React, Vite, React Router Declarative Mode, Tailwind, and `supabase-js` patterns. Keep components focused and reuse established shared UI and data-access code.
- Use product and database terms consistently. Provide understandable loading, empty, success, and error states.
- Validate inputs in the UI; database constraints and policies remain authoritative. Preserve entered values when safe and associate field errors with controls.
- Make asynchronous CRUD safe: prevent duplicate submissions, handle stale responses, and prevent data from a prior account being displayed after logout or account switching. Scope, cancel, or invalidate pending reads and writes when identity changes; never treat UI checks as authorization.
- Use the existing Supabase client and authenticated context. Treat database RLS as the authoritative security boundary and handle query failures explicitly.
- Preserve ownership and role boundaries. Never expose service-role keys, credentials, tokens, or other secrets in source, logs, test artifacts, or reports.
- Put schema, trigger, function, and RLS changes in `supabase/migrations/`. Explain material authorization choices. Before changing protected-column enforcement, explain the database enforcement options and proposed approach.
- Do not broaden access or alter authentication, permissions, migrations, or data semantics without explicit approval.

## 4. Integrate the design system

- For new or significantly modified user interfaces, use the existing `$impeccable` skill and follow its applicable workflow. Follow `PRODUCT.md` and `DESIGN.md` as the established product and design references; do not replace them or invent a competing system.
- Follow documented tokens, typography, responsive behavior, forms, tables, statuses, and accessibility guidance. Reuse existing visual patterns where suitable.
- Keep labels visible, keyboard focus clear, status understandable without color, and essential content usable on mobile and at zoom. Do not add dependencies just to approximate a design treatment.

## 5. Test efficiently and in isolation

- Use `npm run test:e2e` or `npm run test:e2e:mocked` for mocked-only Playwright
  verification. Before running any test command, inspect the selected config,
  discovered test list, and imported helpers; do not assume a spec is mocked
  from its filename or enclosing describe alone.
- Keep mocked specs in `tests/mocked/` and live Supabase specs in `tests/live/`
  with separate Playwright configs. Mock mode must override Supabase settings
  with dummy localhost values, reject reuse of an existing dev server, block
  unexpected external browser requests, and reject direct Supabase test-client
  creation. Never use `route.fetch()` or `route.continue()` to pass a mocked
  Supabase request to a backend.
- Running any live test or creating a direct Supabase test client requires
  explicit user approval for that run, plus the separate command-line opt-in.
  The opt-in is not approval and must come from the process environment, never
  `.env`. Do not run live tests to demonstrate that the guard works; verify
  refusal with the opt-in absent.
- Report the exact test command and its mocked/live scope. If a mixed or live
  suite runs accidentally, stop further test execution, disclose it, inspect
  available logs and cleanup code, and do not claim current database cleanup
  without explicit evidence.
- Reuse previously accepted test evidence when the relevant code and environment have not changed. Prioritize realistic user scenarios and assignment acceptance requirements; avoid expanding test scope without a reason.
- Prefer autonomous headless Playwright tests. Reuse the existing setup; if none exists, propose the smallest useful setup before adding dependencies or broad test infrastructure.
- Cover relevant user paths, validation, loading/error states, responsive behavior, and role boundaries. For security changes, test permitted and denied operations against the database with relevant roles, not only rendered controls.
- Keep tests deterministic and isolated. Use dedicated test accounts and clearly identified records; avoid production and real-user data. Clean up records and accounts in teardown/finally where supported, and prevent collisions in parallel runs.
- Never commit credentials. Use ignored local configuration or approved CI secret storage.
- Run project-provided checks that are relevant to the approved plan, including `npm run build` when appropriate. Do not add or run tests unless the user asks for verification or the approved plan includes testing.
- Request manual testing only when genuinely necessary. Do not access the user's personal Chrome browser or request screen-recording permissions. If live Supabase, accounts, or deployment access is unavailable, state which checks remain unverified; never claim unrun checks passed.

## 6. Review and report acceptance

Review the diff for approved scope, accidental secrets, correct data definitions and RLS behavior, role capabilities, accessible responsive states, meaningful tests, and migration safety. Never weaken tests to hide incorrect behavior.

Record in the implementation report that this skill was applied, so its practical use is demonstrable for the assignment. Keep the report concise and classify each relevant check as **PASS**, **FAIL**, **INCONCLUSIVE**, or **NOT RUN**. Include changed files, checks run and observed results, remaining limitations, and required follow-up without repeating details unnecessarily.

## 7. Git and delivery checkpoints

- Follow `AGENTS.md`: use one feature branch at a time and keep `main` deployable.
- Do not commit, push, merge, open or update a pull request, or deploy without explicit approval for that action. Prepare and review the work first; seek approval only when it has not already been given.
- Before an approved deployment, verify the Netlify build configuration and required client variable names (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) without revealing values. Never place a service-role key in client code or Netlify client-side variables.
- After an approved deployment, verify the deployed route and relevant feature behavior, including route refresh where applicable. Report what was actually checked and any deployment limitation.

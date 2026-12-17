# AI Use-Case Tracker

## Approved workflow adaptations

The instructor approved using Codex instead of Claude Code. This repository's
`AGENTS.md` replaces the specification's `CLAUDE.md`, and project-specific
Codex skills belong in `.agents/skills/` instead of `.claude/skills/`. These
paths are intentional adaptations to the approved tool choice.

Create at least one project-specific skill before implementing the dashboard,
then use it during dashboard implementation and commit it with the project
changes, subject to the commit approval requirement below.

## Source of truth and project overview

Use `docs/project-spec.txt` as the primary source for product requirements. Do
not invent requirements. If a detail is unclear or the specification conflicts
with a later explicit user instruction, explain the issue and follow the user's
latest instruction.

Build a web app where employees record how they use AI at work and a manager
reviews use cases. The app reports weekly hours saved by use cases in use, by
department, and by AI tool. Every required feature must work on the deployed
Netlify site. Charts are optional; clear numbers or tables are sufficient.

Required basics include email/password authentication; employee use-case
management; manager review and dashboard; at least 10 fictional sample use
cases across at least 3 departments; and a footer link to the GitHub
repository. AI categorization and screenshot attachments are optional stretch
goals and must not be added unless explicitly approved.

## Technology stack

- React and Vite
- React Router, using Declarative Mode for client-side navigation
- Tailwind CSS
- Supabase Auth, Postgres, and `supabase-js`
- Git and GitHub
- Netlify

Avoid unnecessary dependencies. Use the existing project scripts and
conventions when available.

## Proposed folder structure

```text
.
├── AGENTS.md
├── .agents/
│   └── skills/
│       └── <skill-name>/SKILL.md
├── .env.example
├── .gitignore
├── public/
│   └── _redirects
├── src/
│   ├── components/
│   ├── features/
│   │   ├── auth/
│   │   ├── dashboard/
│   │   ├── manager-review/
│   │   └── use-cases/
│   ├── lib/
│   ├── pages/
│   ├── App.jsx
│   ├── index.css
│   └── main.jsx
└── supabase/
    └── migrations/
```

Adapt this proposal to existing files if the repository structure changes.
Keep SQL schema, triggers, and RLS policies in `supabase/migrations/` so the
database can be rebuilt from the repository.

Use React Router Declarative Mode (`BrowserRouter`, `Routes`, and `Route`) for
simple client-side navigation. Protected routes and role-based navigation are
handled in the authentication feature, not in the initial project foundation.

## Database tables and relationships

Use the following three required tables and column names. Add columns only
when needed for an approved requirement.

### `departments`

- `id` uuid primary key
- `name` text

### `profiles`

- `id` uuid primary key referencing `auth.users`
- `full_name` text, collected at sign-up
- `department_id` uuid referencing `departments`
- `role` text, either `employee` or `manager`, default `employee`
- `created_at` timestamptz, default `now()`

### `use_cases`

- `id` uuid primary key
- `user_id` uuid referencing `profiles`; this is the author/owner
- `title` text, required
- `problem` text, required
- `ai_tool` text: `ChatGPT`, `Claude`, `Copilot`, `Gemini`, or `Other`
- `department_id` uuid referencing `departments`
- `hours_saved_per_week` numeric, 0 or greater
- `status` text: `Idea`, `Testing`, `In use`, or `Rejected`, default `Idea`
- `manager_comment` text, optional
- `created_at` timestamptz, default `now()`
- `updated_at` timestamptz, updated on every change

Each profile belongs to a department. Each use case belongs to an author
profile and a department. New profiles must always be employees; a manager
role is assigned manually in the Supabase dashboard and cannot be chosen at
sign-up.

## Authentication and authorization

- Use Supabase Auth email/password sign-up, login, and logout.
- Collect the user's full name during sign-up and create their employee
  profile through the database-backed profile creation flow.
- Redirect unauthenticated visitors from protected pages to login.
- Display the dedicated demo manager account's email and password on the
  login page, as required for grading. Use fictional demo data and a dedicated
  demo-only password that is not reused for any other account or service.
  Provision the demo manager account deliberately; never display or commit a
  real user's credentials.
- Managers retain employee capabilities for their own use cases. In addition,
  they can perform the manager operations specified here: read all use cases,
  filter by status and department, update status and manager comments, and see
  the dashboard. Do not grant additional manager access or operations beyond
  the specification.
- Frontend role checks control presentation only. Database policies and
  database logic are the authority for access control.

## Employee features

- List only the signed-in employee's use cases, newest first.
- Show title, AI tool, weekly hours saved, and status in the list.
- Provide a create/edit form with all specified fields: required title,
  required multiline problem, AI tool dropdown with the five specified
  options, department dropdown loaded from the database, and non-negative
  weekly hours saved.
- Every newly created use case starts as `Idea`.
- Employees may create, read, edit, and delete only their own use cases.
- Employees can see status and manager comment, but cannot change either.

## Manager features

- List all use cases and show each author's name.
- Filter by status and department.
- Allow status changes among `Idea`, `Testing`, `In use`, and `Rejected`.
- Allow a short manager comment to be added or edited.
- Dashboard values: total weekly hours saved for `In use` use cases only,
  count of use cases per status, weekly hours saved by department, and most
  used AI tools.
- Load department options from the database; all logged-in users can read
  departments.

## RLS and database security

Security must be enforced in Supabase, not only by hiding frontend controls.

- Enable Row Level Security on every table.
- All logged-in users may read departments.
- Employees may read, create, edit, and delete only their own use cases.
- Prevent employees from changing `status` or `manager_comment`, including on
  their own records. Since row-level policies do not enforce column-level
  restrictions on their own, explain the trigger/function options before
  implementing the selected database enforcement.
- Managers may read all use cases and update status and manager comments.
- Prevent unauthorized changes to `user_id` ownership.
- Users must not be able to change their own role. New profiles always receive
  the `employee` role.
- Test unauthorized role changes and unauthorized manager operations in
  addition to employee isolation and protected-column rules.
- Never change or weaken tests just to make an incorrect implementation
  appear to pass. Fix the implementation or clarify the intended requirement.
- Use only the Supabase anon/publishable key in frontend code. The
  `service_role` key must never appear in frontend code, the repository, or
  Netlify client-side environment variables.
- Keep `.env` in `.gitignore`; commit `.env.example` with variable names and
  no values.

## Git branches, commits, and pull requests

- Keep `main` deployable.
- Work on one feature at a time using a feature branch, for example
  `feature/auth`, `feature/use-case-form`, `feature/manager-review`, or
  `feature/dashboard`.
- Commit often with messages that describe the change.
- Merge feature branches into `main` through a GitHub pull request.
- Do not commit, push, merge, or deploy without the user's explicit approval.
- After each implementation task, report changed files, test results, and
  remaining issues.

## Coding conventions and collaboration

- Follow existing project conventions and keep components and feature code
  focused and readable.
- Use names that align with the product terms and database columns.
- Validate required fields and non-negative hours in the UI, while keeping
  database constraints and policies authoritative.
- Explain important technical decisions, especially authentication,
  migrations, authorization, RLS, and triggers/functions.
- Work on one feature at a time.
- Before implementing each feature, present a plan, explain important choices,
  and describe how it will be tested. Wait for the user's approval before
  implementation.
- Do not modify unrelated files.
- Ask for approval before implementing a feature. Approval to edit this
  instruction file does not approve application or infrastructure work.

## Testing requirements

### Playwright isolation and live-test approval

- `npm run test:e2e` and `npm run test:e2e:mocked` run only mocked specs from
  `tests/mocked/`. Never use an unfiltered Playwright command as the default
  verification path.
- Live-account and live-database specs belong only in `tests/live/` and use
  `playwright.live.config.js`. Running any live test or creating a direct
  Supabase test client requires explicit user approval for that run. The
  command-line opt-in is an additional safeguard, not a substitute for user
  approval, and it must never be read from `.env`.
- Before running tests, inspect the selected Playwright config, test discovery
  output, imported helpers, and any `route.fetch()` / `route.continue()` use.
  Mocked specs must not construct direct Supabase clients or pass mocked
  Supabase requests through to a backend.
- Mocked test startup uses dummy localhost Supabase settings, refuses to reuse
  an existing development server, and blocks unexpected external browser
  requests. Keep those fail-closed safeguards enabled.
- Report the exact command and whether it ran mocked or live scenarios. Never
  describe a mixed or live-capable run as mocked-only; report deviations and
  cleanup evidence precisely.

Test every database security rule with the relevant employee and manager
accounts. At minimum, verify:

- Sign-up collects full name; login and logout work.
- Employee-created use cases start with status `Idea` and appear newest first.
- Employee create, edit, and delete actions work for their own records.
- An employee cannot read another employee's use case or change its own
  status or manager comment.
- An employee cannot change ownership or role.
- Unauthorized manager operations fail; authorized manager review actions
  succeed.
- The manager sees all use cases, including the author's name, and can filter,
  update status, and add/edit comments.
- The employee can see the manager's updated status and comment.
- Department options load from the database.
- Dashboard values match the underlying records and count weekly savings only
  for use cases with status `In use` where specified.
- A new user can sign up and log in; the demo manager can log in using the
  credentials displayed on the login page.
- In a private browser window, the HTTPS Netlify URL loads, refreshing any
  route does not return 404, and the footer GitHub link works.

Run project-provided automated checks where available and perform manual
checks for role-based behavior and deployment. Report what was run and the
observed results; do not claim unrun checks passed.

## Local development commands

Use scripts defined in `package.json`. For a standard Vite project:

- `npm install` - install dependencies.
- `npm run dev` - start the local development server.
- `npm run build` - create a production build.

Frontend environment variable names:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Put actual local values in ignored `.env`; put names only in `.env.example`.
Add `public/_redirects` containing:

```text
/* /index.html 200
```

## Deployment requirements

- Connect the Netlify site to the GitHub repository and configure automatic
  deployments from `main`.
- Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Netlify site
  environment settings.
- Set Supabase Auth's Site URL to the deployed Netlify URL.
- Keep email confirmation disabled for this homework project so graders can
  sign up and log in immediately.
- Deploy early after authentication is complete to catch hosting issues.
- Ensure the Supabase project remains active until grading is complete.
- Do not deploy without the user's explicit approval.

## Custom Codex skills

Keep project-specific Codex skills under
`.agents/skills/<skill-name>/SKILL.md`. Create at least one skill for a
repeated project task, such as adding a dashboard metric according to the
project's data and UI conventions. Use the skill at least once during
implementation and commit it to the repository, subject to the user's commit
approval requirement.

Update this `AGENTS.md` when the project structure, commands, or conventions
change. Keep requirements aligned with `docs/project-spec.txt` and approved
user clarifications.

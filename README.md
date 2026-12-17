# AI Use-Case Tracker

## Live Demo

- **Application:** [ai-use-case-tracker-sa.netlify.app](https://ai-use-case-tracker-sa.netlify.app/)
- **Source repository:** [github.com/soph17-1/ai-use-case-tracker](https://github.com/soph17-1/ai-use-case-tracker)

Explore the Manager Dashboard and review workflows using the public demo credentials available on the Login page. Please use fictional data only.

## Project Overview

AI Use-Case Tracker helps employees document how they use AI at work and helps managers review those use cases. Its dashboard summarizes weekly time savings and use-case activity by status, department, and AI tool.

The application has employee and manager roles. Employees manage their own records; managers retain employee capabilities and can review records across the organization.

## Key Features

### Employee Workspace

- Create, view, edit, and delete personal use cases.
- Record a title, problem, AI tool, department, and non-negative weekly hours saved.
- See each use case’s status and manager feedback. New records start as **Idea**.

### Manager Review

- View use cases with their authors’ names.
- Filter by status and department.
- Update review status and manager comments.

### Manager Dashboard

- View weekly hours saved by **In use** use cases.
- See use-case counts for each status, weekly hours by department, and counts by AI tool.

## Technology Stack

- React and Vite
- React Router in Declarative Mode
- Tailwind CSS
- Supabase Auth, PostgreSQL, and `supabase-js`
- Netlify
- Playwright for browser testing

## Getting Started

Requirements: Node.js `20.19+` or `22.12+`, and npm.

1. Clone the repository and enter its directory:

   ```sh
   git clone https://github.com/soph17-1/ai-use-case-tracker.git
   cd ai-use-case-tracker
   ```

2. Install dependencies:

   ```sh
   npm install
   ```

3. Create a local environment file and set the Supabase values described below:

   ```sh
   cp .env.example .env
   ```

4. Start the local Vite server:

   ```sh
   npm run dev
   ```

5. Create a production build when needed:

   ```sh
   npm run build
   ```

## Environment Variables

Set these values in the ignored local `.env` file:

| Variable | Purpose |
| --- | --- |
| `VITE_SUPABASE_URL` | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Supabase anon/publishable key used by the browser client |

`.env.example` contains the variable names without values. Never put a Supabase service-role key or other private credential in frontend code, this file, or the repository.

## Database Setup and Sample Data

The database schema, profile and timestamp triggers, and Row-Level Security policies are kept in `supabase/migrations/`. Apply these SQL migrations in order using the Supabase SQL Editor or your controlled migration workflow:

1. `supabase/migrations/202612120001_create_core_schema.sql`
2. `supabase/migrations/202612120002_add_profile_and_updated_at_triggers.sql`
3. `supabase/migrations/202612130001_add_rls_policies_and_authorization.sql`

The sample-data script is `supabase/seed/demo_sample_use_cases.sql`. It defines 15 fictional use cases across Sales, Marketing, Finance, HR, and IT. Before using it on a database, review its identity checks and confirm that its required sample employee profiles are present and match. Do not run or rerun the seed blindly against an existing database.

## Authentication and Security

Users sign up and log in with email and password. Sign-up collects a full name and creates an employee profile. A manager role must be assigned manually to an existing profile through the Supabase Dashboard; it cannot be selected at sign-up.

Supabase Row-Level Security and database logic enforce access rules. Employees can access only their own use cases and cannot change status or manager comments. Managers can read use cases across employees and update review status and comments. The browser uses only the anon/publishable key.

The Login page displays the public Demo Manager account credentials and provides access to the manager experience. Use the credentials shown on that page; they are intentionally not repeated in this README.

## AI-Assisted Development Workflow

Codex was used as the project’s AI development assistant. `AGENTS.md` records the repository conventions, architecture, database and security rules, and verification safeguards. Work was organized into feature branches with descriptive commits and GitHub pull requests. Changes were prepared and reviewed before approval-gated commits, merges, or deployments.

Testing is separated by trust boundary: mocked browser tests run from `tests/mocked/`, while live-account and database tests are in `tests/live/` and use `playwright.live.config.js`. Live testing requires explicit authorization and a separate process-environment opt-in.

## Custom Reusable Skills

Project-specific Codex skills are stored in `.agents/skills/`:

- **`feature-development`** — guides approved feature work from planning through implementation, isolated testing, review, and delivery. It was used across the project’s feature work.
- **`new-dashboard-card`** — defines how to add dashboard metrics with verified scopes, complete manager-authorized data, reusable presentation, and accessible labels. It was applied during the Manager Dashboard implementation.

## Testing and Verification

- The mocked Playwright suite previously passed **59/59 tests**. `npm run test:e2e` and `npm run test:e2e:mocked` run mocked tests only.
- **10 final live functional and security scenarios** were verified separately. This does not mean the complete original live Playwright suite passed.
- Private live-test accounts were removed after verification. Future live testing requires new dedicated accounts, updated ignored local configuration, review of legacy test expectations, and explicit authorization.

The live runner is `npm run test:e2e:live`. After provisioning accounts and updating ignored local configuration, provide its process opt-in:

```sh
PLAYWRIGHT_LIVE_SUPABASE_OPT_IN=I_APPROVE_LIVE_SUPABASE_TESTS npm run test:e2e:live
```

The opt-in does not replace explicit authorization. Do not run live tests without both.

The one-time `tests/live/manager-test-account-setup.spec.js` may create a Test Manager account if configured credentials fail to sign in. Do not run it routinely; review it and obtain explicit authorization before running it. No private test accounts are currently provisioned for the legacy live suite.

## Deployment

Netlify’s build and publish settings are in `netlify.toml`: `npm run build` publishes `dist`. The `public/_redirects` file routes client-side paths to `index.html`, supporting refreshes on application routes. Configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the Netlify site environment settings. The production site is linked above.

## Known Limitations

- Vite reports a bundle-size advisory in the production build.
- Actual browser testing at 200% zoom and screen-reader testing were not performed. Full accessibility compliance is not claimed.
- The legacy live test harness needs maintenance before reuse, including refreshed dedicated test accounts and review of its existing account and data assumptions.

# AI Use-Case Tracker

## Project requirements

The original academy specification is kept locally in `docs/project-spec.txt`
and is intentionally not committed because `docs/` contains private academy
materials. `AGENTS.md` summarizes the core project requirements and working
conventions for contributors.

## Local development

Requirements: Node.js `20.19+` or `22.12+` and npm.

1. Install dependencies:

   ```sh
   npm install
   ```

2. Create your local environment file and add the Supabase project URL and
   anon/publishable key:

   ```sh
   cp .env.example .env
   ```

   Never put a Supabase `service_role` key in frontend code or local frontend
   environment variables.

3. Start the development server:

   ```sh
   npm run dev
   ```

4. Create a production build:

   ```sh
   npm run build
   ```

The Vite development server is available at the local URL printed in the
terminal. The `public/_redirects` file configures Netlify's single-page app
fallback for deployed route refreshes.

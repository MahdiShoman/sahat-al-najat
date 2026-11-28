# [Project name]

_Replace the heading above with the project's name, and this line with one sentence describing what this app does for users._

## Run & Operate

The playable app is **ساحة النجاة الرقمية** in `artifacts/tech-arena`. It saves progress in the browser and does not call the API.

On this Windows copy, from the project root:

- `pnpm --filter @workspace/tech-arena run dev` — open http://127.0.0.1:5173 (PORT defaults to 5173 and BASE_PATH to `/`)
- `pnpm --filter @workspace/tech-arena run build` — writes `artifacts/tech-arena/dist/public` and refreshes `TECH_ARENA_GRADE6.html`
- `pnpm --filter @workspace/scripts exec tsx ../artifacts/tech-arena/scripts/check-progress.ts` — game-rule checks

The API server is still the original health-check stub and expects Postgres plus `DATABASE_URL`. The game does not use it.

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

_Populate as you build — short repo map plus pointers to the source-of-truth file for DB schema, API contracts, theme files, etc._

## Architecture decisions

_Populate as you build — non-obvious choices a reader couldn't infer from the code (3-5 bullets)._

## Product

_Describe the high-level user-facing capabilities of this app once they exist._

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

_Populate as you build — sharp edges, "always run X before Y" rules._

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details

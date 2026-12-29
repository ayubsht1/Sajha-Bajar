# Sajha Bazaar

Sajha Bazaar is organized as an npm-workspaces monorepo. The existing storefront remains a Vite + React + TypeScript application; the Express API is a separate workspace.

## Workspaces

- `apps/web` — existing Vite marketplace frontend
- `apps/api` — Express + TypeScript API and Prisma schema
- `packages/shared` — shared API response types and contract enums

## Requirements

- Node.js compatible with the workspace toolchain
- npm
- PostgreSQL for migrations and database-backed development

## Setup

From the repository root:

```powershell
npm install
Copy-Item apps\api\.env.example apps\api\.env
```

Set `DATABASE_URL` in `apps/api/.env` to a real local PostgreSQL database before running migrations. Do not commit `.env` files. The frontend's existing `.env.example` is unchanged; configure its AI Studio variables only when needed.

Generate Prisma Client and apply the development migration:

```powershell
npm run prisma:generate --workspace=@sajhabazaar/api
npm run db:migrate --workspace=@sajhabazaar/api
```

Run either workspace independently:

```powershell
npm run dev:web
npm run dev:api
```

The web app uses port 3000 and the API defaults to port 4000. The backend foundation currently exposes `GET /api/v1/health`; marketplace endpoints and frontend API integration are planned, not implemented.

## Root scripts

- `npm run build` — builds all workspaces that define a build script
- `npm run typecheck` — typechecks all workspaces that define a typecheck script
- `npm test` — runs workspace test scripts when present; no automated test suites are configured yet

See [docs/architecture.md](./docs/architecture.md), [docs/database-schema.md](./docs/database-schema.md), and [docs/development-progress.md](./docs/development-progress.md).

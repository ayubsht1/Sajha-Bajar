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

## Local setup

From the repository root:

```powershell
npm install
Copy-Item .env.example .env
Copy-Item apps\api\.env.example apps\api\.env
```

Update the local `.env` values for `POSTGRES_USER`, `POSTGRES_PASSWORD`, and `POSTGRES_DB`, then set the matching `DATABASE_URL` in `apps/api/.env`. The local `.env` and `apps/api/.env` files are ignored and must not be committed.

## Local PostgreSQL

Docker Compose runs the development PostgreSQL container with a persistent named volume. It does not delete existing database data when stopped.

```powershell
npm run db:up
npm run db:status
npm run db:logs
npm run db:down
```

## Authentication API

The API uses bearer access tokens and HttpOnly refresh-token cookies.

- `POST /api/v1/auth/register` - register a customer account.
- `POST /api/v1/auth/login` - log in and receive an access token.
- `POST /api/v1/auth/refresh` - rotate the refresh session and issue a new access token.
- `POST /api/v1/auth/logout` - revoke the refresh session and clear the cookie.
- `GET /api/v1/auth/me` - return the authenticated user.
- `GET /api/v1/account/me` - return the authenticated account.
- `GET /api/v1/account/:userId` - allow only the account owner or an administrator.
- `POST /api/v1/vendor/applications` - submit a customer vendor application.
- `GET /api/v1/vendor/me` - return vendor details only after approval.
- `GET /api/v1/admin/vendors` - list vendor applications (administrator only).
- `POST /api/v1/admin/vendors/:vendorId/approve` - approve a vendor (administrator only).

Configure `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and `CORS_ORIGINS` in `apps/api/.env`. Use comma-separated HTTPS origins for Vercel frontend deployments. Production should use secure, `SameSite=None` refresh cookies; local development uses secure cookies disabled and `SameSite=Lax`.

Docker Compose configuration:

- Database: `sajha_bazaar`
- Host port: `5432`
- Container: PostgreSQL 16 Alpine
- Volume: `sajha_bazaar_postgres_data`
- Restart policy: `unless-stopped`

After the PostgreSQL container is healthy, validate and prepare Prisma:

```powershell
npm run prisma:validate --workspace=@sajhabazaar/api
npm run prisma:generate --workspace=@sajhabazaar/api
```

The initial migration should be created only after Prisma validation succeeds:

```powershell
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

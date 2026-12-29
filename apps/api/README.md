# Sajha Bazaar API

Express + TypeScript API foundation for the existing Vite frontend.

## Local setup

1. Copy `.env.example` to `.env` and set `DATABASE_URL` for a local PostgreSQL database.
2. Install packages with `npm install`.
3. Generate the Prisma client with `npm run prisma:generate`.
4. Validate the schema with `npm run prisma:validate`.
5. Apply development migrations with `npm run db:migrate`.
6. Start the API with `npm run dev`.

The initial health endpoint is `GET /api/v1/health`. Domain routes are added in later implementation phases.

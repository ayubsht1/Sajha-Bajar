# Repository guidance

- Preserve the existing Vite + React + TypeScript frontend in `apps/web`; do not migrate to Next.js, replace React Router, introduce shadcn/ui, or redesign existing screens.
- Keep API code in `apps/api` and transport-only reusable types/schemas in `packages/shared`.
- Use npm workspaces and the existing workspace scripts. Avoid adding dependencies when current tooling is sufficient.
- Validate API inputs with Zod and enforce authorization/business rules on the server.
- Keep PostgreSQL/Prisma as the persistence architecture. Use transactions for multi-record invariants and treat client-provided totals as untrusted.
- Never commit `.env` files, credentials, local uploads, build output, or generated Prisma Client artifacts. Keep Prisma schema and migrations tracked.
- Do not add marketplace features unless requested. Update `docs/development-progress.md` after each approved milestone and report incomplete checks honestly.

# Agent Workflow

## Default target: Windows server

- Follow the project-wide workflow in `C:\projects\rahyar\rahyar-front\AGENTS.md` and `agents/shared/server-workflow.md`. Unless the user explicitly names local development or Vercel, Rahyar changes are intended for `https://rahyar-erp.ir` and its Windows server API.
- The Windows server runs the frontend on port `3115` and the API on `3116` behind Caddy. It serves built output; GitHub commits or pushes alone do not update either running process.
- For backend code changes intended for the server, run the backend production build (`npm run build`), restart only the Rahyar API process on `3116`, then verify the affected endpoint or feature through the public site. Keep the database and frontend running unless required by the change.
- Inspect status and diffs first, preserve unrelated user work, and do not include unrelated dirty source in a deployment build. Do not run migrations or change data as part of an ordinary code deployment.
- GitHub push and Vercel deployment are separate actions; do not perform them unless requested. A requested Rahyar code fix authorizes the default Windows server deployment, not a Vercel deployment.

## Independent Rahyar backend scope

- This repository is the Rahyar backend only. ERP and Rahyar are independent products; do not sync ERP backend changes unless cross-product work is explicitly requested.
- Rahyar product modules are Rahcom, Documents, Settings, and Development only. Do not expose or add APIs for Dashboard or other business modules as Rahyar product features.
- Keep Rahyar API host/port, deployment settings, secrets, database, and migration history independent from ERP. Never reuse ERP connections or data.
- Preserve Rahyar DATABASE_URL_POOLED handling and main.ts runtime configuration.
- Prisma PostgreSQL advisory-lock queries must not return the lock function's `void` value through `$queryRaw`; put the lock call in a materialized CTE and return a supported scalar so the adapter can deserialize the query result.
- Inspect this repository Git status and diffs before editing; preserve unrelated work. Do not run migrations unless explicitly requested.
- Follow the shared [Git hygiene guide](../rahyar-front/AGENTS.md#git-hygiene-and-preparing-changes): keep `node_modules`, build output, temporary worktrees, generated JavaScript/declarations, secrets, and database backups out of commits; keep `package.json` and `package-lock.json` tracked together; stage only reviewed paths. Store backend builds, rollback copies, logs, scratch files, uploads, and runtime data under `C:\projects\rahyar\rahyar-ops\backend`. Do not create compatibility junctions in this source checkout; server startup loads the active build directly from the operations folder.
- Bill identifier assignments support only Rahcom, USO, and VSAT families. Do not add other system families to backend validation or persistence.
- Keep module code under `src/rahcom/`, `src/documents/`, `src/settings/`, and `src/development/`; `src/documents/workflows/` owns the reusable engine and per-process definitions. Keep shared infrastructure under `src/core/`. Follow `rahyar-front/agents/shared/module-structure.md` for feature ownership.

## Rahyar product objective

- Build an independent multi-province system monitoring and fault management service. Authorized users must be able to find systems in their assigned province, understand failures, record repair work, and coordinate maintenance.
- During audits, follow each workflow end to end across UI, API, authorization, and persistence. Verify organization and province scoping for every read, write, import, export, and aggregate; never infer access from client-supplied province values alone.
- **Rahcom province prerequisite:** Every Rahcom data operation requires at least one active organization branch mapped to a supported Rahcom province and the current user must either have a province assignment or explicitly select one in the top header. A single configured province must never be auto-selected. `/rahcom/me` may return the configured province IDs and access state for the selector; all other Rahcom operations must enforce both the user's province eligibility and organization scope.
- Keep the Rahyar product surface limited to Rahcom, Documents, Settings, and Development. Do not restore ERP business modules or ERP-specific roadmap assumptions.

## Local Windows server configuration

- Keep local development on API port 3016 and the Windows server API on port 3116, bound to loopback behind Caddy. Use the Windows server as the default target unless the user explicitly requests local or Vercel.
- Rahyar has no demo login or demo account. Do not seed a demo user or membership in test-data setup.
- For authorized Windows server database updates, apply checked-in migrations with `npm exec -- prisma migrate deploy --schema=prisma/schema`; preserve the existing database and migration history.

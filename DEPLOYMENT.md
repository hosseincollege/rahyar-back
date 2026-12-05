# Rahyar deployment and database setup

## Default: Windows server

Unless a task explicitly targets local development or Vercel, publish Rahyar changes to the Windows server. Caddy routes the frontend to port `3115` and the API to port `3116`. A GitHub push alone does not update the running services.

Keep all build output and runtime data under `C:\projects\rahyar\rahyar-ops\backend`. The backend source checkout does not use a `dist` junction or contain generated build output. `npm run build` writes local compiled output to `C:\projects\rahyar\rahyar-ops\backend\build\local`, and `npm run start:server` loads the active release from `build\active` directly. Backups and uploads are stored under `rahyar-ops\backend\data-backups` and `rahyar-ops\backend\uploads`.

For a server release, run Prisma generation, compile to a unique directory under `build\staging`, copy `src/rahcom/data/uso-sites.json` to the matching staged path, and check staged/live file lists and the data-asset hash. Stop only the verified Rahyar API process on port `3116`, move the previous `build\active` into `build\backups`, install the stage as `build\active`, restart with `npm.cmd run start:server`, and verify the API root and affected feature. Keep the previous release until the new process passes verification; retain the three newest confirmed release backups. Do not run migrations during an ordinary code deployment.

The helper `C:\projects\start-erp-server.ps1` starts services only when their ports are free; it does not deploy or restart an already-running API. See the frontend project's [shared server workflow](../rahyar-front/agents/shared/server-workflow.md) for the complete project-wide procedure.

## Local PostgreSQL

1. Create a PostgreSQL database named `rahyar_dev` using pgAdmin or `createdb`.
2. Copy `.env.example` to `.env` and set `DATABASE_URL` to the local database credentials.
3. Set `JWT_SECRET` to a long random secret. Do not commit `.env`.
4. Run `npm run db:push` to create or update tables from `prisma/schema`.
5. Start the API with `npm run start:dev` (port `3016`) and the frontend with `npm run dev` (port `3015`).

## Vercel

Vercel is a separate target. Deploy there only when explicitly requested. Keep its database and API configuration independent from the Windows server.

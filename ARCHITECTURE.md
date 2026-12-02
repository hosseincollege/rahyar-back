# Backend source layout

## Product modules

- `src/rahcom/`, `src/documents/`, `src/settings/`, and `src/development/` own their controllers, services, and feature types. `src/documents/workflows/` contains the reusable workflow engine and one definition file per process.
- Keep settings subdomains such as `company/`, `organization/`, `projects/`, and their multi-file `dto/` groups with the feature they serve.
- Keep a DTO directly in its module when it is the only file of that kind. Use a `dto/` folder for a cohesive group of related DTOs, not for a single file.

## Shared infrastructure

- `src/core/` contains shared authentication, setup, and Prisma infrastructure.
- `src/core/auth/` owns the JWT strategy and auth module. Keep the multi-file `decorators/`, `guards/`, and `dto/` groups together because they are distinct concepts used across modules.
- `src/rahcom/system/` contains Rahcom system endpoints and services. `src/documents/business-trips/` contains employee trip requests, `src/documents/workflows/` contains mission approval process definitions and engine services, and `src/settings/notifications/` contains announcements.

Keep feature implementation in its owning module. Avoid one-file directories and deep paths that do not represent a route or a meaningful group.

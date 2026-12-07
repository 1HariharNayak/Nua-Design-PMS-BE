# NUA-PM Architecture Overview

## System Boundaries

`NUA-DESIGN-PMS` maintains strict separation between the client (`frontend/`) and server (`backend/`), each with its own `package.json`, dependencies, and environment configuration.

## Backend Modular MVC Architecture (`backend/src/`)

- `config/` — Environment validation, database connection, upload & CORS setup
- `constants/` — Domain enums (roles, project types, project/task statuses, priorities, notification events)
- `models/` — Mongoose schemas (`User`, `Project`, `ProjectMember`, `Task`, `TaskComment`, `TaskAttachment`, `Notification`, `ActivityLog`, `RefreshToken`)
- `validators/` — `express-validator` request validation rules
- `middleware/` — JWT verification, RBAC authorization, error normalization, sanitization, rate limiting, file upload guards
- `services/` — Business logic, progress calculations, activity logging, notifications, analytics aggregations
- `controllers/` — HTTP request/response orchestration
- `routes/` — Versioned REST endpoints mounted under `/api/v1`
- `jobs/` — `node-cron` scheduled deadline and overdue reminder tasks
- `sockets/` — Socket.IO authentication and room-based real-time event emission
- `utils/` — Standardized API responses, async error wrappers, logger, token helpers

## Frontend Architecture (`frontend/src/`)

- `constants/` — Design tokens, route paths, status/priority metadata
- `services/` — Centralized Axios client with token refresh interceptor and API service modules
- `context/` — Auth, Socket.IO notification, and UI state providers
- `hooks/` — Custom hooks for pagination, debouncing, permissions, and media queries
- `routes/` — Role-aware protected router configuration
- `components/` — Reusable UI primitives organized by domain (`common`, `layout`, `dashboard`, `projects`, `tasks`, `employees`, `notifications`, `charts`)
- `pages/` — Route-level views mapped to dashboards, workspaces, calendars, reports, and logs
- `utils/` — Date formatting, permission predicates, CSV export, and validation helpers

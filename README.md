# NUA-PM — Construction & Architectural Project Management System

Enterprise-grade MERN stack project management platform for construction, architectural design, and interior design teams (`NUA-DESIGN-PMS`).

## Scope

NUA-PM is strictly focused on operational project delivery:
- Project & milestone lifecycle management
- Multi-assignee tasks, subtasks, dependencies, and review/approval workflows
- Role-based access control (`SUPER_ADMIN`, `ADMIN`, `EMPLOYEE`)
- Real-time notifications (Socket.IO) & automated deadline reminders (Node-Cron)
- Interactive calendars, Kanban boards, operational reporting, and audit activity logs

Financial, accounting, billing, invoicing, and budget workflows are intentionally excluded.

## Directory Structure

```text
NUA-DESIGN-PMS/
├── frontend/          # Independent React + Vite + Tailwind CSS client (port 5173)
├── backend/           # Independent Node.js + Express + Mongoose API (port 5000)
├── documentation/     # Architecture, API, and deployment docs
├── .gitignore
├── package.json       # Root workspace orchestration scripts
└── README.md
```

## Technology Stack

- **Frontend:** React.js, Vite, JavaScript (ES6+), Tailwind CSS, React Router DOM, Axios, Recharts, Lucide React, React Hook Form, Zod, Framer Motion, Socket.IO Client, Date-fns
- **Backend:** Node.js, Express.js, JavaScript (ES6+), MongoDB (Mongoose), JWT Authentication, bcrypt, Socket.IO, Multer, Express Validator, Helmet, Express Rate Limit, Node-Cron

## Quick Start

1. Configure environment variables:
   - Copy `backend/.env.example` to `backend/.env` and fill in `MONGODB_URI`, `JWT_ACCESS_SECRET`, and `JWT_REFRESH_SECRET`.
   - Copy `frontend/.env.example` to `frontend/.env` (`VITE_API_BASE_URL=http://localhost:5000/api/v1`).
2. Install all dependencies:
   ```bash
   npm run install:all
   ```
3. Run development servers:
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Backend API: `http://localhost:5000/api/v1`

## Development Roadmap

1. **Phase 1 (Current):** Independent workspace, root scripts, modular backend MVC skeleton, and Vite/React frontend scaffold.
2. **Phase 2:** Architectural design system, theme tokens, layout shell, navigation, and authentication UI.
3. **Phase 3:** MongoDB Atlas/local connection, Mongoose schemas, JWT auth, and refresh token rotation.
4. **Phase 4:** RBAC middleware, resource-level permissions, and protected frontend routes.
5. **Phase 5:** Project CRUD, listing filters, and 6-tab Project Workspace.
6. **Phase 6:** Task CRUD, subtasks, dependencies, Kanban DnD, details drawer, and review/approval workflow.
7. **Phase 7:** Role-specific dashboards and aggregated MongoDB analytics charts.
8. **Phase 8:** Employee directory, workload monitoring, and profile pages.
9. **Phase 9:** Socket.IO real-time notifications, Node-Cron deadline reminders, and notification center.
10. **Phase 10:** Interactive calendar, operational reports + CSV export, and activity logs.
11. **Phase 11:** Full-stack E2E integration & workflow verification.
12. **Phase 12:** Security hardening, performance optimization, and final documentation.

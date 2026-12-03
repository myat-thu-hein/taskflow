# TaskFlow: Multi-user To-Do List

A full-stack to-do list app where each user has their own tasks, organises them into categories, tags teammates, searches and filters, and tracks progress on a dashboard.

**Live demo:** `https://taskflow-kappa-tawny-22.vercel.app`. Click **"Try the demo account"** on the login page, or log in with `demo@taskflow.app` / `demo1234`.

## Features

| Requirement | How it's done |
|---|---|
| Each user has their own task list | Register/login with email and password (bcrypt hash + JWT in an httpOnly cookie). Every query is scoped to the logged-in user. |
| Organise tasks into categories | Create, rename, recolour and delete categories. Deleting a category keeps its tasks. New users get Work / Study / Personal by default. |
| Add and delete tasks | Create, edit and delete tasks with title, description, priority, category and due date. |
| Set task status | Pending → In progress → Completed: one-click checkbox, quick "Start → / Finish →" buttons, or the edit form. |
| Tag related users | Search users by name or email and tag them. Tagged users see the task in their own list and can update its status; only the owner can edit or delete it. |
| Search and filter | Text search plus filters for owner (mine / tagged on me), status, priority, category and due date (overdue, today, next 7 days, no date), with 4 sort options. |
| Dashboard | Total, completion rate, due today, overdue, tagged-on-me; charts by status, by category and completed in the last 7 days; upcoming deadlines; open tasks by priority. Each card links to a filtered task list. |
| Due dates and schedules | Date **and time** per task; overdue tasks are highlighted in red. "Today" is calculated in the user's own time zone. |
| Responsive | Works on phones (collapsible menu, bottom-sheet task form) and desktop. |

## Tech stack

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Recharts
- **Backend:** Next.js Route Handlers (REST API), Zod validation, JWT auth (jose), bcryptjs
- **Database:** PostgreSQL with Drizzle ORM
- **Hosting:** Vercel + Neon (serverless Postgres)

## Project structure

```
src/
  app/
    (auth)/login, register       Login & sign-up pages
    (app)/page.tsx               Dashboard
    (app)/tasks                  Task list, search, filters
    (app)/categories             Category management
    api/                         REST API (see below)
  components/                    UI components (TaskModal, TaskRow, UserPicker, …)
  db/schema.ts                   Database tables (users, categories, tasks, task_assignees)
  lib/                           Auth, validation, query helpers
  middleware.ts                  Redirects logged-out users to /login
scripts/seed.ts                  Demo data
schema.sql                       Same tables as plain SQL
```

## REST API

All endpoints except register/login need the session cookie. Errors are returned as `{ "error": "message" }` with the right HTTP status (400, 401, 403, 404, 409).

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Create account `{ name, email, password }` |
| POST | `/api/auth/login` | Log in `{ email, password }` |
| POST | `/api/auth/logout` | Log out |
| GET | `/api/auth/me` | Current user |
| GET | `/api/tasks` | List tasks. Query: `q, status, priority, categoryId, scope, due, sort, tz` |
| POST | `/api/tasks` | Create task `{ title, description?, status?, priority?, dueDate?, categoryId?, assigneeIds? }` |
| GET / PATCH / DELETE | `/api/tasks/:id` | Read / update / delete a task (tagged users may only PATCH `status`) |
| GET / POST | `/api/categories` | List (with task counts) / create |
| PATCH / DELETE | `/api/categories/:id` | Rename or recolour / delete |
| GET | `/api/users?q=` | Search users to tag |
| GET | `/api/dashboard?tz=` | Dashboard statistics |

## Database design

- `users`: id, name, email (unique), password_hash
- `categories`: belongs to a user; name is unique per user
- `tasks`: owner, optional category, status enum, priority enum, due_date, completed_at
- `task_assignees`: many-to-many link between tasks and tagged users

Foreign keys cascade on delete. Deleting a category sets its tasks' category to `NULL`.

## Run locally

```bash
npm install
cp .env.example .env          # then fill in DATABASE_URL and JWT_SECRET
npm run db:push               # create the tables
npm run db:seed               # optional: demo account + sample data
npm run dev                   # http://localhost:3000
```

## Deploy (Vercel + Neon)

1. Push this repo to GitHub.
2. In Vercel: **Add New → Project →** import the repo.
3. Add a database: in the Vercel project, open **Storage → Create Database → Neon (Postgres)** and connect it to the project. This sets `DATABASE_URL` automatically. You can also create a free database on neon.tech and add `DATABASE_URL` yourself.
4. Add the environment variable `JWT_SECRET` (any long random string).
5. Create the tables. Either paste `schema.sql` into Neon's **SQL Editor** and run it, or put the Neon URL in your local `.env` and run `npm run db:push`.
6. Load demo data: with the Neon URL in `.env`, run `npm run db:seed`.
7. Redeploy and open the URL.

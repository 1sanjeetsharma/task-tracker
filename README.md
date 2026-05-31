# Task Tracker API

A REST API for team-based task management with authentication, RBAC, caching, and containerized deployment.

---

## 🚀 Getting Started

### Prerequisites
- Docker Desktop installed and running
- That's it — no Node.js or PostgreSQL needed locally

### Run the app

```bash
git clone <your-repo-url>
cd task-tracker
cp .env.example .env
docker compose up --build
```

API will be available at `http://localhost:3000`

---

## 📁 Project Structure

```
src/
├── config/         # DB and Redis connections
├── controllers/    # Request handlers (business logic)
├── middleware/     # authenticate + authorize (RBAC)
├── models/         # Database query functions
└── routes/         # API route definitions
```

---

## 🔐 Authentication

JWT-based auth with access token + refresh token rotation.

| Endpoint | Method | Description |
|---|---|---|
| /api/auth/register | POST | Register new org + admin user |
| /api/auth/login | POST | Login, returns token pair |
| /api/auth/refresh | POST | Rotate refresh token |
| /api/auth/logout | POST | Invalidate refresh token |

Access tokens expire in **15 minutes**. Use the refresh token to get a new pair without re-logging in.

---

## 👥 Roles & Permissions

| Action | ADMIN | MANAGER | MEMBER |
|---|---|---|---|
| Manage users | ✅ | ❌ | ❌ |
| Create/delete projects | ✅ | ✅ | ❌ |
| Create/delete tasks | ✅ | ✅ | ❌ |
| View tasks | ✅ | ✅ | Own only |
| Update task status | ✅ | ✅ | Own only |

RBAC is enforced at the **middleware level** via `authenticate` + `authorize` — never inside controller logic.

---

## ✅ Task Status Transitions

Status changes are strictly enforced server-side:

```
TODO → IN_PROGRESS → IN_REVIEW → DONE
         ↘              ↘
                    BLOCKED (reachable from any active state)
BLOCKED → IN_PROGRESS (resume)
```

Free-form status updates are rejected with `INVALID_TRANSITION`.

---

## 📋 API Endpoints

### Users
| Endpoint | Method | Role Required |
|---|---|---|
| /api/users | GET | ADMIN, MANAGER |
| /api/users | POST | ADMIN |
| /api/users/:id/role | PATCH | ADMIN |
| /api/users/:id | DELETE | ADMIN |

### Projects
| Endpoint | Method | Role Required |
|---|---|---|
| /api/projects | GET | ALL |
| /api/projects | POST | ADMIN, MANAGER |

### Tasks
| Endpoint | Method | Role Required |
|---|---|---|
| /api/tasks | GET | ALL |
| /api/tasks | POST | ADMIN, MANAGER |
| /api/tasks/:id | GET | ALL |
| /api/tasks/:id | PATCH | ALL |
| /api/tasks/:id/status | PATCH | ALL |
| /api/tasks/:id | DELETE | ADMIN, MANAGER |

---

## ⚡ Caching Strategy

Redis is used to cache task list results **per assignee**.

**Cache key:** `tasks:assignee:<assigneeId>`
**TTL:** 5 minutes (300 seconds)

**Invalidation triggers:**
- A task is created with that assignee
- A task assigned to that user is updated
- A task's assignee is changed (invalidates both old and new assignee cache)
- A task assigned to that user is deleted
- A task's status is updated

This approach ensures MEMBERs always get fresh data after any change to their tasks, while avoiding redundant DB queries on repeated list calls.

---

## 🗄️ Database Design Decision

**Why UUID primary keys instead of auto-increment integers?**

UUIDs (`gen_random_uuid()`) were chosen for all primary keys because:
1. IDs are safe to expose in URLs — they reveal no information about record count or order
2. No collision risk when merging data across environments
3. Industry standard for multi-tenant SaaS applications

**Indexes added:**
- `users(email)` — login lookup
- `users(organization_id)` — filter users by org
- `tasks(status)` — filter tasks by status
- `tasks(assignee_id)` — filter tasks by assignee (also the cache key)
- `tasks(due_date)` — sort/filter by due date
- `tasks(organization_id)` — scope all queries to org

---

## 🔧 Error Response Format

All errors follow a consistent format:

```json
{
  "status": 400,
  "code": "VALIDATION_ERROR",
  "message": "due_date must be a future date"
}
```

---

## 🔮 What I Would Improve Given More Time

1. **Tests** — unit tests for status transition logic, integration tests for auth flow
2. **Rate limiting** — prevent brute force on login endpoint
3. **Pagination on all list endpoints** — projects currently returns all records
4. **WebSocket notifications** — real-time updates when task status changes
5. **Soft deletes** — archive tasks instead of hard delete for audit trail
6. **Refresh token family tracking** — detect token theft via reuse detection
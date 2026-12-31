# DALLS Architecture

## Current runtime

```text
React + Vite + Capacitor client
        │ HTTPS/JSON API (Bearer JWT)
        ▼
Express API
  ├─ Authentication and request validation
  ├─ User-scoped application services
  ├─ Optional AI provider (Groq or local Ollama)
  └─ Supabase JavaScript client
        │
        ▼
Supabase Postgres
```

Supabase Postgres is the only database used by the current backend. Prisma,
Redis, and a WebSocket server are not part of the current runtime.

## Request flow

1. The client calls the Express API with JSON and, for protected routes, a
   `Bearer` token.
2. Authentication middleware validates the API JWT and loads the user's
   account from Supabase.
3. Route controllers call service functions, which read and write Supabase
   tables.
4. Services scope account data by the authenticated user ID.
5. The API returns JSON responses; React renders values through JSX.

The backend uses a server-side Supabase key. Keep it out of the frontend and
never expose it as a `VITE_*` environment variable. Since a server-side
Supabase key bypasses Row Level Security, API authentication and ownership
checks are critical; enable and test RLS policies as defense in depth before
allowing direct client access to tables.

## Code layout

```text
backend/src/
  app.js                 Express middleware and route registration
  server.js              Environment loading and HTTP server
  controllers/           HTTP request/response handlers
  middleware/            Authentication, validation, and security headers
  routes/                API route definitions
  services/              Supabase data operations and AI integrations
  utils/                 JWT and database error helpers

DALLS/src/
  App.jsx                Mobile app shell and screen routing
  context/               App state, navigation, and auth session
  screens/               Application screens
  services/api.js        HTTP client and API endpoint methods
```

## Configuration

Copy `backend/.env.example` to `backend/.env` and supply:

- `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`
- A unique `JWT_SECRET` (at least 32 characters in production)
- `PORT` (defaults to `5050`)
- `CORS_ORIGINS` for production web origins
- `GROQ_API_KEY` if AI routes are needed

The client uses `VITE_API_URL` to select the API endpoint. Never place
server-side credentials in the client environment.

## Database schema

[`DALLS_SCHEMA.sql`](DALLS_SCHEMA.sql) describes an initial Supabase Postgres
schema. It is not a migration system. Review it against the deployed database
before applying changes, and use managed SQL migrations for future schema
updates.

## Validation

- Backend: `cd backend; npm test -- --runInBand`
- Frontend build: `cd DALLS; npm run build`
- Browser flows: `cd DALLS; npm run test:e2e` (requires a running API and a
  configured test database)

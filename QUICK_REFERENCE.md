# DALLS Quick Reference

## Local setup

The backend uses Supabase Postgres and listens on port `5050` by default.
Configuration details are in [`DALLS/QUICK_START_GUIDE.md`](DALLS/QUICK_START_GUIDE.md).

```powershell
cd backend
Copy-Item .env.example .env
# Fill in Supabase URL/key and a unique JWT_SECRET in .env
npm ci
npm run dev
```

In another terminal:

```powershell
cd DALLS
npm ci
npm run dev
```

The web app is at `http://localhost:5173`; the API health check is
`http://localhost:5050/health`.

## Useful commands

```powershell
# Backend
cd backend
npm test -- --runInBand

# Frontend
cd DALLS
npm run build
npm run test:e2e
npm run sync
```

End-to-end tests require a running API and a configured Supabase project.

## Environment variables

Backend variables are documented in `backend/.env.example`:

- `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` — server-only Supabase credentials
- `JWT_SECRET` and `JWT_EXPIRES_IN` — API authentication
- `PORT` — API port, default `5050`
- `CORS_ORIGINS` — comma-separated web origins allowed to call the API
- `GROQ_API_KEY` and `GROQ_MODEL` — optional AI provider configuration

The client can set `VITE_API_URL` in `DALLS/.env`. Never expose
`SUPABASE_SERVICE_ROLE_KEY` or other server secrets through a `VITE_*` variable.

## Database

Supabase Postgres is the only database in the current runtime. The initial
schema reference is [`DALLS_SCHEMA.sql`](DALLS_SCHEMA.sql). Do not apply it to
an existing database without first reviewing the SQL and backing up data.

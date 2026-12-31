# DALLS Quick Start

DALLS is a React + Capacitor client backed by an Express API. The API uses
Supabase Postgres through the Supabase JavaScript client; Prisma and a local
Postgres/Redis stack are not part of the current runtime.

## Requirements

- Node.js 18 or newer
- npm
- A Supabase project
- A Groq API key for AI endpoints (optional for core task management)

## Configure Supabase and the API

1. In Supabase, create a project and ensure its schema matches
   [`DALLS_SCHEMA.sql`](../DALLS_SCHEMA.sql). Do not run that initial schema
   script against a project that already contains production data.
2. Copy `backend/.env.example` to `backend/.env`.
3. Configure `SUPABASE_URL` and the server-side Supabase key in `backend/.env`.
   Keep this key on the server only; never put it in a `VITE_*` variable or
   commit it.
4. Generate a unique random `JWT_SECRET` of at least 32 characters. Configure
   `GROQ_API_KEY` if you want to use AI endpoints.
5. Set `CORS_ORIGINS` to the exact comma-separated web origins that will access
   the API. The example includes local Vite and Capacitor origins.
   Production startup requires an explicit `CORS_ORIGINS` value.

The backend authenticates its own JWTs and queries Supabase using its
server-side key. Keep user ownership checks in the API and never expose the
server-side key to the mobile or web client.

## Install and run

In one terminal:

```powershell
cd backend
npm ci
npm run dev
```

In another terminal:

```powershell
cd DALLS
npm ci
npm run dev
```

By default, the API listens on `http://localhost:5050` and Vite serves the app
on `http://localhost:5173`. To override the API URL for the client, set
`VITE_API_URL` in `DALLS/.env`.

Check that the API is available:

```powershell
Invoke-RestMethod http://localhost:5050/health
```

## Validate

Backend unit and controller tests:

```powershell
cd backend
npm test -- --runInBand
```

Frontend production build:

```powershell
cd DALLS
npm run build
```

Cypress end-to-end flows require the API, configured Supabase project, and
working test credentials:

```powershell
cd DALLS
npm run test:e2e
```

## Android

```powershell
cd DALLS
npm run sync
npm run open:android
```

Use Android Studio to run the app on a device or emulator. Ensure the API URL
in the mobile build points to a host reachable from that device.

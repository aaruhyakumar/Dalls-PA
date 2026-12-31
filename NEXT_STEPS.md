# DALLS: Next Steps

## Before using shared credentials

The Supabase server key was exposed in the earlier conversation output. Revoke
and replace it in the Supabase project settings, then update the server-side
`SUPABASE_SERVICE_ROLE_KEY` in your local and deployed backend environments.
Never use that key in the mobile/web client. Also replace `JWT_SECRET` with a
unique random value; rotating it invalidates existing API tokens.

## Run locally

1. Follow [`DALLS/QUICK_START_GUIDE.md`](DALLS/QUICK_START_GUIDE.md).
2. Set up `backend/.env` from `backend/.env.example`, including the Supabase URL,
   server-side service role key, and a unique JWT secret.
3. Start the API with `cd backend; npm run dev`.
4. Start the app with `cd DALLS; npm run dev`.
5. Check `http://localhost:5050/health`.

## Validate changes

```powershell
cd backend
npm test -- --runInBand

cd ..\DALLS
npm run build
```

The Cypress flows need a running API, a configured Supabase project, and a
test account. They should use test data and credentials, never production
accounts.

## Before production

- Configure production `CORS_ORIGINS`.
- Use HTTPS for the API and frontend.
- Verify API ownership checks and Supabase Row Level Security policies.
- Keep server-side Supabase and AI-provider keys out of frontend builds.
- Configure monitoring, backups, and a managed database migration process.

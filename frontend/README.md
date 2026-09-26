# CareerOS Web

The CareerOS web client (ARCH-002). React + TypeScript on Vite, talking to
the backend in `../backend` over its `/api/v1` HTTP API. Design rationale:
[DESIGN.md](DESIGN.md).

## Run locally

```bash
# 1. Backend (port 4000). DB_PATH keeps data between restarts; omit it for an in-memory DB.
cd backend
npm install
DB_PATH=./careeros.sqlite npm run dev

# 2. Web client (port 5173), in a second terminal
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. The dev server proxies `/api` and `/health` to
the backend, so the browser only ever talks to one origin. Set `API_TARGET`
to point the proxy at a different backend.

Email isn't wired to a provider yet: verification and password-reset links
are printed in the backend's console (`[email-stub] …`).

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm test` | Unit and component tests (Vitest + Testing Library) |
| `npm run typecheck` | Type-checks app code and build config |
| `npm run build` | Type-check, then production build into `dist/` |
| `npm run preview` | Serve the production build (with the same API proxy) |

## Layout

```
src/
  app/            routes, providers, app shell
  features/       one folder per product area: auth, landing, dashboard,
                  applications, career-memory, profile — each owns its API
                  hooks, pages and styles
  components/     shared UI primitives and the 3D orbit (lazy-loaded)
  services/api/   the single HTTP client: auth, token refresh, error normalization
  styles/         design tokens and base styles
  types/          the backend's JSON contracts as the client sees them
```

## Sessions

The access token lives only in memory. The refresh token lives only in an
HttpOnly, SameSite=Strict cookie set by the backend for requests carrying
`X-CareerOS-Client: web`, so page scripts can never read it; reloads restore
the session through it.

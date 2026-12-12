# Web SSH Client

Browser-based SSH terminal for websshclient.com. See SPEC.md for scope and architecture, CLAUDE.md for agent rules.

- `npm run dev` / `npm run build && npm start`: Next.js site plus the `/relay` WebSocket on one port (`server.mjs`).
- `npm run build:wasm`: rebuilds `public/ssh.wasm` from `wasm/` (needs Go).
- `npm test`: address guard and limiter tests.

Environment: `PORT`, `SITE_URL` (default https://websshclient.com), `TRUST_PROXY=1` behind a reverse proxy that appends X-Forwarded-For, `ALLOWED_ORIGINS` (comma-separated) to override the same-host Origin check.

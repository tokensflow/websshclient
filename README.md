# Web SSH Client

Browser-based SSH terminal for websshclient.com. See SPEC.md for scope and architecture, CLAUDE.md for agent rules.

- `npm run deploy`: production on Cloudflare (static export plus the relay Worker, `worker/index.mjs`). Needs `CLOUDFLARE_API_TOKEN`.
- `docker build -t websshclient . && docker run -p 3000:3000 -v ./data:/data -e BASE_URL=http://localhost:3000 websshclient`: the self-hosted image (site, `/relay`, and `/api/health` in one Node process). Docs: /self-hosted.
- `npm run dev` / `npm run build && npm start`: the same Node server (`server.mjs`) without Docker.
- `npm run build:wasm`: rebuilds `public/ssh.wasm` from `wasm/` (needs Go).
- `npm test`: address guard and limiter tests.

Self-hosted settings: see `.env.example`. `BASE_URL` is required in production; `npm run dev` defaults it to http://localhost:3000.

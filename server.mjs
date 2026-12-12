// Serves the Next.js site and the SSH relay WebSocket on one port.
// Deploy on a long-running host (VPS, Fly.io, Railway), not serverless.
import { createServer } from "node:http";
import next from "next";
import { createRelay } from "./relay/relay.mjs";

const port = parseInt(process.env.PORT || "3000", 10);
const dev = process.env.NODE_ENV !== "production";
const app = next({ dev });
const handle = app.getRequestHandler();
const relay = createRelay();

await app.prepare();
const nextUpgrade = app.getUpgradeHandler();
const server = createServer((req, res) => handle(req, res));
server.on("upgrade", (req, socket, head) => {
  if (!relay(req, socket, head)) nextUpgrade(req, socket, head);
});
server.listen(port, () => {
  console.log(`> Listening on http://localhost:${port} (${dev ? "development" : "production"})`);
});

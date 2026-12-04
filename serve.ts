// Farlight Survey — tiny local static file server (Node 22+, stdlib only).
//
//   node serve.ts            # serves http://localhost:8080
//   PORT=3000 node serve.ts  # or pick your own port

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(new URL(".", import.meta.url)));
const PORT = Number(process.env.PORT ?? 8080);

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};

const server = createServer(async (req, res) => {
  try {
    const raw = decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname);
    if (raw === "/") {
      res.writeHead(302, { Location: "/game/" });
      res.end();
      return;
    }
    const path = raw.endsWith("/") ? `${raw}index.html` : raw;
    const file = join(ROOT, path);
    if (!file.startsWith(ROOT)) {
      res.writeHead(403);
      res.end("forbidden");
      return;
    }
    const data = await readFile(file);
    res.writeHead(200, { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream" });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end("not found");
  }
});

server.listen(PORT, () => console.log(`Farlight Survey at http://localhost:${PORT}/`));

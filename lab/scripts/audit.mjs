import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const html = read("public/index.html");
const app = read("public/app.js");
const css = read("public/styles.css");
const server = read("server.js");

const ids = [...html.matchAll(/\\bid=["']([^"']+)["']/g)].map((match) => match[1]);
assert.equal(new Set(ids).size, ids.length, "HTML contains duplicate IDs");

const views = new Set([...html.matchAll(/\\bid=["']view-([^"']+)["']/g)].map((match) => match[1]));
const targets = new Set([...html.matchAll(/data-view=["']([^"']+)["']/g)].map((match) => match[1]));
for (const target of targets) assert(views.has(target), `data-view="${target}" has no matching view`);

const listeners = [...app.matchAll(/\\bon\\(\\s*['"]#([^'"]+)['"]/g)].map((match) => match[1]);
for (const id of listeners) assert(ids.includes(id), `Event listener references missing #${id}`);

for (const endpoint of ["/api/chat", "/api/health", "/api/analytics/open", "/api/admin/stats"]) {
  assert(app.includes(endpoint), `Client no longer declares ${endpoint}`);
  assert(server.includes(endpoint), `LAB server is missing ${endpoint}`);
}

assert(server.includes('pathname === "/health"'), "Railway /health endpoint is missing");
assert(server.includes('process.env.ENABLE_TELEGRAM_BOT === "true"'), "Telegram bot must be opt-in in LAB");
assert(server.includes('process.env.LAB_ALLOW_UNAUTHENTICATED_CHAT !== "true"'), "LAB chat auth guard is missing");
assert(!server.includes("vortex-ai-production-202dd523.up.railway.app"), "LAB server must not contain a production webhook fallback");
assert(html.includes('/styles.css?v=23'), "Expected current VORTEX stylesheet cache key");
assert(html.includes('/app.js?v=24'), "Expected current VORTEX script cache key");
assert(css.length > 10000, "VORTEX stylesheet unexpectedly small");
assert(app.length > 30000, "VORTEX client unexpectedly small");

console.log(JSON.stringify({
  ok: true,
  htmlIds: ids.length,
  views: [...views],
  eventBindings: listeners.length,
  apiEndpoints: ["/api/chat", "/api/health", "/api/analytics/open", "/api/admin/stats"],
  cssBytes: css.length,
  appBytes: app.length
}, null, 2));

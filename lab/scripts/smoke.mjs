import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const port = 31000 + (process.pid % 12000);
const origin = "http://127.0.0.1:" + port;
const child = spawn(process.execPath, ["server.js"], {
  cwd: root,
  env: {
    ...process.env,
    PORT: String(port),
    ENABLE_TELEGRAM_BOT: "false",
    LAB_ALLOW_UNAUTHENTICATED_CHAT: "false"
  },
  stdio: ["ignore", "pipe", "pipe"]
});

let stderr = "";
child.stderr.on("data", (chunk) => { stderr += chunk.toString(); });

async function get(pathname, options) {
  return fetch(origin + pathname, options);
}

try {
  let ready = false;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    if (child.exitCode !== null) throw new Error("LAB server exited early: " + stderr);
    try {
      const response = await get("/health");
      if (response.ok) { ready = true; break; }
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  assert(ready, "LAB server did not become ready");

  const health = await get("/health");
  assert.equal(health.status, 200);
  assert.equal((await health.json()).ok, true);

  const apiHealth = await get("/api/health");
  assert.equal(apiHealth.status, 200);
  assert.equal((await apiHealth.json()).ok, true);

  const home = await get("/");
  assert.equal(home.status, 200);
  const homeHtml = await home.text();
  assert(homeHtml.includes("<title>VORTEX AI</title>"));
  assert(homeHtml.includes('class="view active" id="view-assistant"'));
  assert(homeHtml.includes('data-view="assistant"><span class="nav-icon">✳</span><span>AI-ассистент</span>'));
  assert(!homeHtml.includes('<nav class="mobile-nav"'));
  assert(homeHtml.includes('data-legal="faq"'));
  assert(homeHtml.includes('data-legal="terms"'));
  assert(homeHtml.includes('data-legal="privacy"'));
  assert(homeHtml.includes('id="legalDialog"'));

  const moduleAsset = await get("/modules/dom.js");
  assert.equal(moduleAsset.status, 200);
  assert((await moduleAsset.text()).includes("createDOM"));

  for (const [asset, marker] of [
    ["/modules/features/appearance.js", "createAppearanceFeature"],
    ["/modules/features/planner.js", "createPlannerFeature"],
    ["/modules/features/projects.js", "createProjectsFeature"],
    ["/modules/features/translation.js", "createTranslationFeature"]
  ]) {
    const response = await get(asset);
    assert.equal(response.status, 200, "Missing module asset " + asset);
    assert((await response.text()).includes(marker), "Invalid module asset " + asset);
  }

  const getChat = await get("/api/chat");
  assert.equal(getChat.status, 405);

  const postChat = await get("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages: [{ role: "user", text: "smoke test" }] })
  });
  assert.equal(postChat.status, 401, "Chat API must require a verified Telegram session");

  const analytics = await get("/api/analytics/open", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ event: "panel_open", initData: "" })
  });
  assert.equal(analytics.status, 401, "Analytics must reject an unverified session");

  const admin = await get("/api/admin/stats");
  assert.equal(admin.status, 403, "Admin statistics must reject unauthenticated access");

  console.log("VORTEX LAB smoke tests passed: health, API health, static page, ES module asset, method guard, chat auth, analytics auth, admin auth.");
} finally {
  child.kill("SIGTERM");
}

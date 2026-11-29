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
const api = read("public/modules/api.js");
const dom = read("public/modules/dom.js");
const storage = read("public/modules/storage.js");
const appearance = read("public/modules/features/appearance.js");
const planner = read("public/modules/features/planner.js");
const projects = read("public/modules/features/projects.js");
const translation = read("public/modules/features/translation.js");

const ids = [...html.matchAll(/\bid=["']([^"']+)["']/g)].map((match) => match[1]);
assert.equal(new Set(ids).size, ids.length, "HTML contains duplicate IDs");
const views = new Set([...html.matchAll(/\bid=["']view-([^"']+)["']/g)].map((match) => match[1]));
const targets = new Set([...html.matchAll(/data-view=["']([^"']+)["']/g)].map((match) => match[1]));
for (const target of targets) assert(views.has(target), "data-view=" + target + " has no matching view");
const listeners = [...app.matchAll(/\bon\(\s*['"]#([^'"]+)['"]/g)].map((match) => match[1]);
for (const id of listeners) assert(ids.includes(id), "Event listener references missing #" + id);

for (const endpoint of ["/api/chat", "/api/health", "/api/analytics/open", "/api/admin/stats"]) {
  assert(api.includes(endpoint), "Client API module no longer declares " + endpoint);
  assert(server.includes(endpoint), "LAB server is missing " + endpoint);
}
assert(server.includes('pathname === "/health"'), "Railway /health endpoint is missing");
assert(server.includes('process.env.ENABLE_TELEGRAM_BOT === "true"'), "Telegram bot must be opt-in in LAB");
assert(server.includes('process.env.LAB_ALLOW_UNAUTHENTICATED_CHAT !== "true"'), "LAB chat auth guard is missing");
assert(!server.includes("vortex-ai-production-202dd523.up.railway.app") && !server.includes("https://kqxwx.github.io"), "LAB server must not allow production origins");
assert(html.includes('/styles.css?v=27'), "Expected current VORTEX stylesheet cache key");
assert(html.includes('type="module" src="/app.js?v=34"'), "Expected modular VORTEX script entrypoint");
assert(html.includes('id="view-assistant" class="view active"') || html.includes('class="view active" id="view-assistant"'), "AI assistant must be the initial view");
assert(html.includes('data-view="assistant"><span class="nav-icon">✳</span><span>AI-ассистент</span>'), "Sidebar must lead with the AI assistant");
assert(!html.includes('<span>Главная</span>') && !html.includes('<small>Обучение</small>') && !html.includes('<nav class="mobile-nav"'), "Legacy dashboard navigation must be removed");
assert(app.includes("начинай сразу с сути") && app.includes("обычно 1–4 предложения"), "Concise assistant instructions are missing");
assert(css.includes(".view:not(#view-assistant)") && css.includes(".agent-mode-wrap{display:none!important}"), "Focused assistant layout rules are missing");
assert(css.length > 10000 && app.length > 30000, "VORTEX client assets unexpectedly small");
assert(html.includes('data-legal="faq"') && html.includes('data-legal="terms"') && html.includes('data-legal="privacy"'), "Footer legal links are missing");
assert(html.includes('id="legalDialog"') && html.includes('id="legalBody"'), "Legal dialog container is missing");
assert(app.includes("legalDocuments") && app.includes("Политика конфиденциальности") && app.includes("Пользовательское соглашение"), "Legal document content is missing");
assert(app.includes("$(`[data-legal]`)")===false && app.includes("$([data-legal])")===false, "Invalid selector guard");
assert(app.includes("$(`[data-legal]`)")===false && app.includes("$\u0027[data-legal]\u0027).forEach(button=>button.addEventListener"), "Legal buttons must bind directly to each button element");
assert(css.includes(".footer-legal") && css.includes(".legal-dialog"), "Legal footer styles are missing");
assert(app.includes("./modules/dom.js") && dom.includes("createDOM"), "DOM module is not wired");
assert(app.includes("./modules/storage.js") && storage.includes("createStorage"), "Storage module is not wired");
assert(app.includes("./modules/api.js") && api.includes("requestJSON"), "API module is not wired");
assert(app.includes("./modules/features/appearance.js") && appearance.includes("createAppearanceFeature"), "Appearance feature is not wired");
assert(app.includes("./modules/features/planner.js") && planner.includes("createPlannerFeature"), "Planner feature is not wired");
assert(app.includes("./modules/features/projects.js") && projects.includes("createProjectsFeature"), "Projects feature is not wired");
assert(app.includes("./modules/features/translation.js") && translation.includes("createTranslationFeature"), "Translation feature is not wired");

console.log(JSON.stringify({
  ok: true,
  htmlIds: ids.length,
  views: [...views],
  eventBindings: listeners.length,
  apiEndpoints: ["/api/chat", "/api/health", "/api/analytics/open", "/api/admin/stats"],
  modularFiles: 7,
  cssBytes: css.length,
  appBytes: app.length
}, null, 2));

import fs from "node:fs";
const app=fs.readFileSync("app.js","utf8");
const html=fs.readFileSync("index.html","utf8");
const css=fs.readFileSync("styles.css","utf8");
const server=fs.readFileSync("server.js","utf8");
const checks=[
 ["AI assistant is the initial view",html.includes('<section class="view active" id="view-assistant">')],
 ["Home dashboard remains available",html.includes('<section class="view" id="view-home">')&&html.includes('data-view="home"')],
 ["Admin item is hidden by default",/id="adminNavItem"[^>]*hidden/.test(html)],
 ["Admin username is server allowlisted",server.includes('const ADMIN_TELEGRAM_USERNAME = "paxexe";')&&server.includes("function isAdminUser(user)")],
 ["Admin statistics endpoint enforces the allowlist",server.includes('if(!isAdminUser(user))return send(res,403')],
 ["Admin UI is revealed only by verified server response",app.includes("if(data.admin){$('#adminNavItem').hidden=false}")],
 ["Universal assistant prompt is server-enforced",server.includes("const CHAT_SYSTEM_PROMPT")&&server.includes("prepared.image,instructions)")],
 ["Telegram bot has universal assistant instructions",server.includes("Ты универсальный помощник: помогай с программированием")],
 ["FAQ, terms and privacy controls exist",html.includes('data-legal="faq"')&&html.includes('data-legal="terms"')&&html.includes('data-legal="privacy"')],
 ["Legal modal click handlers exist",app.includes("Array.from(document.querySelectorAll('[data-legal]'))")&&app.includes("on('#legalClose','click'")],
 ["Legal modal styles are present",css.includes(".legal-dialog::backdrop")&&css.includes(".footer-legal button")],
 ["Asset cache versions are updated",html.includes("/app.js?v=23")&&html.includes("/styles.css?v=28")]
];
for(const [name,ok] of checks)console.log((ok?"PASS ":"FAIL ")+name);
if(checks.some(([,ok])=>!ok))process.exit(1);

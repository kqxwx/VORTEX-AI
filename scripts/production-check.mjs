import fs from "node:fs";
const app=fs.readFileSync("app.js","utf8");
const html=fs.readFileSync("index.html","utf8");
const css=fs.readFileSync("styles.css","utf8");
const server=fs.readFileSync("server.js","utf8");
const checks=[
 ["AI assistant is the initial view",/<section class="view active" id="view-assistant">/.test(html)],
 ["Home dashboard remains available without a redundant navigation item",/<section class="view" id="view-home">/.test(html)&&!html.includes('class="nav-link" data-view="home"')&&!html.includes('<small>Главная</small>')],
 ["All primary views have navigation targets",["assistant","secretary","study","planner","translate","projects","play","profile","settings"].every(id=>html.includes('id="view-'+id+'"')&&html.includes('data-view="'+id+'"'))],
 ["Admin item is hidden by default",/id="adminNavItem"[^>]*hidden/.test(html)],
 ["Admin username is server allowlisted",server.includes('const ADMIN_TELEGRAM_USERNAME = "paxexe";')&&server.includes("function isAdminUser(user)")],
 ["Admin statistics endpoint enforces the allowlist",server.includes("if(!isAdminUser(user))return send(res,403")],
 ["Admin UI is revealed only by verified server response",app.includes("if(data.admin){$('#adminNavItem').hidden=false}")],
 ["Universal assistant prompt is server-enforced",server.includes("const CHAT_SYSTEM_PROMPT")&&server.includes("prepared.image,instructions)")],
 ["Telegram bot has universal assistant instructions",server.includes("Ты универсальный помощник: помогай с программированием")],
 ["Telegram system prompt is passed as Gemini system instruction, not fake user chat history",server.includes("callGemini(model,messages,null,[BOT_SYSTEM_PROMPT,modePrompt,contextAndAccuracyRules].join")&&!server.includes('{role:"user",text:BOT_SYSTEM_PROMPT')],
 ["Telegram follow-up context and numerical verification rules are enforced",server.includes("Короткие реплики «почему?», «как?», «а это?»")&&server.includes("проверь обратным возведением в степень")],
 ["All footer information controls exist",["faq","terms","privacy"].every(id=>html.includes('data-legal="'+id+'"'))],
 ["Legal modal click handlers exist",app.includes("Array.from(document.querySelectorAll('[data-legal]'))")&&app.includes("on('#legalClose','click'")],
 ["Legal modal styles are present",css.includes(".legal-dialog::backdrop")&&css.includes(".footer-legal button")],
 ["Every direct event handler points to an existing element",[...app.matchAll(/on\(['"]#([\w-]+)['"]\s*,\s*['"][\w-]+['"]/g)].every(m=>html.includes('id="'+m[1]+'"'))],
 ["Every data-view target exists",[...html.matchAll(/data-view="([\w-]+)"/g)].every(m=>html.includes('id="view-'+m[1]+'"'))],
 ["Asset cache versions are present and current",/href="\/styles\.css\?v=\d+"/.test(html)&&/src="\/app\.js\?v=\d+"/.test(html)],
 ["Mobile and desktop navigation styles exist",css.includes(".mobile-nav")&&css.includes(".sidebar")&&css.includes(".nav-link.active")],
 ["Responsive layouts prevent horizontal expansion",css.includes("html,body{width:100%;max-width:100%;overflow-x:clip}")&&css.includes("@media(min-width:761px) and (max-width:1100px)")&&css.includes("grid-template-columns:repeat(2,minmax(0,1fr))")],
 ["Font scaling does not zoom or widen the app",!(/body\\[data-font="(?:small|large)"\\].*zoom:(?:\\.94|1\\.08)/.test(css))],
 ["Mobile navigation uses polished SVG icons",html.includes('class="nav-icon" aria-hidden="true"><svg')&&css.includes(".mobile-nav button svg{width:23px;height:23px")],
 ["AI model picker controls and styles exist",html.includes('id="aiModelTrigger"')&&html.includes('id="aiModelMenu"')&&css.includes(".ai-model-menu[hidden]")],
 ["No singleton querySelector results are used as collections",!/(^|[^$])\$\(['"][^'"]+['"]\)\.forEach/m.test(app)],
 ["Theme and Studio collection handlers use querySelectorAll",app.includes("$$('[data-theme-choice]').forEach")&&app.includes("$$('[data-avatar]').forEach")&&app.includes("$$('[data-quiz-answer]').forEach")&&app.includes("$$('[data-studio-key]').forEach")],
];
for(const [name,ok] of checks)console.log((ok?"PASS ":"FAIL ")+name);
if(checks.some(([,ok])=>!ok))process.exit(1);

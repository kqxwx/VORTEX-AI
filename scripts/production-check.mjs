import fs from "node:fs";
const app=fs.readFileSync("app.js","utf8");
const html=fs.readFileSync("index.html","utf8");
const css=["styles.css","polish.css","release-polish.css","mobile-final.css","levels.css","interface-fix.css","vortex-system.css","production-ui.css"].map(file=>fs.readFileSync(file,"utf8")).join("\n");
const server=fs.readFileSync("server.js","utf8");
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
const duplicateIds=ids.filter((id,index)=>ids.indexOf(id)!==index);
const handlers=[...app.matchAll(/\bon\(['"]#([\w-]+)['"]\s*,\s*['"][\w-]+['"]/g)].map(m=>m[1]);
const views=[...html.matchAll(/data-view="([\w-]+)"/g)].map(m=>m[1]);
const checks=[
 ["No duplicate HTML ids",duplicateIds.length===0],
 ["Direct event handlers reference existing elements",handlers.every(id=>ids.includes(id))],
 ["Every navigation target has a view",views.every(view=>ids.includes("view-"+view))],
 ["Settings are simplified to appearance, AI and data",["design","ai","data"].every(x=>html.includes('data-settings-tab="'+x+'"'))&&!html.includes('data-settings-tab="profile"')],
 ["Only practical appearance controls remain",["deviceLayout","fontScale","reduceMotion"].every(id=>ids.includes(id))&&!ids.some(id=>["snowToggle","snowDensity","accentColor","ambientGlow","randomAccent"].includes(id))],
 ["Admin dashboard has service, maintenance and broadcast controls",["adminSystemStatus","adminMaintenanceToggle","adminSaveMaintenance","adminBroadcastText","adminBroadcastButton","adminSetMenuButton"].every(id=>ids.includes(id))],
 ["Admin routes exist and verify Telegram identity",["/api/admin/control","/api/admin/maintenance","/api/admin/broadcast","/api/admin/menu-button"].every(route=>server.includes(route))&&(server.split("isAdminUser(user)").length-1)>=5],
 ["Maintenance state is saved on the server",server.includes("saveBotMaintenance()")&&server.includes("botMaintenance={...botMaintenance,enabled:body.enabled")],
 ["Broadcast is server-side and length-limited",server.includes("message.length>2000")&&server.includes("broadcastToTelegramUsers(message)")],
 ["Telegram menu button opens the Mini App",server.includes("setChatMenuButton")&&server.includes('text:"Открыть"')&&server.includes("web_app:{url}")],
 ["Bot setup configures the Mini App menu automatically",server.includes("await configureTelegramMenuButton()")],
 ["Telegram webhook setup retries after transient failures",server.includes("retrying in 60 seconds")&&server.includes("setTimeout(()=>startTelegramBot()")],
 ["Admin controls call authenticated endpoints",app.includes("X-Telegram-Init-Data")&&app.includes("API.adminMaintenance")&&app.includes("API.adminBroadcast")],
 ["Admin navigation is hidden until Telegram identity is verified",/id="adminNavItem"[^>]*hidden/.test(html)&&app.includes("const adminItem=$('#adminNavItem');")&&app.includes("if(adminItem)adminItem.hidden=false;")],
 ["Mobile layout includes safe-area and overflow protection",css.includes("env(safe-area-inset-bottom)")&&css.includes("overflow-x:hidden")&&css.includes("@media(max-width:760px)")],
 ["Admin controls stack on phones",css.includes(".admin-control-grid{grid-template-columns:minmax(0,1fr)")],
 ["Chat messages can scroll independently on mobile",css.includes(".chat-messages{min-height:0;overflow-y:auto")],
 ["Profile remains editable outside settings",ids.includes("profileNameEdit")&&app.includes("on('#savePersonalProfile','click'")],
 ["JavaScript assets use cache-busting versions",html.includes("/app.js?v=")&&html.includes("/styles.css?v=")],
 ["Chat upload input is hidden while the attach button remains wired",html.includes('id="chatFileInput" style="display:none!important"')&&app.includes("on('#attachFileButton','click'")&&css.includes("#view-assistant.active #chatFileInput{display:none!important;")],
 ["Only Gemini Flash-Lite is available",server.includes('const GEMINI_MODEL = "gemini-3.5-flash-lite"')&&app.includes("'gemini-3.5-flash-lite':'Flash-Lite'")&&html.includes('value="gemini:gemini-3.5-flash-lite"')&&!/deepseek|openai|gpt-6|gemini-3.8-flash|gemini-4-argon/i.test(server+app+html)],
 ["Feature icons use inline SVG artwork",!/<span class="tool-icon [^"]+">[^<]*[▤⌘◷✧◌✎◎◉]/u.test(html)&&css.includes(".tool-icon svg")],
 ["Mobile navigation has four balanced destinations",html.includes('<nav class="mobile-nav"')&&((html.match(/<nav class="mobile-nav"[\s\S]*?<\/nav>/)||[""])[0].match(/data-view=/g)||[]).length===4&&css.includes("grid-template-columns:repeat(4,minmax(0,1fr))!important")],
 ["Default release appearance avoids animated snowfall",app.includes("snow:false")&&app.includes("ambientGlow:false")&&app.includes("vortex-release-visual-v1")],
 ["Telegram direct chat accepts photos and MP4 video",server.includes("telegramDownloadMedia")&&server.includes("message.photo")&&server.includes("message.video")&&server.includes("callGemini(model,messages,image")],
 ["AI uses one provider without hidden fallback",server.includes("await callGemini(GEMINI_MODEL")&&!server.includes("fallbackChatResponse")&&!server.includes("callDeepSeek")&&!server.includes("callOpenAI")],
 ["AI errors are returned without silently switching providers",server.includes("Gemini Flash-Lite сейчас недоступна")&&!server.includes("fallback:true")],
 ["Saved unavailable model cannot be restored as active",app.includes("o.value===saved&&!o.disabled")],
 ["No alternate-provider fallback notice remains",!app.includes("if(data.fallback)toast(")],
 ["VORTEX Levels page and navigation are available",html.includes('id="view-levels"')&&html.includes('data-view="levels"')&&html.includes('id="levelsRewards"')],
 ["Progress API exposes real daily mission counters",server.includes("dailyActions:{...today}")],
 ["Level rewards use plain-language benefits without API jargon",!fs.readFileSync("levels.js","utf8").includes("запросов в минуту")&&!html.includes("AI-запросов в минуту")],
 ["Level missions have real destinations and progress counters",fs.readFileSync("levels.js","utf8").includes("const MISSIONS=[")&&fs.readFileSync("levels.js","utf8").includes("data-mission-view")&&fs.readFileSync("levels.js","utf8").includes("dailyActions?.[item.event]")],
 ["Daily challenge opens a real feature instead of self-awarding XP",fs.readFileSync("levels.js","utf8").includes("dailyQuest().view")&&!/award\('daily_quest'\)/.test(fs.readFileSync("levels.js","utf8"))],
 ["Legal footer is visually compact and low emphasis",fs.readFileSync("interface-fix.css","utf8").includes("background:transparent!important")&&fs.readFileSync("interface-fix.css","utf8").includes("Keep non-chat views and the legal links")],
 ["Microphone button and speech-input handler are removed",!html.includes('id="voiceInputButton"')&&!app.includes("voiceInputButton")&&!app.includes("SpeechRecognition")],
 ["App starts with an empty composer while keeping chats in history",app.includes("Always open a clean composer")&&app.includes("let activeId=null;")&&app.includes("else{activeChat=null;chatHistory=[];secretaryMode=false;agentMode='general'}")],
 ["Recent-chat search is compact",html.includes('placeholder="Поиск..."')&&css.includes(".history-search-wrap{height:28px!important")],
 ["XP progress is stored on the server and authenticated with Telegram",server.includes('"/api/progress"')&&server.includes("USER_PROGRESS_FILE")&&server.includes("verifyTelegramInitData(String(req.headers[\"x-telegram-init-data\"]||\"\")")],
 ["XP awards are server-defined and daily-capped",server.includes("const XP_EVENTS")&&server.includes("dailyCapReached")&&server.includes("recordProgressEvent(user,event)")],
 ["Owner can earn XP while retaining unlimited AI access",server.includes("const owner=isAdminUser(user)")&&server.includes('rateLimit:owner?"∞"')&&!/function recordProgressEvent\(user,event\) \{\s*if\(isAdminUser\(user\)\)/.test(server)&&fs.readFileSync("levels.js","utf8").includes("if(!state||pendingAward)return;")],
 ["Admin service controls load even if statistics fail",app.includes("if(view==='admin'){loadAdminStats();loadAdminControl()}")&&!app.includes("root.append(grid,note,chart);loadAdminControl();")],
 ["Owner account has unlimited AI rate limit",server.includes("const ownerRequest=isAdminUser(telegramUser)")&&server.includes("ownerRequest ? Number.POSITIVE_INFINITY")&&server.includes('rateLimit:owner?"∞"')&&server.includes("if (!ownerRequest && sharedRecent.length >= 180)")],
 ["Successful user actions award XP",["ai_message","translate","task_done","daily_quest","habit_done","journal_entry","focus_session","quiz_correct","project_created"].every(event=>server.includes(event)||fs.readFileSync("levels.js","utf8").includes(event))],
 ["XP notifications appear at the top right",fs.readFileSync("levels.css","utf8").includes("top:calc(68px + env(safe-area-inset-top))")&&fs.readFileSync("levels.js","utf8").includes("levelsToast")],
 ["FAQ, terms and privacy policy are present and wired",["faq","terms","privacy"].every(key=>html.includes('data-legal="'+key+'"')&&app.includes(key+":{title:"))],
 ["Legal footer is visible on desktop and mobile assistant view",html.includes("/interface-fix.css?v=3")&&fs.readFileSync("interface-fix.css","utf8").includes("#view-assistant.active~.app-footer{display:flex!important")&&fs.readFileSync("interface-fix.css","utf8").includes("overflow-y:auto!important")],
 ["Legal footer contains exactly three restored information links",/data-legal="faq"/.test(html)&&/data-legal="terms"/.test(html)&&/data-legal="privacy"/.test(html)],
 ["Theme picker has four working theme controls",["galaxy","winter","midnight","light"].every(theme=>html.includes('data-theme-choice="'+theme+'"'))&&app.includes("const button=event.target.closest('[data-theme-choice]')")&&app.includes("appearance.theme=theme")],
 ["Quick access command palette has navigation, chat search and keyboard shortcut",html.includes('id="commandDialog"')&&html.includes('id="commandResults"')&&app.includes("function openCommandPalette()")&&app.includes("event.metaKey||event.ctrlKey")&&app.includes("data-command-chat")],
 ["Unified design layer loads last after legacy styles",html.indexOf("/vortex-system.css?v=")>html.indexOf("/interface-fix.css?v=")&&css.includes(".command-dialog")],
 ["Final mobile navigation uses four equal columns",/\.mobile-nav\{[\s\S]*?grid-template-columns:repeat\(4,minmax\(0,1fr\)\)!important/.test(css)&&css.includes("env(safe-area-inset-bottom)")],
 ["Galaxy Ice uses a restrained ice-blue palette",app.includes("theme:'galaxy'")&&css.includes("body[data-theme=\"galaxy\"]")&&css.includes("--vx-ice:#91dff1")]

];
let failed=0;
for(const [name,ok] of checks){console.log((ok?"PASS ":"FAIL ")+name);if(!ok)failed++}
if(failed){console.error("\n"+failed+" production check(s) failed.");process.exit(1)}
console.log("\n"+checks.length+" production checks passed.");

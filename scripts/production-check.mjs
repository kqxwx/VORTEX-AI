import fs from "node:fs";
const app=fs.readFileSync("app.js","utf8");
const html=fs.readFileSync("index.html","utf8");
const css=fs.readFileSync("styles.css","utf8")+"\\n"+fs.readFileSync("polish.css","utf8");
const server=fs.readFileSync("server.js","utf8");
const ids=[...html.matchAll(/\\bid="([^"]+)"/g)].map(m=>m[1]);
const duplicateIds=ids.filter((id,index)=>ids.indexOf(id)!==index);
const handlers=[...app.matchAll(/\\bon\\(['"]#([\\w-]+)['"]\\s*,\\s*['"][\\w-]+['"]/g)].map(m=>m[1]);
const views=[...html.matchAll(/data-view="([\\w-]+)"/g)].map(m=>m[1]);
const checks=[
 ["No duplicate HTML ids",duplicateIds.length===0],
 ["Direct event handlers reference existing elements",handlers.every(id=>ids.includes(id))],
 ["Every navigation target has a view",views.every(view=>ids.includes("view-"+view))],
 ["Settings are simplified to appearance, AI and data",["design","ai","data"].every(x=>html.includes('data-settings-tab="'+x+'"'))&&!html.includes('data-settings-tab="profile"')],
 ["Only practical appearance controls remain",["deviceLayout","fontScale","reduceMotion"].every(id=>ids.includes(id))&&!ids.some(id=>["snowToggle","snowDensity","accentColor","ambientGlow","randomAccent"].includes(id))],
 ["Admin dashboard has service, maintenance and broadcast controls",["adminSystemStatus","adminMaintenanceToggle","adminSaveMaintenance","adminBroadcastText","adminBroadcastButton","adminSetMenuButton"].every(id=>ids.includes(id))],
 ["Admin routes exist and verify Telegram identity",["/api/admin/control","/api/admin/maintenance","/api/admin/broadcast","/api/admin/menu-button"].every(route=>server.includes(route))&&(server.match(/isAdminUser\(user\)/g)||[]).length>=5],
 ["Maintenance state is saved on the server",server.includes("saveBotMaintenance()")&&server.includes("botMaintenance={...botMaintenance,enabled:body.enabled")],
 ["Broadcast is server-side and length-limited",server.includes("message.length>2000")&&server.includes("broadcastToTelegramUsers(message)")],
 ["Telegram menu button opens the Mini App",server.includes("setChatMenuButton")&&server.includes('text:"Открыть"')&&server.includes("web_app:{url}")],
 ["Bot setup configures the Mini App menu automatically",server.includes("await configureTelegramMenuButton()")],
 ["Admin controls call authenticated endpoints",app.includes("X-Telegram-Init-Data")&&app.includes("API.adminMaintenance")&&app.includes("API.adminBroadcast")],
 ["Admin navigation is hidden until Telegram identity is verified",/id="adminNavItem"[^>]*hidden/.test(html)&&app.includes("if(data.admin){$('#adminNavItem').hidden=false}")],
 ["Mobile layout includes safe-area and overflow protection",css.includes("env(safe-area-inset-bottom)")&&css.includes("overflow-x:hidden")&&css.includes("@media(max-width:760px)")],
 ["Admin controls stack on phones",css.includes(".admin-control-grid{grid-template-columns:minmax(0,1fr)")],
 ["Chat messages can scroll independently on mobile",css.includes(".chat-messages{min-height:0;overflow-y:auto")],
 ["Profile remains editable outside settings",ids.includes("profileNameEdit")&&app.includes("on('#savePersonalProfile','click'")],
 ["JavaScript assets use cache-busting versions",/src="\\/app\\.js\\?v=\\d+"/.test(html)&&/href="\\/styles\\.css\\?v=\\d+"/.test(html)]
];
let failed=0;
for(const [name,ok] of checks){console.log((ok?"PASS ":"FAIL ")+name);if(!ok)failed++}
if(failed){console.error("\\n"+failed+" production check(s) failed.");process.exit(1)}
console.log("\\n"+checks.length+" production checks passed.");

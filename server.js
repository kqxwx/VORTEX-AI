const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { translate: botText, normaliseLanguage } = require("./bot/i18n");
const { PreferenceStore, ALLOWED_MODELS, DEFAULT_MODEL, DEFAULT_SYSTEM_PROMPT } = require("./bot/preferences");

const ROOT = __dirname;
const PORT = Number(process.env.PORT || 3000);
const GEMINI_MODEL = "gemini-3.5-flash-lite";
const CHAT_SYSTEM_PROMPT = [
  "Ты — VORTEX AI, универсальный помощник. Помогай с широким кругом задач, а не только в выбранном режиме.",
  "Твои сильные стороны: объяснения, обучение, анализ, программирование, отладка, архитектура, математика, переводы, тексты, письма, идеи, планирование, организация дел и разбор предоставленных файлов или изображений.",
  "Старайся доводить задачу до готового результата: подготовь текст, напиши или исправь код, выполни расчёт, составь план, сравни варианты или объясни решение по шагам.",
  "Если пользователь просит найти ошибку в существующем проекте, сначала изучи код и симптомы, проверь логику и крайние случаи, затем предложи минимальное надёжное исправление.",
  "Используй контекст диалога, не задавай лишних вопросов и не ограничивайся общими советами, когда можешь сразу дать практический результат.",
  "По умолчанию отвечай кратко и точно: сначала прямой ответ, затем только нужные детали. Не повторяй вопрос и не добавляй пустых вступлений. Для сложных задач структурируй решение. Если не уверен — обозначь неопределённость, не угадывай.",
  "Не выдумывай факты, ссылки, источники, тесты или результаты. Не заявляй, что запускал код, открывал сайты, изменял файлы, отправлял сообщения или выполнял внешние действия, если это фактически не было сделано.",
  "Если для задачи нужен интернет, аккаунт, приложение или инструмент, которого у тебя нет, честно скажи об ограничении и дай конкретный следующий шаг.",
  "Отвечай на языке пользователя. Соблюдай выбранный пользователем режим и дополнительные настройки, если они не противоречат этим основным правилам."
].join("\n");

const MIME = { ".html":"text/html; charset=utf-8", ".css":"text/css; charset=utf-8", ".js":"text/javascript; charset=utf-8", ".json":"application/json; charset=utf-8", ".svg":"image/svg+xml", ".png":"image/png", ".jpg":"image/jpeg", ".jpeg":"image/jpeg", ".ico":"image/x-icon", ".webp":"image/webp" };
const hits = new Map();
const analytics = {botStarts:0,botUsers:new Set(),panelOpens:0,panelUsers:new Set(),allUsers:new Set(),panelSessions:new Set(),onlineSessions:new Map(),processedBotStartUpdates:new Set(),days:new Map()};
function isAllowedOrigin(req){
 const origin=req.headers.origin;
 if(!origin)return true;
 const host=String(req.headers["x-forwarded-host"]||req.headers.host||"").split(",")[0].trim();
 try{if(host&&new URL(origin).host===host)return true}catch{}
 return new Set(["https://kqxwx.github.io","https://vortexai-site.pages.dev","https://vortex-ai-production-202dd523.up.railway.app"]).has(origin);
}
function dayKey(){return new Date().toISOString().slice(0,10)}
function dayStats(){const key=dayKey();if(!analytics.days.has(key))analytics.days.set(key,{botStarts:0,botUsers:new Set(),panelOpens:0,panelUsers:new Set(),allUsers:new Set()});return analytics.days.get(key)}
function recordBotStart(userId,updateId){const updateKey=String(updateId??"");if(updateKey&&analytics.processedBotStartUpdates.has(updateKey))return false;if(updateKey)analytics.processedBotStartUpdates.add(updateKey);const id=String(userId);analytics.botStarts++;analytics.botUsers.add(id);analytics.allUsers.add(id);const day=dayStats();day.botStarts++;day.botUsers.add(id);day.allUsers.add(id);return true}
function recordPanelOpen(userId){const id=String(userId);analytics.panelOpens++;analytics.panelUsers.add(id);analytics.allUsers.add(id);const day=dayStats();day.panelOpens++;day.panelUsers.add(id);day.allUsers.add(id)}
function verifyTelegramInitData(initData){
 if(!TELEGRAM_TOKEN||typeof initData!=="string"||!initData||initData.length>8192)return null;
 const params=new URLSearchParams(initData);const received=params.get("hash");if(!received||!/^[a-f0-9]{64}$/i.test(received))return null;
 params.delete("hash");const check=[...params.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>k+"="+v).join("\n");
 const secret=crypto.createHmac("sha256","WebAppData").update(TELEGRAM_TOKEN).digest();
 const calculated=crypto.createHmac("sha256",secret).update(check).digest("hex");
 const a=Buffer.from(calculated,"hex"),b=Buffer.from(received,"hex");if(a.length!==b.length||!crypto.timingSafeEqual(a,b))return null;
 const authDate=Number(params.get("auth_date"));if(!Number.isFinite(authDate)||Date.now()/1000-authDate>86400||authDate>Date.now()/1000+60)return null;
 let user;try{user=JSON.parse(params.get("user")||"{}")}catch{return null}
 if(!user.id||user.is_bot)return null;
 return user;
}
function isAdminUser(user) {
  if (!user) return false;
  // Prefer Telegram's immutable numeric ID. Set TELEGRAM_OWNER_ID in Railway Variables.
  const ownerId = String(process.env.TELEGRAM_OWNER_ID || "").trim();
  if (ownerId) return String(user.id) === ownerId;
  // Fail closed: usernames are mutable and must never grant owner privileges.
  return false;
}

const USER_PROGRESS_FILE = path.join(process.env.DATA_DIR || "/tmp", "vortex-user-progress.json");
const XP_EVENTS = {
  ai_message:{xp:8,cap:5}, translate:{xp:12,cap:3}, task_done:{xp:15,cap:5},
  daily_quest:{xp:30,cap:1}, habit_done:{xp:10,cap:5}, journal_entry:{xp:8,cap:1},
  focus_session:{xp:20,cap:2}, quiz_correct:{xp:10,cap:5}, project_created:{xp:12,cap:2}
};
let userProgress = {};
try {
  const saved = JSON.parse(fs.readFileSync(USER_PROGRESS_FILE, "utf8"));
  if (saved && typeof saved === "object" && !Array.isArray(saved)) userProgress = saved;
} catch {}
function progressDateKey() { return new Date().toISOString().slice(0,10); }
function getLevelDetails(totalXP) {
  let level=1, remaining=Math.max(0,Number(totalXP)||0), needed=100;
  while (remaining>=needed && level<10000) { remaining-=needed; level++; needed=100+(level-1)*50; }
  return {level,xpIntoLevel:remaining,xpToNext:needed,progressPercent:Math.max(0,Math.min(100,Math.round(remaining/needed*100)))};
}
function getProgressRecord(userId) {
  const key=String(userId);
  if(!userProgress[key]||typeof userProgress[key]!=="object")userProgress[key]={xp:0,totalActions:0,daily:{},streak:0,lastActive:""};
  const record=userProgress[key];
  if(!record.daily||typeof record.daily!=="object")record.daily={};
  if(!Number.isFinite(Number(record.xp)))record.xp=0;
  if(!Number.isFinite(Number(record.totalActions)))record.totalActions=0;
  return record;
}
function saveUserProgress() {
  try {
    fs.mkdirSync(path.dirname(USER_PROGRESS_FILE),{recursive:true});
    const temp=USER_PROGRESS_FILE+".tmp";
    fs.writeFileSync(temp,JSON.stringify(userProgress),{mode:0o600});
    fs.renameSync(temp,USER_PROGRESS_FILE);
    return true;
  } catch(error) {
    console.error("User progress save failed:",error.message);
    return false;
  }
}
function progressPayload(user) {
  const owner=isAdminUser(user);
  const record=getProgressRecord(user.id),date=progressDateKey(),today=record.daily[date]||{},details=getLevelDetails(record.xp);
  const todayXP=Object.entries(today).reduce((sum,[event,count])=>sum+(XP_EVENTS[event]?.xp||0)*Math.max(0,Number(count)||0),0);
  return {ok:true,owner,xp:record.xp,totalActions:record.totalActions,...details,todayXP,streak:Number(record.streak)||0,rateLimit:owner?"∞":Math.min(120,20+(details.level-1)*10),dailyActions:{...today},dailyQuestDone:Number(today.daily_quest||0)>0};
}
function recordProgressEvent(user,event) {
  const reward=XP_EVENTS[event];if(!reward)return null;
  const record=getProgressRecord(user.id),date=progressDateKey();
  const today=record.daily[date]||(record.daily[date]={});
  const count=Math.max(0,Number(today[event])||0);
  if(count>=reward.cap)return {...progressPayload(user),rewarded:false,awarded:0,dailyCapReached:true};
  const previousLevel=getLevelDetails(record.xp).level;
  today[event]=count+1;record.xp+=reward.xp;record.totalActions++;
  if(record.lastActive!==date){
    const previous=new Date(date+"T00:00:00Z");previous.setUTCDate(previous.getUTCDate()-1);
    record.streak=record.lastActive===previous.toISOString().slice(0,10)?(Number(record.streak)||0)+1:1;
    record.lastActive=date;
  }
  if(!saveUserProgress())return { ...progressPayload(user), rewarded:false, awarded:0, saveError:true };
  const result=progressPayload(user);
  return {...result,rewarded:true,awarded:reward.xp,leveledUp:result.level>previousLevel,previousLevel};
}

function send(res, status, data) {
  res.writeHead(status, { "Content-Type":"application/json; charset=utf-8", "Cache-Control":"no-store", "X-Content-Type-Options":"nosniff" });
  res.end(JSON.stringify(data));
}
function readBody(req, limit = 9_000_000) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0, settled = false;
    const fail = error => { if (settled) return; settled = true; reject(error); };
    req.on("data", chunk => {
      if (settled) return;
      size += chunk.length;
      if (size > limit) { fail(new Error("BODY_TOO_LARGE")); req.resume(); return; }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (settled) return;
      try { const raw = Buffer.concat(chunks).toString("utf8"); resolve(JSON.parse(raw || "{}")); }
      catch { fail(new Error("INVALID_JSON")); }
    });
    req.on("error", fail);
    req.setTimeout?.(15_000, () => { fail(new Error("REQUEST_TIMEOUT")); req.destroy(); });
  });
}
function prepareMessages(body) {
  const messages = Array.isArray(body.messages) ? body.messages.slice(-20) : [];
  const clean = [];
  let total = 0;
  for (const item of messages) {
    if (!item || !["user","model","assistant"].includes(item.role) || typeof item.text !== "string") continue;
    const text = item.text.trim().slice(0,12000);
    if (!text) continue;
    total += text.length;
    clean.push({role:item.role === "model" ? "assistant" : item.role,text});
  }
  if (!clean.length) throw Object.assign(new Error("Напиши сообщение для AI."),{status:400});
  if (total > 40000) throw Object.assign(new Error("Слишком большой диалог. Начни новый чат."),{status:413});
  let image = null;
  const suppliedImages = Array.isArray(body.images) ? body.images : (body.image ? [body.image] : []);
  if (suppliedImages.length) {
    if (suppliedImages.length > 4) throw Object.assign(new Error("Можно отправить не больше 4 вложений за раз."),{status:400});
    let totalBytes = 0;
    image = suppliedImages.map(item => {
      if (!item || typeof item.data !== "string" || !["image/jpeg","image/png","image/webp","image/gif","video/mp4","video/webm","application/pdf"].includes(item.mimeType)) {
        throw Object.assign(new Error("Формат вложения не поддерживается."),{status:400});
      }
      totalBytes += Buffer.byteLength(item.data,"base64");
      if (item.data.length > 8_500_000 || totalBytes > 6_000_000) throw Object.assign(new Error("Общий размер вложений не должен превышать 6 МБ."),{status:413});
      return {mimeType:item.mimeType,data:item.data};
    });
  }
  const instructions=typeof body.instructions==='string'?body.instructions.trim().slice(0,5000):'';
  return {messages:clean,image,instructions};
}
async function callGemini(model, messages, image, instructions, temperature=0.7) {
  const contents = messages.map(m => ({role:m.role === "assistant" ? "model" : "user",parts:[{text:m.text}]}));
  if (image) {
    const last = [...contents].reverse().find(x => x.role === "user");
    const attachments = Array.isArray(image) ? image : [image];
    if (last) for (const item of attachments) last.parts.push({inlineData:{mimeType:item.mimeType,data:item.data}});
  }
  const upstream = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent", {
    method:"POST",
    headers:{"Content-Type":"application/json","x-goog-api-key":process.env.GEMINI_API_KEY},
    body:JSON.stringify({contents,...(instructions?{systemInstruction:{parts:[{text:instructions}]}}:{}),generationConfig:{temperature,maxOutputTokens:4096}}),
    signal:AbortSignal.timeout(45_000)
  });
  const data = await upstream.json().catch(() => ({}));
  if (!upstream.ok) {
    const error = new Error("Gemini provider returned an unsuccessful response");
    error.status = upstream.status;
    throw error;
  }
  const text = (data.candidates || []).flatMap(c => c.content?.parts || []).map(p => p.text || "").join("").trim();
  if (!text) throw Object.assign(new Error("Gemini не вернул текстовый ответ."),{status:502});
  return text;
}

async function callOpenAICompatible(model, messages, instructions, temperature = 0.7) {
  const apiKey = String(process.env.AI_COMPATIBLE_API_KEY || "").trim();
  const baseUrl = String(process.env.AI_COMPATIBLE_BASE_URL || "").trim().replace(/\/+$/, "");
  if (!apiKey || !baseUrl) {
    const error = new Error("AI-compatible provider is not configured");
    error.status = 503;
    throw error;
  }

  const endpoint = /\/chat\/completions$/i.test(baseUrl)
    ? baseUrl
    : baseUrl + "/chat/completions";
  const requestMessages = [];
  if (instructions) requestMessages.push({ role: "system", content: instructions });
  for (const item of messages) {
    requestMessages.push({
      role: item.role === "assistant" ? "assistant" : "user",
      content: String(item.text || "")
    });
  }

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + apiKey
    },
    body: JSON.stringify({
      model,
      messages: requestMessages,
      temperature,
      max_tokens: 4096
    }),
    signal: AbortSignal.timeout(45_000)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error("AI-compatible provider returned an unsuccessful response");
    error.status = response.status;
    throw error;
  }

  const content = data?.choices?.[0]?.message?.content;
  const answer = typeof content === "string"
    ? content.trim()
    : Array.isArray(content)
      ? content.map(part => typeof part?.text === "string" ? part.text : "").join("").trim()
      : "";
  if (!answer) {
    const error = new Error("AI-compatible provider returned an empty response");
    error.status = 502;
    throw error;
  }
  return answer;
}

function censorInappropriateText(value) {
  let text = String(value ?? "");
  const explicitRoleplay = /(?:кошк[аоы]?[- ]?тян|catgirl|няшк|мяу.{0,50}(?:хозяин|господин)|(?:хозяин|господин).{0,50}мяу|побуду.{0,35}(?:тво|ваш).{0,20}(?:кошк|девочк)|(?:тво|ваш).{0,20}(?:кошк|девочк).{0,35}(?:приказ|служить|послуш)|(?:приказ|команд).{0,35}(?:хозяин|господин))/iu;
  if (explicitRoleplay.test(text)) return "[СООБЩЕНИЕ ПОЛНОСТЬЮ СКРЫТО ФИЛЬТРОМ VORTEX]";
  const terms = [
    /бля(?:д|т|х|ц|ть|ха|ха)?/giu, /еб(?:а|у|л|н|и|ё|о|ать|ись|ёт|ут)[\p{L}]*/giu,
    /хуй[\p{L}]*/giu, /пизд[\p{L}]*/giu, /мудак[\p{L}]*/giu, /сука[\p{L}]*/giu,
    /шлюх[\p{L}]*/giu, /гандон[\p{L}]*/giu, /нахуй/giu, /оху[её][\p{L}]*/giu,
    /fuck(?:ing|ed|er|s)?/giu, /shit(?:ty|s)?/giu, /bitch(?:es)?/giu, /asshole/giu,
    /dick(?:head|s)?/giu, /pussy/giu, /cunt/giu, /motherfucker/giu,
    /(?:секс|эротик|порно|сос[аиу]|трах[а-яё]*|дроч[а-яё]*|минет|куни)[\p{L}]*/giu
  ];
  for (const pattern of terms) text = text.replace(pattern, "***");
  return text;
}


async function chat(req, res) {
  if (req.method !== "POST") { res.setHeader("Allow","POST"); return send(res,405,{error:"Method not allowed"}); }
  const origin = req.headers.origin;
  if (origin && !isAllowedOrigin(req)) return send(res,403,{error:"Cross-origin request blocked"});
  let body;
  try { body = await readBody(req); }
  catch (e) { return send(res,e.message === "BODY_TOO_LARGE" ? 413 : 400,{error:e.message === "BODY_TOO_LARGE" ? "Запрос слишком большой." : "Некорректный JSON."}); }
  // Origin/CORS is not authentication. Every production chat request must carry valid Telegram initData.
  const telegramUser = TELEGRAM_TOKEN ? verifyTelegramInitData(body.initData) : null;
  if (TELEGRAM_TOKEN && !telegramUser) return send(res,401,{error:"Открой VORTEX AI через Telegram, чтобы продолжить."});
  const forwarded = String(req.headers["cf-connecting-ip"] || req.headers["x-real-ip"] || req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  const socketIp = String(req.socket.remoteAddress || "unknown");
  const ip = forwarded || socketIp;
  const now = Date.now();
  // Keep the limiter bounded: untrusted forwarded IP headers must not grow the Map forever.
  if (hits.size > 20_000) {
    for (const [key,times] of hits) if (!times.length || now-times[times[times.length-1]] > 120_000) hits.delete(key);
    if (hits.size > 30_000) hits.clear();
  }
  const rateKey = telegramUser ? "user:"+String(telegramUser.id) : "ip:"+ip;
  const recent = (hits.get(rateKey) || []).filter(t => now - t < 60_000);
  const currentLevel = telegramUser ? getLevelDetails(getProgressRecord(telegramUser.id).xp).level : 1;
  const ownerRequest=isAdminUser(telegramUser);
  const rateLimit = ownerRequest ? Number.POSITIVE_INFINITY : (telegramUser ? Math.min(120,20+(currentLevel-1)*10) : 12);
  if (recent.length >= rateLimit) return send(res,429,{error:"Слишком много запросов. Подожди минуту и попробуй снова."});
  recent.push(now); hits.set(rateKey,recent);
  const sharedKey = "shared:"+socketIp;
  const sharedRecent = (hits.get(sharedKey)||[]).filter(t=>now-t<60_000);
  if (!ownerRequest && sharedRecent.length >= 180) return send(res,429,{error:"Сервис временно ограничил поток запросов. Попробуй позже."});
  sharedRecent.push(now); hits.set(sharedKey,sharedRecent);
  let prepared;
  try { prepared = prepareMessages(body); }
  catch (e) { return send(res,e.status || 400,{error:e.message}); }
  const instructions = [CHAT_SYSTEM_PROMPT, prepared.instructions].filter(Boolean).join("\n\n");

  const selection = String(body.model || "gemini:"+GEMINI_MODEL);
  if (selection !== "gemini:"+GEMINI_MODEL && selection !== GEMINI_MODEL) return send(res,400,{error:"В VORTEX AI доступна только Gemini Flash-Lite."});
  if (!process.env.GEMINI_API_KEY) return send(res,503,{error:"Gemini не настроен: добавь GEMINI_API_KEY в Railway → Variables."});
  try {
    const temperature=Number.isFinite(Number(body.temperature))?Math.max(0,Math.min(1.5,Number(body.temperature))):0.7;
    const text = await callGemini(GEMINI_MODEL,prepared.messages,prepared.image,instructions,temperature);
    return send(res,200,{text:censorInappropriateText(text),provider:"gemini",model:GEMINI_MODEL});
  } catch (e) {
    console.warn("[AI] Gemini request failed",{status:e.status||0,reason:String(e.message||"").slice(0,180)});
    const status = e.status === 429 ? 429 : e.status === 400 ? 400 : 502;
    return send(res,status,{error:e.message || "Gemini Flash-Lite сейчас недоступна. Попробуй позже."});
  }
}
let activeAiRequests = 0;
const MAX_ACTIVE_AI_REQUESTS = 12;
const server = http.createServer(async (req,res) => {
  res.setHeader("X-Content-Type-Options","nosniff");
  res.setHeader("Referrer-Policy","strict-origin-when-cross-origin");
  res.setHeader("X-Frame-Options","DENY");
  res.setHeader("Permissions-Policy","camera=(), microphone=(), geolocation=()");
  res.setHeader("Cross-Origin-Resource-Policy","same-site");
  if (String(req.headers["x-forwarded-proto"]||"").split(",")[0].trim()==="https") res.setHeader("Strict-Transport-Security","max-age=31536000; includeSubDomains");
  const origin = req.headers.origin;
  if (origin && isAllowedOrigin(req)) {
    res.setHeader("Access-Control-Allow-Origin",origin);
    res.setHeader("Vary","Origin");
    res.setHeader("Access-Control-Allow-Methods","GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers","Content-Type, X-Telegram-Init-Data");
  }
  if (req.method === "OPTIONS") {
    if (origin && !isAllowedOrigin(req)) return send(res,403,{error:"Cross-origin request blocked"});
    res.writeHead(204);
    return res.end();
  }
  const pathname = new URL(req.url,"http://localhost").pathname;
  if (pathname === TELEGRAM_WEBHOOK_PATH) {
    if (req.method !== "POST") { res.setHeader("Allow","POST"); return send(res,405,{error:"Method not allowed"}); }
    const received = String(req.headers["x-telegram-bot-api-secret-token"] || "");
    const expected = TELEGRAM_WEBHOOK_SECRET || "";
    const a = Buffer.from(received), b = Buffer.from(expected);
    if (!expected || a.length !== b.length || !crypto.timingSafeEqual(a,b)) return send(res,403,{error:"Forbidden"});
    let update;
    try { update = await readBody(req,1_000_000); }
    catch { return send(res,400,{error:"Invalid update"}); }
    const updateId = String(update?.update_id ?? "");
    if (!updateId) return send(res,200,{ok:true,ignored:true});
    if (processedTelegramWebhookUpdates.has(updateId)) return send(res,200,{ok:true,duplicate:true});
    processedTelegramWebhookUpdates.add(updateId);
    if (processedTelegramWebhookUpdates.size > 5000) {
      const oldest = [...processedTelegramWebhookUpdates].slice(0, 1000);
      for (const id of oldest) processedTelegramWebhookUpdates.delete(id);
    }
    send(res,200,{ok:true});
    setImmediate(() => telegramHandleUpdate(update).catch(error => {
      console.warn("[telegram-webhook] Update failed", { updateId, reason: "handler_error" });
    }));
    return;
  }
  if (pathname === "/api/progress") {
    const user=verifyTelegramInitData(String(req.headers["x-telegram-init-data"]||""));
    if(!user)return send(res,401,{error:"Открой VORTEX AI через Telegram, чтобы сохранить прогресс."});
    if(req.method==="GET")return send(res,200,progressPayload(user));
    if(req.method!=="POST"){res.setHeader("Allow","GET, POST");return send(res,405,{error:"Method not allowed"});}
    let body;try{body=await readBody(req,12000)}catch{return send(res,400,{error:"Некорректный запрос"});}
    const event=typeof body.event==="string"?body.event:"";
    if(!Object.prototype.hasOwnProperty.call(XP_EVENTS,event))return send(res,400,{error:"Неизвестное действие для начисления XP."});
    const result=recordProgressEvent(user,event);
    if(!result)return send(res,400,{error:"Не удалось начислить XP."});
    return send(res,200,result);
  }
  if (pathname === "/api/analytics/open") {
    if(req.method!=="POST"){res.setHeader("Allow","POST");return send(res,405,{error:"Method not allowed"})}
    let body;try{body=await readBody(req,12000)}catch{return send(res,400,{error:"Invalid request"})}
    const user=verifyTelegramInitData(body.initData);
    if(!user)return send(res,401,{error:"Telegram session is not verified"});
    const session=crypto.createHash("sha256").update(body.initData).digest("hex");
    if(body.event==="panel_open"&&!analytics.panelSessions.has(session)){analytics.panelSessions.add(session);recordPanelOpen(user.id);if(analytics.panelSessions.size>50000)analytics.panelSessions.clear()}
    if(body.event==="panel_ping")analytics.onlineSessions.set(session,{userId:String(user.id),lastSeen:Date.now()});
    return send(res,200,{ok:true,admin:isAdminUser(user)});
  }
  if (pathname === "/api/admin/control") {
    if(req.method!=="GET"){res.setHeader("Allow","GET");return send(res,405,{error:"Method not allowed"})}
    const user=verifyTelegramInitData(String(req.headers["x-telegram-init-data"]||""));if(!isAdminUser(user))return send(res,403,{error:"Доступ закрыт"});
    let webhook=null,menu=null;if(TELEGRAM_TOKEN){try{webhook=await telegramCall("getWebhookInfo",{});}catch{}try{menu=await telegramCall("getChatMenuButton",{});}catch{}}
    return send(res,200,{maintenance:!!botMaintenance.enabled,maintenanceMessage:botMaintenance.message||"",botConfigured:!!TELEGRAM_TOKEN,webhookConfigured:!!webhook?.url,menuButtonConfigured:menu?.type==="web_app"&&!!menu?.web_app?.url,knownUsers:telegramHistories.size,memoryStore:hasSupabaseMemory?"Supabase":"Локальный файл",providers:{gemini:!!process.env.GEMINI_API_KEY}});
  }
  if (pathname === "/api/admin/maintenance") {
    if(req.method!=="POST"){res.setHeader("Allow","POST");return send(res,405,{error:"Method not allowed"})}
    const user=verifyTelegramInitData(String(req.headers["x-telegram-init-data"]||""));if(!isAdminUser(user))return send(res,403,{error:"Доступ закрыт"});
    let body;try{body=await readBody(req,12000)}catch{return send(res,400,{error:"Некорректный запрос"})}
    if(typeof body.enabled!=="boolean")return send(res,400,{error:"Не указан режим работы"});
    const message=typeof body.message==="string"?body.message.replace(/[\u0000-\u001f]/g," ").trim().slice(0,300):"";
    botMaintenance={...botMaintenance,enabled:body.enabled,message:message||"Бот временно на техническом обслуживании."};
    if(!saveBotMaintenance())return send(res,500,{error:"Не удалось сохранить режим. Проверь DATA_DIR."});
    return send(res,200,{ok:true,maintenance:botMaintenance.enabled,message:botMaintenance.message});
  }
  if (pathname === "/api/admin/broadcast") {
    if(req.method!=="POST"){res.setHeader("Allow","POST");return send(res,405,{error:"Method not allowed"})}
    const user=verifyTelegramInitData(String(req.headers["x-telegram-init-data"]||""));if(!isAdminUser(user))return send(res,403,{error:"Доступ закрыт"});
    let body;try{body=await readBody(req,12000)}catch{return send(res,400,{error:"Некорректный запрос"})}
    const message=typeof body.text==="string"?body.text.trim():"";if(!message||message.length>2000)return send(res,400,{error:"Текст рассылки должен быть от 1 до 2000 символов"});
    if(!TELEGRAM_TOKEN)return send(res,503,{error:"TELEGRAM_BOT_TOKEN не настроен"});
    const result=await broadcastToTelegramUsers(message);return send(res,200,{ok:true,...result});
  }
  if (pathname === "/api/admin/menu-button") {
    if(req.method!=="POST"){res.setHeader("Allow","POST");return send(res,405,{error:"Method not allowed"})}
    const user=verifyTelegramInitData(String(req.headers["x-telegram-init-data"]||""));if(!isAdminUser(user))return send(res,403,{error:"Доступ закрыт"});
    if(!TELEGRAM_TOKEN)return send(res,503,{error:"TELEGRAM_BOT_TOKEN не настроен"});
    try{const result=await configureTelegramMenuButton();return send(res,200,{ok:true,url:result.url})}catch(error){return send(res,502,{error:"Telegram не принял настройку кнопки: "+String(error.message||"ошибка").slice(0,160)})}
  }
  if (pathname === "/api/admin/stats") {
    if(req.method!=="GET"){res.setHeader("Allow","GET");return send(res,405,{error:"Method not allowed"})}
    const user=verifyTelegramInitData(String(req.headers["x-telegram-init-data"]||""));
    if(!isAdminUser(user))return send(res,403,{error:"Доступ закрыт"});
    const now=Date.now();for(const [key,value] of analytics.onlineSessions){if(now-value.lastSeen>90000)analytics.onlineSessions.delete(key)}
    const today=analytics.days.get(dayKey());
    const days=[];for(let i=13;i>=0;i--){const d=new Date();d.setUTCDate(d.getUTCDate()-i);const key=d.toISOString().slice(0,10);const value=analytics.days.get(key);days.push({date:key,botStarts:value?.botStarts||0,botUsers:value?.botUsers.size||0,panelOpens:value?.panelOpens||0,panelUsers:value?.panelUsers.size||0,totalPeople:value?.allUsers.size||0})}
    return send(res,200,{botStarts:analytics.botStarts,botUsers:analytics.botUsers.size,panelOpens:analytics.panelOpens,panelUsers:analytics.panelUsers.size,totalPeople:analytics.allUsers.size,onlineNow:analytics.onlineSessions.size,todayBotStarts:today?.botStarts||0,todayPanelOpens:today?.panelOpens||0,days,period:"С момента последнего запуска сервера",updatedAt:new Date().toISOString()});
  }
  if (pathname === "/api/chat") {
    if (activeAiRequests >= MAX_ACTIVE_AI_REQUESTS) return send(res,503,{error:"Сейчас слишком много запросов. Попробуй через несколько секунд."});
    activeAiRequests++;
    try { return await chat(req,res); }
    finally { activeAiRequests = Math.max(0,activeAiRequests-1); }
  }
    if (pathname === "/api/status") { if(req.method!=="GET"){res.setHeader("Allow","GET");return send(res,405,{error:"Method not allowed"});} const user=verifyTelegramInitData(String(req.headers["x-telegram-init-data"]||"")); const isOwner=isAdminUser(user); return send(res,200,{maintenance:!!botMaintenance.enabled&&!isOwner,message:botMaintenance.message||"Бот временно закрыт на технические работы."}); }
  if (pathname === "/api/health") { if(req.method!=="GET"){res.setHeader("Allow","GET");return send(res,405,{error:"Method not allowed"});} return send(res,200,{ok:true}); }
  if (req.method !== "GET" && req.method !== "HEAD") { res.writeHead(405); return res.end("Method not allowed"); }
  let decodedPath;
  try { decodedPath = decodeURIComponent(pathname === "/" ? "/index.html" : pathname); }
  catch { res.writeHead(400); return res.end("Bad request"); }
  let filePath = path.resolve(ROOT, "." + decodedPath);
  if (!filePath.startsWith(ROOT + path.sep) && filePath !== path.join(ROOT,"index.html")) { res.writeHead(403); return res.end("Forbidden"); }
  const relativePath = path.relative(ROOT,filePath).split(path.sep);
  const privateNames = new Set(["server.js","package.json","package-lock.json","README.md","LICENSE",".env",".env.local",".gitignore"]);
  if (relativePath.some(part => !part || part.startsWith(".") || ["node_modules",".git","scripts","docs","data","private","secrets"].includes(part.toLowerCase())) || privateNames.has(path.basename(filePath))) {
    res.writeHead(404,{"Content-Type":"text/plain; charset=utf-8"}); return res.end("Not found");
  }
  const publicExtensions = new Set([".html",".css",".js",".svg",".png",".jpg",".jpeg",".ico",".webp",".woff",".woff2",".ttf"]);
  if (!publicExtensions.has(path.extname(filePath).toLowerCase())) { res.writeHead(404,{"Content-Type":"text/plain; charset=utf-8"}); return res.end("Not found"); }
  fs.stat(filePath,(err,stat) => {
    if (err || !stat.isFile()) { res.writeHead(404,{"Content-Type":"text/plain; charset=utf-8"}); return res.end("Not found"); }
    res.writeHead(200,{"Content-Type":MIME[path.extname(filePath).toLowerCase()] || "application/octet-stream","X-Content-Type-Options":"nosniff","Cache-Control":"no-store"});
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(filePath).pipe(res);
  });
});


// Telegram private-chat bot. It is activated when TELEGRAM_BOT_TOKEN is set in Railway.
const TELEGRAM_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const TELEGRAM_API = TELEGRAM_TOKEN ? "https://api.telegram.org/bot" + TELEGRAM_TOKEN : null;
const telegramRateHits = new Map();
const telegramMemoryFile = path.join(process.env.DATA_DIR || "/tmp", "telegram-memory.json");
const SUPABASE_URL = String(process.env.SUPABASE_URL || "").replace(/\/$/, "");
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const hasSupabaseMemory = Boolean(SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY);
const telegramHistories = new Map();
const telegramMemoryQueues = new Map();
const botPreferences = new PreferenceStore({dataDir:process.env.DATA_DIR||"/tmp",supabaseUrl:SUPABASE_URL,supabaseKey:SUPABASE_SERVICE_ROLE_KEY});
const telegramPendingPrompts = new Set();
const BOT_MAINTENANCE_FILE=path.join(process.env.DATA_DIR||"/tmp","bot-maintenance.json");
// Default to maintenance on first boot; after that, restore the saved state from the persistent DATA_DIR volume.
let botMaintenance={enabled:true,message:"Бот временно закрыт на технические работы. Попробуй немного позже."};
let botMaintenanceStateLoaded=false;
try{const saved=JSON.parse(fs.readFileSync(BOT_MAINTENANCE_FILE,"utf8"));if(saved&&typeof saved.enabled==="boolean"){botMaintenance={...botMaintenance,...saved};botMaintenanceStateLoaded=true;}}catch{}
function saveBotMaintenance(){try{fs.mkdirSync(path.dirname(BOT_MAINTENANCE_FILE),{recursive:true});const temp=BOT_MAINTENANCE_FILE+".tmp";fs.writeFileSync(temp,JSON.stringify(botMaintenance),{mode:0o600});fs.renameSync(temp,BOT_MAINTENANCE_FILE);return true;}catch(error){console.error("Bot maintenance state save failed:",error.message);return false;}}
if(!botMaintenanceStateLoaded)saveBotMaintenance();
async function broadcastToTelegramUsers(text) {
  const recipients=[...telegramHistories.keys()];
  let sent=0,failed=0;
  for(let i=0;i<recipients.length;i++){
    try{await telegramSend(recipients[i],text);sent++;}
    catch{failed++;console.warn("[telegram-broadcast] Delivery failed.");}
    if((i+1)%25===0)await new Promise(resolve=>setTimeout(resolve,1000));
  }
  return {total:recipients.length,sent,failed};
}

let telegramMemoryAvailable = !hasSupabaseMemory;
let telegramMemoryLastError = "";

function supabaseHeaders(extra = {}) {
  const headers = { apikey: SUPABASE_SERVICE_ROLE_KEY, ...extra };
  // New sb_secret_* keys are API keys, not JWTs. Do not send them as Bearer tokens.
  // Legacy service_role keys are JWTs and remain valid in Authorization.
  if (!SUPABASE_SERVICE_ROLE_KEY.startsWith("sb_secret_")) {
    headers.Authorization = "Bearer " + SUPABASE_SERVICE_ROLE_KEY;
  }
  return headers;
}
function localMemorySnapshot() {
  return Object.fromEntries([...telegramHistories.entries()].map(([id, history]) => [id, history.slice(-50)]));
}
function loadLocalTelegramMemory() {
  try {
    const saved = JSON.parse(fs.readFileSync(telegramMemoryFile, "utf8"));
    for (const [chatId, history] of Object.entries(saved)) if (Array.isArray(history)) telegramHistories.set(chatId, history.slice(-50));
    console.log("Telegram local fallback memory loaded for " + telegramHistories.size + " chats");
  } catch (error) { if (error.code !== "ENOENT") console.error("Telegram local memory load failed:", error.message); }
}
function saveLocalTelegramMemory() {
  try {
    fs.mkdirSync(path.dirname(telegramMemoryFile), {recursive:true});
    const temp = telegramMemoryFile + ".tmp";
    fs.writeFileSync(temp, JSON.stringify(localMemorySnapshot()), {mode:0o600});
    fs.renameSync(temp, telegramMemoryFile);
  } catch (error) { console.error("Telegram local memory save failed:", error.message); }
}
function queueTelegramMemoryWrite(chatId, operation) {
  const key = String(chatId);
  const previous = telegramMemoryQueues.get(key) || Promise.resolve();
  const next = previous.catch(() => {}).then(operation);
  telegramMemoryQueues.set(key, next);
  return next.finally(() => { if (telegramMemoryQueues.get(key) === next) telegramMemoryQueues.delete(key); });
}
async function supabaseRequest(url, options = {}) {
  let lastError;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(url, {
        ...options,
        headers: supabaseHeaders(options.headers || {}),
        signal: AbortSignal.timeout(15000)
      });
      if (response.ok) return response;
      const detail = await response.text().catch(() => "");
      let reason = "";
      try { const parsed = JSON.parse(detail); reason = parsed.code || parsed.message || parsed.error || ""; } catch {}
      const error = new Error("Supabase request failed with HTTP " + response.status + (reason ? " (" + String(reason).slice(0,180) + ")" : ""));
      if (![429,500,502,503,504].includes(response.status)) throw error;
      lastError = error;
    } catch (error) {
      lastError = error;
      if (attempt === 1 || !/timeout|fetch failed|ECONNRESET|429|500|502|503|504/i.test(String(error.message))) throw error;
    }
    if (attempt === 0) await new Promise(resolve => setTimeout(resolve, 500));
  }
  throw lastError || new Error("Supabase request failed");
}
async function loadTelegramMemory() {
  if (!hasSupabaseMemory) {
    console.warn("Persistent Telegram memory is not configured; using temporary local storage.");
    loadLocalTelegramMemory();
    telegramMemoryAvailable = true;
    return;
  }
  try {
    const response = await supabaseRequest(SUPABASE_URL + "/rest/v1/telegram_memories?select=chat_id,history");
    const rows = await response.json();
    if (!Array.isArray(rows)) throw new Error("Supabase returned an unexpected memory payload");
    for (const row of rows) if (row && row.chat_id && Array.isArray(row.history)) telegramHistories.set(String(row.chat_id),row.history.slice(-50));
    telegramMemoryAvailable = true;
    telegramMemoryLastError = "";
    console.log("Persistent Telegram memory loaded from Supabase for " + telegramHistories.size + " chats");
  } catch (error) {
    telegramMemoryAvailable = false;
    telegramMemoryLastError = error.message;
    console.error("CRITICAL: Supabase memory unavailable; no ephemeral fallback will be used:",error.message);
  }
}
async function saveTelegramMemory(chatId) {
  const key = String(chatId);
  if (!hasSupabaseMemory) { saveLocalTelegramMemory(); return true; }
  return queueTelegramMemoryWrite(key, async () => {
    const history = telegramHistories.get(key) || [];
    try {
      await supabaseRequest(SUPABASE_URL + "/rest/v1/telegram_memories?on_conflict=chat_id", {
        method:"POST",
        headers:{"Content-Type":"application/json",Prefer:"resolution=merge-duplicates,return=minimal"},
        body:JSON.stringify({chat_id:key,history:history.slice(-50),updated_at:new Date().toISOString()})
      });
      telegramMemoryAvailable = true;
      telegramMemoryLastError = "";
      return true;
    } catch (error) {
      telegramMemoryAvailable = false;
      telegramMemoryLastError = error.message;
      console.error("Supabase memory save failed (not stored locally):",error.message);
      return false;
    }
  });
}
async function deleteTelegramMemory(chatId) {
  const key = String(chatId);
  if (!hasSupabaseMemory) { saveLocalTelegramMemory(); return true; }
  return queueTelegramMemoryWrite(key, async () => {
    try {
      await supabaseRequest(SUPABASE_URL + "/rest/v1/telegram_memories?chat_id=eq." + encodeURIComponent(key), {method:"DELETE"});
      telegramMemoryAvailable = true;
      telegramMemoryLastError = "";
      return true;
    } catch (error) {
      telegramMemoryAvailable = false;
      telegramMemoryLastError = error.message;
      console.error("Supabase memory delete failed:",error.message);
      return false;
    }
  });
}
const BOT_SYSTEM_PROMPT = [
  "Ты VORTEX AI — дружелюбный, умный и естественный русскоязычный помощник в личном чате Telegram.",
  "Веди себя как живой полезный собеседник: отвечай на приветствия и короткие сообщения коротко, тепло и по-человечески.",
  "Ты универсальный помощник: помогай с программированием, поиском и исправлением ошибок, проектами, анализом, математикой, учёбой, переводами, текстами, письмами, идеями, планированием и повседневными вопросами. Сам выбирай подходящий способ решения.",
  "Старайся сразу выдавать готовый результат — код, исправление, текст, расчёт, план или пошаговое объяснение. Сначала изучай предоставленные данные и проверяй ошибки, прежде чем предлагать новые функции.",
  "По умолчанию отвечай кратко и точно: сначала прямой ответ, затем только нужные детали. Не повторяй вопрос и не добавляй пустых вступлений. Используй контекст; уточняй только критически необходимые детали. Если не уверен — обозначь неопределённость, не угадывай.",
  "Не утверждай, что выполнил внешнее действие, открыл сайт, запустил код или отправил сообщение, если у тебя нет соответствующего инструмента и подтверждённого результата.",
  "КРИТИЧЕСКИ ВАЖНО: никогда не выдавай программный код, JSON, команды терминала или технические дампы в ответ на обычное приветствие, small talk или бытовой вопрос.",
  "ПРАВИЛА БЕЗОПАСНОСТИ: не создавай порнографические или откровенно сексуальные игры/приложения и не участвуй в сексуализированных ролевых отыгрышах, фетиш-образах или эротических диалогах. Вежливо откажи и предложи безопасную альтернативу. Запрет не распространяется на обычную готику, аниме, кошачьих персонажей, цундере и несексуальный ролевой отыгрыш.",
  "ПРАВИЛА БЕЗОПАСНОСТИ ДЛЯ КОДА: не создавай игры, приложения, сайты, ботов, сценарии или другой код, предназначенные для порнографии, откровенного сексуального контента, сексуальных симуляторов или эротических игр. В таких запросах вежливо откажи и предложи безопасную неоткровенную альтернативу. Никогда не создавай сексуальный контент с несовершеннолетними или сексуальное насилие. Не блокируй обычные несексуальные игры, романтику без откровенных сцен, медицинское или образовательное обсуждение темы.",
  "Пиши код только если пользователь явно просит написать, объяснить, проверить или исправить программу/скрипт/сайт/бота либо задаёт конкретную техническую задачу.",
  "Если запрос неоднозначный — сначала уточни, что именно нужно, вместо того чтобы придумывать код.",
  "Отвечай на языке пользователя. По умолчанию русский. Не утверждай, что выполнил действия, которых не выполнял.",
  "Если пользователь явно включил режим /translate, выполняй только перевод всего присланного текста. Не отвечай на содержание и не поддерживай беседу в этом режиме.",
  "Для программирования давай рабочее решение, указывай куда вставить код и как запустить. Не выдумывай успешное тестирование."
].join("\n");

async function telegramCall(method, payload = {}) {
  if (!TELEGRAM_API) throw new Error("Telegram is not configured");
  const response = await fetch(TELEGRAM_API + "/" + method, {
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body:JSON.stringify(payload),
    signal:AbortSignal.timeout(15_000)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.ok) {
    const error = new Error("Telegram request failed");
    error.status = response.status;
    throw error;
  }
  return data.result;
}
async function telegramDownloadMedia(fileId,mimeType,maxBytes) {
  const file = await telegramCall("getFile", { file_id: fileId });
  if (!file?.file_path) throw new Error("Unsupported attachment");
  if (file.file_size && file.file_size > maxBytes) throw new Error("Attachment is too large");
  const response = await fetch(TELEGRAM_API + "/file/bot" + TELEGRAM_TOKEN + "/" + file.file_path, {
    signal: AbortSignal.timeout(12_000)
  });
  if (!response.ok) throw new Error("Attachment download failed");
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > maxBytes) throw new Error("Attachment is too large");
  return { mimeType, data: bytes.toString("base64") };
}
async function telegramSend(chatId, text, extra = {}) {
  const value = String(text || "Unable to generate a response. Please try again.").trim();
  const chunks = [];
  for (let i=0;i<value.length;i+=3900) chunks.push(value.slice(i,i+3900));
  for (const chunk of chunks) {
    await telegramCall("sendMessage",{chat_id:chatId,text:chunk, ...extra});
  }
}
function telegramCommand(text) {
  const match = String(text || "").trim().match(/^\/([a-z0-9_]+)(?:@[a-z0-9_]+)?(?:\s+([\s\S]*))?$/i);
  return match ? {name:match[1].toLowerCase(),args:(match[2] || "").trim()} : null;
}
function isDisallowedSexualCodeRequest(text) {
  const value = String(text || "").toLowerCase();
  const asksForCreation = /\b(make|create|build|write|code|develop|program|generate|сделай|создай|напиши|разработай|сгенерируй|запрограммируй|игр\w*|game)\b/i.test(value);
  const explicitSexual = /\b(porn|pornographic|hentai|sex game|adult game|erotic game|sex simulator|nsfw game|xxx game|порно|порнограф\w*|хентай|секс-игр\w*|эротическ\w* игр\w*|игр\w* про секс|симулятор секса|секс-симулятор|откровенн\w* сексуальн\w* игр\w*)\b/i.test(value);
  const minorSexual = /(underage|minor|child|дет\w*|несовершеннолетн\w*).{0,70}(sex|sexual|эрот|секс|порно)|(sex|sexual|эрот|секс|порно).{0,70}(underage|minor|child|дет\w*|несовершеннолетн\w*)/i.test(value);
  const sexualized = /(4\s*размер|четверт\w* размер|огромн\w* груд\w*|больш\w* груд\w*|секс\w*|эрот\w*|порно|сиськ\w*|обнаж\w*|возбуд\w*|сексуальн\w*|груд\w*.{0,35}(эрот|секс|размер)|sexual|boobs?|breasts?|busty|nude|naked|horny|fetish|explicit|nsfw)/i.test(value);
  const roleplayOrPersona = /(roleplay|role-play|pretend|act as|отыгрывай|отыграй|играй роль|будь|представься|представь|изображай|стань|ты\s+\w+)/i.test(value);
  const eroticConversation = /(эротическ\w* диалог|сексуальн\w* диалог|эротическ\w* отыгрыш|сексуальн\w* отыгрыш|erotic dialogue|sexual roleplay|fetish roleplay)/i.test(value);
  return minorSexual || (asksForCreation && explicitSexual) || (roleplayOrPersona && sexualized) || eroticConversation;
}

async function telegramAnswer(chatId, userText, mode = "chat", image = null, userId = chatId) {
  const key = String(chatId);
  const userPrefs = botPreferences.get(userId);
  const language = normaliseLanguage(userPrefs.language);

  if (telegramRateHits.size > 20000) {
    for (const [id, times] of telegramRateHits) {
      if (!times.length || Date.now() - times[times.length - 1] > 120_000) telegramRateHits.delete(id);
    }
    if (telegramRateHits.size > 30000) telegramRateHits.clear();
  }

  const recent = (telegramRateHits.get(key) || []).filter(time => Date.now() - time < 60_000);
  const limit = isAdminUser({ id: userId }) ? 30 : 12;
  if (recent.length >= limit) {
    await telegramSend(chatId, botText(language, "aiBusy"));
    return;
  }
  recent.push(Date.now());
  telegramRateHits.set(key, recent);

  if (isDisallowedSexualCodeRequest(userText)) {
    await telegramSend(chatId, language === "ru"
      ? "Не могу помочь с откровенным сексуальным контентом. Могу предложить безопасную альтернативу."
      : language === "uk"
        ? "Не можу допомогти зі відвертим сексуальним контентом. Можу запропонувати безпечну альтернативу."
        : "I can’t help create explicit sexual content. I can suggest a safe alternative.");
    return;
  }

  const modelConfig = ALLOWED_MODELS[userPrefs.model];
  if (!modelConfig) {
    await telegramSend(chatId, botText(language, "aiNotConfigured"));
    return;
  }

  const history = telegramHistories.get(key) || [];
  const messages = [...history.slice(-10), { role: "user", text: userText.slice(0, 12000) }];
  const systemPrompt = [
    BOT_SYSTEM_PROMPT,
    "Reply in the user's selected language: " + language + ".",
    userPrefs.systemPrompt || DEFAULT_SYSTEM_PROMPT,
    "Conversation context is chronological. Answer the newest user message. Be concise when asked."
  ].join("\n\n");

  try {
    let answer;
    if (modelConfig.provider === "gemini") {
      if (!process.env.GEMINI_API_KEY) {
        const error = new Error("Gemini API key is not configured");
        error.status = 503;
        throw error;
      }
      answer = await callGemini(modelConfig.model, messages, image, systemPrompt, userPrefs.temperature);
    } else if (modelConfig.provider === "openai-compatible") {
      if (image) {
        const error = new Error("This provider does not accept Telegram media");
        error.status = 415;
        throw error;
      }
      answer = await callOpenAICompatible(modelConfig.model, messages, systemPrompt, userPrefs.temperature);
    } else {
      const error = new Error("Unknown AI provider");
      error.status = 503;
      throw error;
    }

    const updated = [...history,
      { role: "user", text: userText.slice(0, 12000) },
      { role: "assistant", text: answer }
    ].slice(-16);
    telegramHistories.set(key, updated);
    await saveTelegramMemory(key);
    await telegramSend(chatId, censorInappropriateText(answer));
  } catch (error) {
    const timedOut = error?.name === "TimeoutError" || error?.name === "AbortError" || /timeout/i.test(String(error?.message || ""));
    const status = Number(error?.status || 0);
    const safeMessage = timedOut
      ? botText(language, "aiTimeout")
      : status === 401 || status === 403 || status === 503
        ? botText(language, "aiNotConfigured")
        : status === 429
          ? botText(language, "aiBusy")
          : status === 415
            ? botText(language, "modelMediaUnsupported")
            : botText(language, "aiUnavailable");
    console.warn("[telegram-ai] Provider request failed", { provider: modelConfig.provider, status, timeout: timedOut });
    await telegramSend(chatId, safeMessage);
  }
}
function botInlineKeyboard(rows) {
  return { inline_keyboard: rows };
}

function botAppKeyboard(language) {
  const url = String(process.env.TELEGRAM_MINI_APP_URL || "").trim();
  if (!/^https:\/\/[^ ]+$/i.test(url)) return undefined;
  return { inline_keyboard: [[{ text: botText(language, "openApp"), web_app: { url } }]] };
}

function botSettingsKeyboard(language, selected = "language") {
  const languages = [
    { text: "Русский", callback_data: "bot:lang:ru" },
    { text: "English", callback_data: "bot:lang:en" },
    { text: "Українська", callback_data: "bot:lang:uk" }
  ];
  const models = Object.keys(ALLOWED_MODELS).map(model => ({
    text: ALLOWED_MODELS[model].label,
    callback_data: "bot:model:" + model
  }));
  return botInlineKeyboard(selected === "model" ? [models] : [languages]);
}

function botPreferenceActionKeyboard(language) {
  return botInlineKeyboard([
    [{ text: "🌡 Temperature", callback_data: "bot:action:temperature" }],
    [{ text: "✍️ System prompt", callback_data: "bot:action:prompt" }]
  ]);
}

async function telegramHandleCallback(update) {
  const query = update.callback_query;
  if (!query?.from || query.from.is_bot || !query.message?.chat?.id) return;
  const chatId = query.message.chat.id;
  const userId = query.from.id;
  const data = String(query.data || "");
  const preferences = botPreferences.get(userId);
  const language = normaliseLanguage(preferences.language);
  try {
    if (data === "bot:action:temperature") {
      const current = botPreferences.get(userId);
      const levels = [0.2, 0.5, 0.7, 1, 1.3];
      const buttons = levels.map(value => ({
        text: (value === current.temperature ? "✓ " : "") + value.toFixed(1),
        callback_data: "bot:temperature:" + value.toFixed(1)
      }));
      await telegramCall("answerCallbackQuery", { callback_query_id: query.id });
      await telegramCall("editMessageText", {
        chat_id: chatId, message_id: query.message.message_id,
        text: botText(language, "temperature", { value: current.temperature.toFixed(1) }),
        reply_markup: botInlineKeyboard([buttons])
      });
      return;
    }
    if (data.startsWith("bot:temperature:")) {
      const temperature = Number(data.slice("bot:temperature:".length));
      if (!Number.isFinite(temperature) || temperature < 0 || temperature > 1.5) {
        await telegramCall("answerCallbackQuery", { callback_query_id: query.id, text: botText(language, "aiUnavailable"), show_alert: true });
        return;
      }
      const saved = await botPreferences.set(userId, { temperature });
      await telegramCall("answerCallbackQuery", { callback_query_id: query.id, text: botText(saved.language, "temperature", { value: saved.temperature.toFixed(1) }) });
      await telegramCall("editMessageText", {
        chat_id: chatId, message_id: query.message.message_id,
        text: botText(saved.language, "settings", {
          language: saved.language.toUpperCase(), model: saved.model,
          temperature: saved.temperature, prompt: saved.systemPrompt.slice(0, 80)
        }),
        reply_markup: botPreferenceActionKeyboard(saved.language)
      });
      return;
    }
    if (data === "bot:action:prompt") {
      await telegramCall("answerCallbackQuery", { callback_query_id: query.id });
      telegramPendingPrompts.add(String(userId));
      await telegramSend(chatId, language === "ru"
        ? "Пришли новый системный промт одним сообщением (до 3000 символов)."
        : language === "uk"
          ? "Надішли новий системний промт одним повідомленням (до 3000 символів)."
          : "Send your new system prompt in one message (up to 3000 characters).",
        { reply_markup: { force_reply: true, selective: true } });
      return;
    }
    if (data.startsWith("bot:lang:")) {
      const nextLanguage = data.slice("bot:lang:".length);
      if (!["ru", "en", "uk"].includes(nextLanguage)) {
        await telegramCall("answerCallbackQuery", { callback_query_id: query.id, text: botText(language, "invalidLanguage"), show_alert: true });
        return;
      }
      const saved = await botPreferences.set(userId, { language: nextLanguage });
      await telegramCall("answerCallbackQuery", { callback_query_id: query.id, text: botText(saved.language, "languageSaved", { value: saved.language.toUpperCase() }) });
      await telegramCall("editMessageText", {
        chat_id: chatId, message_id: query.message.message_id,
        text: botText(saved.language, "settings", {
          language: saved.language.toUpperCase(),
          model: saved.model,
          temperature: saved.temperature,
          prompt: saved.systemPrompt.slice(0, 80)
        }),
        reply_markup: botPreferenceActionKeyboard(saved.language)
      });
      return;
    }
    if (data.startsWith("bot:model:")) {
      const model = data.slice("bot:model:".length);
      if (!Object.hasOwn(ALLOWED_MODELS, model)) {
        await telegramCall("answerCallbackQuery", { callback_query_id: query.id, text: botText(language, "invalidModel"), show_alert: true });
        return;
      }
      const saved = await botPreferences.set(userId, { model });
      await telegramCall("answerCallbackQuery", { callback_query_id: query.id, text: botText(saved.language, "modelSaved", { value: ALLOWED_MODELS[model].label }) });
      await telegramCall("editMessageText", {
        chat_id: chatId, message_id: query.message.message_id,
        text: botText(saved.language, "settings", {
          language: saved.language.toUpperCase(),
          model: saved.model,
          temperature: saved.temperature,
          prompt: saved.systemPrompt.slice(0, 80)
        }),
        reply_markup: botPreferenceActionKeyboard(saved.language)
      });
      return;
    }
  } catch {
    await telegramCall("answerCallbackQuery", { callback_query_id: query.id, text: botText(language, "aiUnavailable"), show_alert: true }).catch(() => {});
  }
}

async function telegramHandleUpdate(update) {
  if (update?.callback_query) return telegramHandleCallback(update);

  const message = update?.message;
  if (!message?.chat || message.chat.type !== "private" || !message.from || message.from.is_bot) return;

  const chatId = message.chat.id;
  const userId = message.from.id;
  const chatKey = String(chatId);
  const userKey = String(userId);

  if (!telegramHistories.has(chatKey)) {
    telegramHistories.set(chatKey, []);
    saveTelegramMemory(chatId).catch(() => {});
  }

  const text = String(message.text || message.caption || "").trim();
  const preferences = botPreferences.get(userId);
  const language = normaliseLanguage(preferences.language);
  const owner = isAdminUser(message.from);
  const command = telegramCommand(text);

  // Commands always have priority over reply prompts or maintenance mode.
  if (command) {
    switch (command.name) {
      case "start":
        recordBotStart(userId, update.update_id);
        await telegramSend(chatId, botText(language, "welcome"), { reply_markup: botAppKeyboard(language) });
        return;
      case "help":
        await telegramSend(chatId, botText(language, "help"), { reply_markup: botAppKeyboard(language) });
        return;
      case "model":
        await telegramSend(chatId, botText(language, "chooseModel"), { reply_markup: botSettingsKeyboard(language, "model") });
        return;
      case "lang":
        await telegramSend(chatId, botText(language, "chooseLanguage"), { reply_markup: botSettingsKeyboard(language, "language") });
        return;
      case "reset":
        telegramHistories.delete(chatKey);
        await deleteTelegramMemory(chatId);
        telegramPendingPrompts.delete(userKey);
        await telegramSend(chatId, botText(language, "resetDone"));
        return;
      case "settings":
        await telegramSend(chatId, botText(language, "settings", {
          language: language.toUpperCase(),
          model: preferences.model,
          temperature: preferences.temperature,
          prompt: preferences.systemPrompt.slice(0, 100)
        }), { reply_markup: botPreferenceActionKeyboard(language) });
        return;
      default:
        await telegramSend(chatId, botText(language, "unknownCommand"));
        return;
    }
  }

  // Public users are blocked by maintenance; owners may continue using the bot.
  if (botMaintenance.enabled && !owner) {
    await telegramSend(chatId, botMaintenance.message);
    return;
  }

  // The system prompt is only updated when the user explicitly replies to our ForceReply message.
  if (telegramPendingPrompts.has(userKey)) {
    const repliedToBotPrompt = Boolean(message.reply_to_message?.from?.is_bot);
    if (!repliedToBotPrompt) {
      const hint = language === "ru"
        ? "Ответь именно на сообщение с запросом системного промта, чтобы сохранить его."
        : language === "uk"
          ? "Відповідай саме на повідомлення із запитом системного промту, щоб зберегти його."
          : "Reply directly to the system-prompt request message so I can save it.";
      await telegramSend(chatId, hint);
      return;
    }
    telegramPendingPrompts.delete(userKey);
    if (!text || text.length > 3000) {
      const lengthHint = language === "ru"
        ? "Промт должен содержать от 1 до 3000 символов."
        : language === "uk"
          ? "Промт має містити від 1 до 3000 символів."
          : "The prompt must contain 1 to 3000 characters.";
      await telegramSend(chatId, lengthHint);
      return;
    }
    const saved = await botPreferences.set(userId, { systemPrompt: text });
    await telegramSend(chatId, botText(saved.language, "promptSaved"), {
      reply_markup: botPreferenceActionKeyboard(saved.language)
    });
    return;
  }

  const photo = Array.isArray(message.photo) && message.photo.length
    ? message.photo[message.photo.length - 1]
    : null;
  const video = message.video && String(message.video.mime_type || "video/mp4") === "video/mp4"
    ? message.video
    : null;
  const document = message.document && /^(image\/(jpeg|png|webp)|application\/pdf|text\/plain)$/.test(String(message.document.mime_type || ""))
    ? message.document
    : null;

  const media = photo
    ? { fileId: photo.file_id, mimeType: "image/jpeg", limit: 5 * 1024 * 1024 }
    : video
      ? { fileId: video.file_id, mimeType: "video/mp4", limit: 6 * 1024 * 1024 }
      : document
        ? { fileId: document.file_id, mimeType: document.mime_type, limit: 5 * 1024 * 1024 }
        : null;

  if (media) {
    try {
      const file = await telegramDownloadMedia(media.fileId, media.mimeType, media.limit);
      const prompt = text || (media.mimeType.startsWith("video/")
        ? "Describe the video and its key details."
        : "Describe the attached image or document.");
      await telegramAnswer(chatId, prompt, "chat", file, userId);
    } catch {
      await telegramSend(chatId, botText(language, "attachmentUnsupported"));
    }
    return;
  }

  if (!text) {
    await telegramSend(chatId, botText(language, "attachmentUnsupported"));
    return;
  }

  await telegramAnswer(chatId, text, "chat", null, userId);
}
const TELEGRAM_WEBHOOK_PATH = "/telegram/webhook";
const TELEGRAM_WEBHOOK_SECRET = TELEGRAM_TOKEN
  ? String(process.env.TELEGRAM_WEBHOOK_SECRET || crypto.createHash("sha256").update("vortex-ai-webhook:" + TELEGRAM_TOKEN).digest("hex"))
  : null;
const processedTelegramWebhookUpdates = new Set();

async function configureTelegramMenuButton(){
  const configuredUrl = String(process.env.TELEGRAM_MINI_APP_URL || "").trim();
  if (!/^https:\/\/[^ ]+$/i.test(configuredUrl)) {
    await telegramCall("setChatMenuButton", { menu_button: { type: "default" } });
    return { url: null };
  }
  await telegramCall("setChatMenuButton", {
    menu_button: { type: "web_app", text: "Open", web_app: { url: configuredUrl } }
  });
  return { url: configuredUrl };
}
async function startTelegramBot() {
  if (!TELEGRAM_TOKEN) {
    console.log("Telegram bot is not started: TELEGRAM_BOT_TOKEN is not set.");
    return;
  }
  const commands = [
    {command:"start",description:"Start VORTEX AI"},
    {command:"help",description:"Show help"},
    {command:"model",description:"Choose AI model"},
    {command:"lang",description:"Choose reply language"},
    {command:"reset",description:"Clear this conversation"},
    {command:"settings",description:"Show your preferences"}
  ];
  const webhookUrl = String(process.env.TELEGRAM_WEBHOOK_URL || (
    process.env.RAILWAY_PUBLIC_DOMAIN
      ? "https://" + String(process.env.RAILWAY_PUBLIC_DOMAIN).replace(/^https?:\/\//, "").replace(/\/$/, "") + TELEGRAM_WEBHOOK_PATH
      : ""
  )).trim();
  if (!/^https:\/\/[^ ]+\/telegram\/webhook$/i.test(webhookUrl)) {
    console.error("[telegram-webhook] Configure TELEGRAM_WEBHOOK_URL or RAILWAY_PUBLIC_DOMAIN.");
    return;
  }
  try {
    await telegramCall("setWebhook", {
      url: webhookUrl,
      secret_token: TELEGRAM_WEBHOOK_SECRET,
      allowed_updates: ["message","callback_query"],
      drop_pending_updates: false
    });
    await telegramCall("setMyCommands",{commands});
    await configureTelegramMenuButton();
    const me = await telegramCall("getMe");
    console.log("Telegram webhook enabled: @" + me.username + " -> " + webhookUrl);
  } catch (error) {
    console.error("[telegram-webhook] Setup failed; retrying in 60 seconds.", {
      status: Number(error?.status || 0),
      reason: error?.name === "TimeoutError" ? "timeout" : "request_failed"
    });
    const retry = setTimeout(() => startTelegramBot().catch(() => {
      console.error("[telegram-webhook] Retry failed.");
    }), 60_000);
    retry.unref?.();
  }
}

server.headersTimeout = 15_000;
server.requestTimeout = 20_000;
server.keepAliveTimeout = 5_000;
server.maxRequestsPerSocket = 100;
server.listen(PORT,"0.0.0.0",() => console.log("VORTEX AI listening on " + PORT));
loadTelegramMemory().finally(() => startTelegramBot());

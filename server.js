const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const ROOT = __dirname;
const PORT = Number(process.env.PORT || 3000);
const GEMINI_MODELS = new Set(["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-4-argon"]);
const OPENAI_MODELS = new Set(["gpt-6.2-sol", "gpt-6-luna", "gpt-6.2-astra"]);
const DEEPSEEK_MODELS = new Set(["deepseek-flash","deepseek-v4-pro"]);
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
async function callGemini(model, messages, image, instructions) {
  const contents = messages.map(m => ({role:m.role === "assistant" ? "model" : "user",parts:[{text:m.text}]}));
  if (image) {
    const last = [...contents].reverse().find(x => x.role === "user");
    const attachments = Array.isArray(image) ? image : [image];
    if (last) for (const item of attachments) last.parts.push({inlineData:{mimeType:item.mimeType,data:item.data}});
  }
  const upstream = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent", {
    method:"POST",
    headers:{"Content-Type":"application/json","x-goog-api-key":process.env.GEMINI_API_KEY},
    body:JSON.stringify({contents,...(instructions?{systemInstruction:{parts:[{text:instructions}]}}:{}),generationConfig:{temperature:0.7,maxOutputTokens:4096}}),
    signal:AbortSignal.timeout(45_000)
  });
  const data = await upstream.json().catch(() => ({}));
  if (!upstream.ok) {
    const error = new Error(String(data?.error?.message || "Ошибка Gemini API.").slice(0,350));
    error.status = upstream.status;
    throw error;
  }
  const text = (data.candidates || []).flatMap(c => c.content?.parts || []).map(p => p.text || "").join("").trim();
  if (!text) throw Object.assign(new Error("Gemini не вернул текстовый ответ."),{status:502});
  return text;
}
async function callDeepSeek(model,messages,image,instructions){
  const attachments=image?(Array.isArray(image)?image:[image]):[];
  if(attachments.some(item=>item.mimeType==="application/pdf"||item.mimeType.startsWith("video/")))throw Object.assign(new Error("Для анализа PDF и видео выбери Gemini."),{status:400});
  if(attachments.length&&model!=="deepseek-flash")throw Object.assign(new Error("DeepSeek V4 Pro не принимает изображения. Выбери DeepSeek Flash для работы с фото."),{status:400});
  const input=messages.map((m,index)=>{
    let content=m.text;
    if(attachments.length&&index===messages.length-1&&m.role==="user")content=[{type:"text",text:m.text},...attachments.map(item=>({type:"image_url",image_url:{url:"data:"+item.mimeType+";base64,"+item.data,detail:"auto"}}))];
    return {role:m.role,content};
  });
  if(instructions)input.unshift({role:"system",content:instructions});
  const upstream=await fetch("https://api.deepseek.com/chat/completions",{
    method:"POST",
    headers:{"Content-Type":"application/json","Authorization":"Bearer "+process.env.DEEPSEEK_API_KEY},
    body:JSON.stringify({model,messages:input,max_tokens:4096,stream:false,thinking:{type:"disabled"},reasoning_effort:"none"}),
    signal:AbortSignal.timeout(45_000)
  });
  const data=await upstream.json().catch(()=>({}));
  if(!upstream.ok){const error=new Error(String(data?.error?.message||"Ошибка DeepSeek API.").slice(0,350));error.status=upstream.status;throw error}
  const text=data.choices?.[0]?.message?.content;
  if(typeof text!=="string"||!text.trim())throw Object.assign(new Error("DeepSeek не вернул текстовый ответ."),{status:502});
  return text.trim();
}
async function callOpenAI(model, messages, image, instructions) {
  const attachments=image?(Array.isArray(image)?image:[image]):[];
  if(attachments.some(item=>item.mimeType==="application/pdf"||item.mimeType.startsWith("video/")))throw Object.assign(new Error("Для анализа PDF и видео выбери Gemini."),{status:400});
  const input = messages.map((m,index) => {
    // Responses API accepts input_text for user messages and output_text
    // for assistant messages in the conversation history.
    const content = [{type:m.role === "assistant" ? "output_text" : "input_text",text:m.text}];
    if (image && index === messages.length - 1 && m.role === "user") {
      const attachments=Array.isArray(image)?image:[image];
      for(const item of attachments)content.push({type:"input_image",image_url:"data:"+item.mimeType+";base64,"+item.data,detail:"auto"});
    }
    return {role:m.role,content};
  });
  const upstream = await fetch("https://api.openai.com/v1/responses", {
    method:"POST",
    headers:{"Content-Type":"application/json","Authorization":"Bearer "+process.env.OPENAI_API_KEY},
    body:JSON.stringify({model,input,instructions:instructions||undefined,max_output_tokens:4096}),
    signal:AbortSignal.timeout(45_000)
  });
  const data = await upstream.json().catch(() => ({}));
  if (!upstream.ok) {
    const error = new Error(String(data?.error?.message || "Ошибка OpenAI API.").slice(0,350));
    error.status = upstream.status;
    throw error;
  }
  const text = (data.output || []).flatMap(item => item.content || []).filter(part => part.type === "output_text").map(part => part.text || "").join("").trim();
  if (!text) throw Object.assign(new Error("OpenAI не вернул текстовый ответ."),{status:502});
  return text;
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


async function fallbackChatResponse(res, provider, messages, image, instructions, originalError) {
  const status=Number(originalError?.status||0);
  if (!(status===402 || status===429 || status>=500)) return false;
  const fallback = provider==="gemini"
    ? (process.env.OPENAI_API_KEY ? {provider:"openai",model:"gpt-6.2-sol"} : null)
    : (process.env.GEMINI_API_KEY ? {provider:"gemini",model:"gemini-3.5-flash-lite"} : null);
  if (!fallback) return false;
  try {
    console.warn("[AI] primary provider failed; trying fallback", {provider,status,reason:String(originalError?.message||"").slice(0,180),fallback:fallback.provider});
    const answer = fallback.provider==="gemini"
      ? await callGemini(fallback.model,messages,image,instructions)
      : await callOpenAI(fallback.model,messages,image,instructions);
    send(res,200,{text:censorInappropriateText(answer),provider:fallback.provider,model:fallback.model,fallback:true,requestedProvider:provider});
    return true;
  } catch (fallbackError) {
    console.error("[AI] fallback provider failed", {provider:fallback.provider,status:fallbackError?.status||0,reason:String(fallbackError?.message||"").slice(0,180)});
    return false;
  }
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

  const selection = String(body.model || "gemini:gemini-3.5-flash-lite");
  const separator = selection.indexOf(":");
  const provider = separator > 0 ? selection.slice(0,separator) : "gemini";
  const model = separator > 0 ? selection.slice(separator+1) : selection;
  if (prepared.image && prepared.image.some(item => item.mimeType.startsWith("video/")) && provider !== "gemini") return send(res,400,{error:"Анализ видео сейчас поддерживается через Gemini. Выбери модель Gemini и отправь видео ещё раз."});

  if(provider==="deepseek"){
    if(!DEEPSEEK_MODELS.has(model))return send(res,400,{error:"Выбранная модель DeepSeek не разрешена сервером."});
    if(!process.env.DEEPSEEK_API_KEY)return send(res,503,{error:"DeepSeek не подключён: добавь DEEPSEEK_API_KEY в Railway → Variables."});
    try{const text=await callDeepSeek(model,prepared.messages,prepared.image,instructions);return send(res,200,{text:censorInappropriateText(text),provider:"deepseek",model})}
    catch(e){const detail=String(e.message||"");console.warn("[AI] DeepSeek request failed",{status:e.status||0,reason:detail.slice(0,180)});if(await fallbackChatResponse(res,provider,prepared.messages,prepared.image,instructions,e))return;if(/insufficient balance|balance is insufficient|account balance/i.test(detail))return send(res,402,{error:"У DeepSeek закончился баланс API. Gemini не смог автоматически принять запрос. Выбери Gemini или проверь баланс DeepSeek.",code:"INSUFFICIENT_BALANCE"});return send(res,e.status===429?429:e.status===400?400:502,{error:detail||"Не удалось связаться с DeepSeek."})}
  }
  if (provider === "openai") {
    if (!OPENAI_MODELS.has(model)) return send(res,400,{error:"Выбранная модель OpenAI не разрешена сервером."});
    if (!process.env.OPENAI_API_KEY) return send(res,503,{error:"ChatGPT пока не подключён: добавь OPENAI_API_KEY в Railway → Variables."});
    try {
      const text = await callOpenAI(model,prepared.messages,prepared.image,instructions);
      return send(res,200,{text:censorInappropriateText(text),provider:"openai",model});
    } catch (e) {
      console.warn("[AI] OpenAI request failed",{status:e.status||0,reason:String(e.message||"").slice(0,180)});
      if(await fallbackChatResponse(res,provider,prepared.messages,prepared.image,instructions,e))return;
      return send(res,e.status === 429 ? 429 : e.status === 400 ? 400 : 502,{error:e.message || "Не удалось связаться с OpenAI."});
    }
  }
  if (provider !== "gemini" || !GEMINI_MODELS.has(model)) return send(res,400,{error:"Выбранная AI-модель не разрешена сервером."});
  if (!process.env.GEMINI_API_KEY) return send(res,503,{error:"Gemini пока не настроен: добавь GEMINI_API_KEY в Railway → Variables."});

  try {
    const text = await callGemini(model,prepared.messages,prepared.image,instructions);
    return send(res,200,{text:censorInappropriateText(text),provider:"gemini",model});
  } catch (e) {
    console.warn("[AI] Gemini request failed",{status:e.status||0,reason:String(e.message||"").slice(0,180)});
    if(await fallbackChatResponse(res,provider,prepared.messages,prepared.image,instructions,e))return;
    const status = e.status === 429 ? 429 : e.status === 400 ? 400 : 502;
    return send(res,status,{error:e.message || "Выбранная модель Gemini сейчас недоступна. Попробуй повторить запрос позже."});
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
    if (processedTelegramWebhookUpdates.size > 5000) processedTelegramWebhookUpdates.clear();
    send(res,200,{ok:true});
    setImmediate(() => telegramHandleUpdate(update).catch(error => console.error("Telegram webhook update failed:",error.message)));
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
    return send(res,200,{maintenance:!!botMaintenance.enabled,maintenanceMessage:botMaintenance.message||"",botConfigured:!!TELEGRAM_TOKEN,webhookConfigured:!!webhook?.url,menuButtonConfigured:menu?.type==="web_app"&&!!menu?.web_app?.url,knownUsers:telegramHistories.size,memoryStore:hasSupabaseMemory?"Supabase":"Локальный файл",providers:{gemini:!!process.env.GEMINI_API_KEY,openai:!!process.env.OPENAI_API_KEY,deepseek:!!process.env.DEEPSEEK_API_KEY}});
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
const telegramOffsets = new Map();
const telegramRateHits = new Map();
const telegramMemoryFile = path.join(process.env.DATA_DIR || "/tmp", "telegram-memory.json");
const SUPABASE_URL = String(process.env.SUPABASE_URL || "").replace(/\/$/, "");
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const hasSupabaseMemory = Boolean(SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY);
const telegramHistories = new Map();
const telegramModes = new Map();
const telegramMemoryQueues = new Map();
const BOT_MAINTENANCE_FILE=path.join(process.env.DATA_DIR||"/tmp","bot-maintenance.json");
// Default to maintenance on first boot; after that, restore the saved state from the persistent DATA_DIR volume.
let botMaintenance={enabled:true,message:"Бот временно закрыт на технические работы. Попробуй немного позже."};
let botMaintenanceStateLoaded=false;
try{const saved=JSON.parse(fs.readFileSync(BOT_MAINTENANCE_FILE,"utf8"));if(saved&&typeof saved.enabled==="boolean"){botMaintenance={...botMaintenance,...saved};botMaintenanceStateLoaded=true;}}catch{}
function saveBotMaintenance(){try{fs.mkdirSync(path.dirname(BOT_MAINTENANCE_FILE),{recursive:true});const temp=BOT_MAINTENANCE_FILE+".tmp";fs.writeFileSync(temp,JSON.stringify(botMaintenance),{mode:0o600});fs.renameSync(temp,BOT_MAINTENANCE_FILE);return true;}catch(error){console.error("Bot maintenance state save failed:",error.message);return false;}}
if(!botMaintenanceStateLoaded)saveBotMaintenance();
function ownerBotKeyboard(){return {keyboard:[[{text:"⚙️ Управление ботом"}],[{text:botMaintenance.enabled?"🟢 Открыть бота":"🔴 Закрыть на техработы"},{text:"📊 Статус бота"}],[{text:"👥 Пользователи"}],[{text:"📢 Разослать всем"}],[{text:"✏️ Изменить сообщение техработ"}]],resize_keyboard:true,is_persistent:true};}
async function sendOwnerUserList(chatId){
  const ids=[...telegramHistories.keys()];
  if(!ids.length){await telegramSend(chatId,"Пока нет пользователей в списке.",{reply_markup:ownerBotKeyboard()});return;}
  await telegramSend(chatId,"👥 Пользователи бота\nВсего чатов: "+ids.length);
  for(let offset=0;offset<ids.length;offset+=15){
    const lines=[];
    for(const id of ids.slice(offset,offset+15)){
      try{
        const user=await telegramCall("getChat",{chat_id:id});
        const fullName=[user.first_name,user.last_name].filter(Boolean).join(" ")||"Без имени";
        lines.push((offset+lines.length+1)+". "+fullName+(user.username?" (@"+user.username+")":" (без username)")+"\nID: "+id);
      }catch(error){lines.push((offset+lines.length+1)+". Пользователь недоступен\nID: "+id);}
    }
    await telegramSend(chatId,lines.join("\n\n"));
  }
  await telegramSend(chatId,"Конец списка.",{reply_markup:ownerBotKeyboard()});
}


async function broadcastToTelegramUsers(text) {
  const recipients=[...telegramHistories.keys()];
  let sent=0,failed=0;
  for(let i=0;i<recipients.length;i++){
    try{await telegramSend(recipients[i],text);sent++;}
    catch(error){failed++;console.warn("Telegram broadcast failed for chat",recipients[i],error.message);}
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
  const response = await fetch(TELEGRAM_API + "/" + method, {
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body:JSON.stringify(payload),
    signal:AbortSignal.timeout(40_000)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.ok) throw new Error(data.description || "Telegram API error " + response.status);
  return data.result;
}
async function telegramDownloadMedia(fileId,mimeType,maxBytes){
  const file=await telegramCall("getFile",{file_id:fileId});
  if(!file?.file_path)throw new Error("Telegram не вернул файл для загрузки.");
  if(file.file_size&&file.file_size>maxBytes)throw new Error("Файл слишком большой. Лимит: "+Math.floor(maxBytes/1024/1024)+" МБ.");
  const response=await fetch(TELEGRAM_API+"/file/bot"+TELEGRAM_TOKEN+"/"+file.file_path,{signal:AbortSignal.timeout(30_000)});
  if(!response.ok)throw new Error("Не удалось скачать файл из Telegram.");
  const bytes=Buffer.from(await response.arrayBuffer());
  if(bytes.length>maxBytes)throw new Error("Файл слишком большой. Лимит: "+Math.floor(maxBytes/1024/1024)+" МБ.");
  return {mimeType,data:bytes.toString("base64")};
}
async function telegramSend(chatId, text, extra = {}) {
  const value = String(text || "Не получилось сформировать ответ. Попробуй ещё раз.").trim();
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

async function telegramAnswer(chatId, userText, mode = "chat", image = null) {
  const key = String(chatId);
  const now=Date.now();
  if(telegramRateHits.size>20000){
    for(const [id,times] of telegramRateHits)if(!times.length||now-times[times.length-1]>120000)telegramRateHits.delete(id);
    if(telegramRateHits.size>30000)telegramRateHits.clear();
  }
  const recent=(telegramRateHits.get(key)||[]).filter(time=>now-time<60000);
  const limit=isAdminUser({id:chatId})?30:12;
  if(recent.length>=limit){
    await telegramSend(chatId,"Слишком много запросов за минуту. Подожди немного и попробуй снова.");
    return;
  }
  recent.push(now);
  telegramRateHits.set(key,recent);
  if (isDisallowedSexualCodeRequest(userText)) {
    await telegramSend(chatId,"Не могу выполнять сексуализированные ролевые запросы, эротические диалоги или создавать откровенно сексуальный контент. Могу продолжить обычное общение или безопасный несексуальный отыгрыш.");
    return;
  }
  const history = mode === "translate" ? [] : (telegramHistories.get(key) || []);
  const modePrompt = {
    chat:"Режим: обычное общение и универсальная помощь. Не превращай обычные реплики в код.",
    programming:"Режим программирования. Помогай с архитектурой, кодом, отладкой и объяснением. Если деталей недостаточно, задай уточняющий вопрос.",
    study:"Режим обучения. Объясняй пошагово и понятно, помогай разобраться, а не только выдавай ответ.",
    translate:"СТРОГИЙ РЕЖИМ ПЕРЕВОДЧИКА. Переводи ВСЁ сообщение целиком, не отвечай на его содержание и не начинай разговор. По умолчанию переводи на русский, если исходный язык не русский; если текст уже на русском — переводи на английский. Если пользователь явно указал целевой язык, используй его. Выводи только готовый перевод без приветствий, пояснений, кавычек и фраз вроде «вот перевод». Сохраняй смысл, имена, числа, абзацы и тон. Не сокращай и не пропускай предложения.",
    writing:"Режим текстов. Помогай писать, редактировать и улучшать тексты."
  }[mode] || "Режим обычного общения.";
  // Keep the conversation in chronological order. System instructions belong in
  // Gemini's systemInstruction field, never as a fake user message in the chat.
  const messages = [
    ...history.slice(-10),
    {role:"user",text:userText.slice(0,12000)}
  ];
  const contextAndAccuracyRules = [
    "КОНТЕКСТ ДИАЛОГА: история сообщений расположена строго по времени. Отвечай прежде всего на последнее сообщение пользователя. Короткие реплики «почему?», «как?», «а это?» относятся к последнему обмену репликами, а не к старым темам. Не переноси числа, формулы и вопросы из предыдущих тем в новый ответ. Если связь с последней репликой действительно неясна — задай короткий уточняющий вопрос.",
    "МАТЕМАТИКА: внимательно перепроверь каждый числовой результат до отправки. Для приближённых корней проверь обратным возведением в степень; не подменяй точность выдуманными цифрами. Не называй приближение точным значением. Если приводишь промежуточные вычисления, они должны арифметически сходиться. Если не можешь надёжно проверить число, честно укажи это вместо уверенного неверного ответа.",
    "КРАТКОСТЬ: если пользователь просит кратко или «без воды», ответь только по сути."
  ].join("\n");
  try {
    const model = "gemini-3.5-flash-lite";
    const answer = await callGemini(model,messages,image,[BOT_SYSTEM_PROMPT,modePrompt,contextAndAccuracyRules].join("\n\n"));
    const updated = [...history,{role:"user",text:userText.slice(0,12000)},{role:"assistant",text:answer}].slice(-16);
    telegramHistories.set(key,updated);
    const memorySaved = await saveTelegramMemory(key);
    await telegramSend(chatId,answer + (memorySaved ? "" : "\n\n⚠️ Не удалось сохранить историю в облаке. Контекст может не восстановиться после перезапуска."));
  } catch (error) {
    console.error("Telegram AI reply failed:",error.message);
    await telegramSend(chatId,"Сейчас не получилось получить ответ от AI. Попробуй ещё раз через минуту.");
  }
}
async function telegramHandleUpdate(update) {
  const message = update.message;
  if (!message || !message.chat || message.chat.type !== "private" || !message.from || message.from.is_bot) return;
  const chatId = message.chat.id;
  if(!telegramHistories.has(String(chatId))){telegramHistories.set(String(chatId),[]);saveTelegramMemory(chatId).catch(error=>console.warn("Could not register Telegram user:",error.message));}
  const text = String(message.text || message.caption || "").trim();
  const photo=Array.isArray(message.photo)&&message.photo.length?message.photo[message.photo.length-1]:null;
  const mediaDocument=message.document&&/^(image\/(jpeg|png|webp)|video\/mp4)$/.test(String(message.document.mime_type||""))?message.document:null;
  const video=message.video&&String(message.video.mime_type||"video/mp4")==="video/mp4"?message.video:null;
  const media=photo?{fileId:photo.file_id,mimeType:"image/jpeg",limit:5*1024*1024}:video?{fileId:video.file_id,mimeType:"video/mp4",limit:6*1024*1024}:mediaDocument?{fileId:mediaDocument.file_id,mimeType:mediaDocument.mime_type,limit:mediaDocument.mime_type.startsWith("video/")?6*1024*1024:5*1024*1024}:null;
  if (!text&&!media) {
    await telegramSend(chatId,"Пришли текст, фото или видео MP4 — я помогу разобрать содержимое.");
    return;
  }

  const owner=isAdminUser(message.from);
  if(owner&&text==="⚙️ Управление ботом"){await telegramSend(chatId,"Панель управления VORTEX AI\n\n"+(botMaintenance.enabled?"🔴 Бот закрыт":"🟢 Бот работает"),{reply_markup:ownerBotKeyboard()});return;}
  if(owner&&text==="👥 Пользователи"){await sendOwnerUserList(chatId);return;}

  if(owner&&text==="📢 Разослать всем"){
    telegramModes.set("owner-broadcast:"+chatId,"compose");
    await telegramSend(chatId,"📢 Рассылка всем пользователям\n\nОтправь одним сообщением текст, который нужно доставить всем пользователям, ранее запускавшим бота. Перед отправкой будет подтверждение.",{reply_markup:{force_reply:true}});
    return;
  }
  if(owner&&telegramModes.get("owner-broadcast:"+chatId)==="compose"){
    telegramModes.set("owner-broadcast:"+chatId,"confirm");
    telegramModes.set("owner-broadcast-text:"+chatId,text.slice(0,4000));
    await telegramSend(chatId,"Предпросмотр рассылки:\n\n"+text.slice(0,3500)+ "\n\nПолучателей: "+telegramHistories.size,{reply_markup:{keyboard:[[{text:"✅ Подтвердить рассылку"},{text:"❌ Отменить рассылку"}]],resize_keyboard:true}});
    return;
  }
  if(owner&&telegramModes.get("owner-broadcast:"+chatId)==="confirm"&&(text==="✅ Подтвердить рассылку"||text==="❌ Отменить рассылку")){
    const content=telegramModes.get("owner-broadcast-text:"+chatId)||"";
    telegramModes.delete("owner-broadcast:"+chatId);telegramModes.delete("owner-broadcast-text:"+chatId);
    if(text==="❌ Отменить рассылку"){await telegramSend(chatId,"Рассылка отменена.",{reply_markup:ownerBotKeyboard()});return;}
    await telegramSend(chatId,"Рассылка началась. Не закрывай бота до завершения.");
    const result=await broadcastToTelegramUsers(content);
    await telegramSend(chatId, "📢 Рассылка завершена\nУспешно: "+result.sent+ "\nОшибок: "+result.failed+ "\nВсего получателей: "+result.total,{reply_markup:ownerBotKeyboard()});
    return;
  }
  if(owner&&text==="📊 Статус бота"){const me=await telegramCall("getMe").catch(()=>null);await telegramSend(chatId,"📊 Статус VORTEX AI\nРежим: "+(botMaintenance.enabled?"техработы":"работает")+"\nБот: "+(me?"@"+me.username:"ошибка проверки")+"\nПамять: "+(telegramMemoryAvailable?"доступна":"недоступна"),{reply_markup:ownerBotKeyboard()});return;}
  if(owner&&(text==="🔴 Закрыть на техработы"||text==="🟢 Открыть бота")){botMaintenance.enabled=text.startsWith("🔴");saveBotMaintenance();await telegramSend(chatId,botMaintenance.enabled?"🔴 Бот закрыт для пользователей. Ты можешь продолжать управление.":"🟢 Бот снова открыт для всех.",{reply_markup:ownerBotKeyboard()});return;}
  if(owner&&text==="✏️ Изменить сообщение техработ"){telegramModes.set("owner-maintenance-message:"+chatId,"pending");await telegramSend(chatId,"Отправь новое сообщение для пользователей во время техработ.",{reply_markup:{force_reply:true}});return;}
  if(owner&&telegramModes.get("owner-maintenance-message:"+chatId)==="pending"){telegramModes.delete("owner-maintenance-message:"+chatId);botMaintenance.message=text.slice(0,1000);saveBotMaintenance();await telegramSend(chatId,"✅ Сообщение обновлено.",{reply_markup:ownerBotKeyboard()});return;}
  if(botMaintenance.enabled&&!owner){await telegramSend(chatId,botMaintenance.message);return;}
  if(media){
    try{
      const image=await telegramDownloadMedia(media.fileId,media.mimeType,media.limit);
      const prompt=text||(media.mimeType.startsWith("video/")?"Проанализируй видео: опиши происходящее, ключевые сцены и важные детали.":"Посмотри на изображение и подробно опиши, что на нём.");
      await telegramAnswer(chatId,prompt,telegramModes.get(String(chatId))||"chat",image);
    }catch(error){
      console.warn("Telegram media processing failed:",error.message);
      await telegramSend(chatId,error.message||"Не удалось обработать файл. Попробуй отправить его ещё раз.");
    }
    return;
  }
  const command = telegramCommand(text);
  if (command) {
    const {name,args} = command;
    const modes = {
      programming:["programming","🧑‍💻 Режим программирования включён. Могу писать код, искать ошибки, объяснять технологии и помогать с проектами."],
      code:["programming","🧑‍💻 Режим программирования включён. Напиши задачу — подготовлю решение."],
      study:["study","📚 Режим обучения включён. Могу объяснять темы, решать задачи и помогать с учёбой."],
      translate:["translate","🌍 Режим переводчика включён. Отправь текст для перевода."],
      writing:["writing","✍️ Режим работы с текстами включён. Пришли текст или опиши, что нужно написать."],
      chat:["chat","💬 Обычный режим общения включён."]
    };
    if (name === "start" || name === "help") {
      if(name==="start")recordBotStart(message.from.id,update.update_id);
      if(!telegramHistories.has(String(chatId)))telegramHistories.set(String(chatId),[]);
      await saveTelegramMemory(chatId);
      telegramModes.set(String(chatId),"chat");
      await telegramSend(chatId,
        "Привет! Я VORTEX AI 👋\n\nМожешь просто написать мне что угодно — отвечу обычным сообщением, без ненужного кода.\n\nКоманды:\n/programming — программирование и отладка\n/code — режим написания кода\n/study — учёба и объяснения\n/translate — переводчик\n/writing — тексты и редактура\n/chat — обычное общение\n/clear — очистить контекст диалога\n/help — помощь\n\nИли просто напиши «ку» 🙂",owner?{reply_markup:ownerBotKeyboard()}:{});
      return;
    }
    if (name === "clear" || name === "reset") {
      telegramHistories.delete(String(chatId));
      await deleteTelegramMemory(chatId);
      await telegramSend(chatId,"История и сохранённая память этого чата удалены.");
      return;
    }
    if (modes[name]) {
      const [mode,reply] = modes[name];
      telegramModes.set(String(chatId),mode);
      await telegramSend(chatId,reply);
      if (args) await telegramAnswer(chatId,args,mode);
      return;
    }
    if (name === "ask") {
      if (!args) { await telegramSend(chatId,"После /ask напиши свой вопрос."); return; }
      await telegramAnswer(chatId,args,telegramModes.get(String(chatId)) || "chat");
      return;
    }
    await telegramSend(chatId,"Не знаю такую команду. Напиши /help — покажу список доступных команд.");
    return;
  }
  const mode = telegramModes.get(String(chatId)) || "chat";
  await telegramAnswer(chatId,text,mode);
}
const TELEGRAM_WEBHOOK_PATH = "/telegram/webhook";
const TELEGRAM_WEBHOOK_SECRET = TELEGRAM_TOKEN
  ? String(process.env.TELEGRAM_WEBHOOK_SECRET || crypto.createHash("sha256").update("vortex-ai-webhook:" + TELEGRAM_TOKEN).digest("hex"))
  : null;
const processedTelegramWebhookUpdates = new Set();

async function configureTelegramMenuButton(){
  const domain=String(process.env.RAILWAY_PUBLIC_DOMAIN||"vortex-ai-production-202dd523.up.railway.app").replace(/^https?:\/\//,"").replace(/\/$/,"");
  const url="https://"+domain+"/";
  await telegramCall("setChatMenuButton",{menu_button:{type:"web_app",text:"Открыть",web_app:{url}}});
  return {url};
}

async function startTelegramBot() {
  if (!TELEGRAM_TOKEN) {
    console.log("Telegram bot is not started: TELEGRAM_BOT_TOKEN is not set.");
    return;
  }
  const commands = [
    {command:"start",description:"Запустить VORTEX AI"},
    {command:"help",description:"Список команд"},
    {command:"programming",description:"Программирование и отладка"},
    {command:"code",description:"Режим написания кода"},
    {command:"study",description:"Учёба и объяснения"},
    {command:"translate",description:"Переводчик"},
    {command:"writing",description:"Написание и редактура текстов"},
    {command:"chat",description:"Обычное общение"},
    {command:"clear",description:"Очистить контекст диалога"},
    {command:"ask",description:"Задать вопрос"}
  ];
  const domain = String(process.env.RAILWAY_PUBLIC_DOMAIN || "vortex-ai-production-202dd523.up.railway.app").replace(/^https?:\/\//, "").replace(/\/$/, "");
  const webhookUrl = "https://" + domain + TELEGRAM_WEBHOOK_PATH;
  try {
    await telegramCall("setWebhook", {
      url: webhookUrl,
      secret_token: TELEGRAM_WEBHOOK_SECRET,
      allowed_updates: ["message"],
      drop_pending_updates: false
    });
    await telegramCall("setMyCommands",{commands});
    await configureTelegramMenuButton();
    const me = await telegramCall("getMe");
    console.log("Telegram webhook enabled: @" + me.username + " -> " + webhookUrl);
  } catch (error) {
    console.error("Telegram webhook setup failed:",error.message);
  }
}

server.headersTimeout = 15_000;
server.requestTimeout = 20_000;
server.keepAliveTimeout = 5_000;
server.maxRequestsPerSocket = 100;
server.listen(PORT,"0.0.0.0",() => console.log("VORTEX AI listening on " + PORT));
loadTelegramMemory().finally(() => startTelegramBot());

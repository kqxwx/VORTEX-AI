const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const ROOT = __dirname;
const PORT = Number(process.env.PORT || 3000);
const GEMINI_MODELS = new Set(["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-3.1-pro-preview"]);
const OPENAI_MODELS = new Set(["gpt-6-sol", "gpt-6-luna", "gpt-6.2-astra"]);
const CLAUDE_MODELS = new Set(["claude-sonnet-5-5","claude-opus-5-5","claude-haiku-5-5"]);
const DEEPSEEK_MODELS = new Set(["deepseek-flash","deepseek-v4-pro"]);
const GEMINI_FALLBACKS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.8-flash"];
const MIME = { ".html":"text/html; charset=utf-8", ".css":"text/css; charset=utf-8", ".js":"text/javascript; charset=utf-8", ".json":"application/json; charset=utf-8", ".svg":"image/svg+xml", ".png":"image/png", ".jpg":"image/jpeg", ".jpeg":"image/jpeg", ".ico":"image/x-icon", ".webp":"image/webp" };
const hits = new Map();
const analytics = {botStarts:0,botUsers:new Set(),panelOpens:0,panelUsers:new Set(),allUsers:new Set(),panelSessions:new Set(),onlineSessions:new Map(),processedBotStartUpdates:new Set(),days:new Map()};
function isAllowedOrigin(req){
 const origin=req.headers.origin;
 if(!origin)return true;
 const host=String(req.headers["x-forwarded-host"]||req.headers.host||"").split(",")[0].trim();
 try{if(host&&new URL(origin).host===host)return true}catch{}
 return new Set(["https://kqxwx.github.io","https://vortex-ai-production-202dd523.up.railway.app"]).has(origin);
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

function send(res, status, data) {
  res.writeHead(status, { "Content-Type":"application/json; charset=utf-8", "Cache-Control":"no-store", "X-Content-Type-Options":"nosniff" });
  res.end(JSON.stringify(data));
}
function readBody(req, limit = 3_000_000) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", chunk => {
      raw += chunk;
      if (Buffer.byteLength(raw) > limit) { reject(new Error("BODY_TOO_LARGE")); req.destroy(); }
    });
    req.on("end", () => {
      try { resolve(JSON.parse(raw || "{}")); } catch { reject(new Error("INVALID_JSON")); }
    });
    req.on("error", reject);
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
  if (body.image) {
    image = body.image;
    if (typeof image.data !== "string" || image.data.length > 2_500_000 || !["image/jpeg","image/png","image/webp","image/gif"].includes(image.mimeType)) {
      throw Object.assign(new Error("Фото слишком большое или неподдерживаемого формата."),{status:400});
    }
  }
  const instructions=typeof body.instructions==='string'?body.instructions.trim().slice(0,5000):'';
  return {messages:clean,image,instructions};
}
async function callGemini(model, messages, image, instructions) {
  const contents = messages.map(m => ({role:m.role === "assistant" ? "model" : "user",parts:[{text:m.text}]}));
  if (image) {
    const last = [...contents].reverse().find(x => x.role === "user");
    if (last) last.parts.push({inlineData:{mimeType:image.mimeType,data:image.data}});
  }
  const upstream = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent", {
    method:"POST",
    headers:{"Content-Type":"application/json","x-goog-api-key":process.env.GEMINI_API_KEY},
    body:JSON.stringify({contents,...(instructions?{systemInstruction:{parts:[{text:instructions}]}}:{}),generationConfig:{temperature:0.7,maxOutputTokens:4096}})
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
async function callClaude(model,messages,image,instructions){
  const input=messages.map((m,index)=>{
    const content=[{type:"text",text:m.text}];
    if(image&&index===messages.length-1&&m.role==="user")content.push({type:"image",source:{type:"base64",media_type:image.mimeType,data:image.data}});
    return {role:m.role,content};
  });
  const payload={model,max_tokens:4096,messages:input};
  if(instructions)payload.system=instructions;
  const upstream=await fetch("https://api.anthropic.com/v1/messages",{
    method:"POST",
    headers:{"Content-Type":"application/json","x-api-key":process.env.ANTHROPIC_API_KEY,"anthropic-version":"2023-06-01"},
    body:JSON.stringify(payload)
  });
  const data=await upstream.json().catch(()=>({}));
  if(!upstream.ok){const error=new Error(String(data?.error?.message||"Ошибка Claude API.").slice(0,350));error.status=upstream.status;throw error}
  const text=(data.content||[]).filter(part=>part.type==="text").map(part=>part.text||"").join("").trim();
  if(!text)throw Object.assign(new Error("Claude не вернул текстовый ответ."),{status:502});
  return text;
}
async function callDeepSeek(model,messages,image,instructions){
  if(image&&model!=="deepseek-flash")throw Object.assign(new Error("DeepSeek V4 Pro не принимает изображения. Выбери DeepSeek Flash для работы с фото."),{status:400});
  const input=messages.map((m,index)=>{
    let content=m.text;
    if(image&&index===messages.length-1&&m.role==="user")content=[{type:"text",text:m.text},{type:"image_url",image_url:{url:"data:"+image.mimeType+";base64,"+image.data,detail:"auto"}}];
    return {role:m.role,content};
  });
  if(instructions)input.unshift({role:"system",content:instructions});
  const upstream=await fetch("https://api.deepseek.com/chat/completions",{
    method:"POST",
    headers:{"Content-Type":"application/json","Authorization":"Bearer "+process.env.DEEPSEEK_API_KEY},
    body:JSON.stringify({model,messages:input,max_tokens:4096,stream:false,thinking:{type:"disabled"},reasoning_effort:"none"})
  });
  const data=await upstream.json().catch(()=>({}));
  if(!upstream.ok){const error=new Error(String(data?.error?.message||"Ошибка DeepSeek API.").slice(0,350));error.status=upstream.status;throw error}
  const text=data.choices?.[0]?.message?.content;
  if(typeof text!=="string"||!text.trim())throw Object.assign(new Error("DeepSeek не вернул текстовый ответ."),{status:502});
  return text.trim();
}
async function callOpenAI(model, messages, image, instructions) {
  const input = messages.map((m,index) => {
    // Responses API accepts input_text for user messages and output_text
    // for assistant messages in the conversation history.
    const content = [{type:m.role === "assistant" ? "output_text" : "input_text",text:m.text}];
    if (image && index === messages.length - 1 && m.role === "user") {
      content.push({type:"input_image",image_url:"data:"+image.mimeType+";base64,"+image.data,detail:"auto"});
    }
    return {role:m.role,content};
  });
  const upstream = await fetch("https://api.openai.com/v1/responses", {
    method:"POST",
    headers:{"Content-Type":"application/json","Authorization":"Bearer "+process.env.OPENAI_API_KEY},
    body:JSON.stringify({model,input,instructions:instructions||undefined,max_output_tokens:4096})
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
async function chat(req, res) {
  if (req.method !== "POST") { res.setHeader("Allow","POST"); return send(res,405,{error:"Method not allowed"}); }
  const origin = req.headers.origin;
  if (origin && !isAllowedOrigin(req)) return send(res,403,{error:"Cross-origin request blocked"});
  const ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown").split(",")[0].trim();
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter(t => now - t < 60_000);
  if (recent.length >= 20) return send(res,429,{error:"Слишком много запросов. Подожди минуту."});
  recent.push(now); hits.set(ip,recent);
  let body;
  try { body = await readBody(req); }
  catch (e) { return send(res,e.message === "BODY_TOO_LARGE" ? 413 : 400,{error:e.message === "BODY_TOO_LARGE" ? "Запрос слишком большой." : "Некорректный JSON."}); }
  if (TELEGRAM_TOKEN && !verifyTelegramInitData(body.initData)) return send(res,401,{error:"Открой VORTEX AI через Telegram, чтобы продолжить."});
  let prepared;
  try { prepared = prepareMessages(body); }
  catch (e) { return send(res,e.status || 400,{error:e.message}); }

  const selection = String(body.model || "gemini:gemini-3.5-flash-lite");
  const separator = selection.indexOf(":");
  const provider = separator > 0 ? selection.slice(0,separator) : "gemini";
  const model = separator > 0 ? selection.slice(separator+1) : selection;

  if(provider==="claude"){
    if(!CLAUDE_MODELS.has(model))return send(res,400,{error:"Выбранная модель Claude не разрешена сервером."});
    if(!process.env.ANTHROPIC_API_KEY)return send(res,503,{error:"Claude не подключён: добавь ANTHROPIC_API_KEY в Railway → Variables."});
    try{const text=await callClaude(model,prepared.messages,prepared.image,prepared.instructions);return send(res,200,{text,provider:"claude",model})}
    catch(e){return send(res,e.status===429?429:e.status===400?400:502,{error:e.message||"Не удалось связаться с Claude."})}
  }
  if(provider==="deepseek"){
    if(!DEEPSEEK_MODELS.has(model))return send(res,400,{error:"Выбранная модель DeepSeek не разрешена сервером."});
    if(!process.env.DEEPSEEK_API_KEY)return send(res,503,{error:"DeepSeek не подключён: добавь DEEPSEEK_API_KEY в Railway → Variables."});
    try{const text=await callDeepSeek(model,prepared.messages,prepared.image,prepared.instructions);return send(res,200,{text,provider:"deepseek",model})}
    catch(e){return send(res,e.status===429?429:e.status===400?400:502,{error:e.message||"Не удалось связаться с DeepSeek."})}
  }
  if (provider === "openai") {
    if (!OPENAI_MODELS.has(model)) return send(res,400,{error:"Выбранная модель OpenAI не разрешена сервером."});
    if (!process.env.OPENAI_API_KEY) return send(res,503,{error:"ChatGPT пока не подключён: добавь OPENAI_API_KEY в Railway → Variables."});
    try {
      const text = await callOpenAI(model,prepared.messages,prepared.image,prepared.instructions);
      return send(res,200,{text,provider:"openai",model});
    } catch (e) {
      return send(res,e.status === 429 ? 429 : e.status === 400 ? 400 : 502,{error:e.message || "Не удалось связаться с OpenAI."});
    }
  }
  if (provider !== "gemini" || !GEMINI_MODELS.has(model)) return send(res,400,{error:"Выбранная AI-модель не разрешена сервером."});
  if (!process.env.GEMINI_API_KEY) return send(res,503,{error:"Gemini пока не настроен: добавь GEMINI_API_KEY в Railway → Variables."});

  const attempts = [model,...GEMINI_FALLBACKS.filter(x => x !== model)];
  let lastError;
  for (const candidate of attempts) {
    try {
      const text = await callGemini(candidate,prepared.messages,prepared.image,prepared.instructions);
      return send(res,200,{text,provider:"gemini",model:candidate,fallback:candidate !== model});
    } catch (e) {
      lastError = e;
      const transient = [429,500,502,503,504].includes(e.status);
      if (!transient) return send(res,e.status === 400 ? 400 : 502,{error:e.message || "Ошибка Gemini API."});
    }
  }
  return send(res,lastError?.status === 429 ? 429 : 502,{error:"Сейчас перегружены все доступные модели Gemini. Попробуй выбрать ChatGPT или повторить позже."});
}
const server = http.createServer(async (req,res) => {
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
  if (pathname === "/api/analytics/open") {
    if(req.method!=="POST"){res.setHeader("Allow","POST");return send(res,405,{error:"Method not allowed"})}
    let body;try{body=await readBody(req,12000)}catch{return send(res,400,{error:"Invalid request"})}
    const user=verifyTelegramInitData(body.initData);
    if(!user)return send(res,401,{error:"Telegram session is not verified"});
    const session=crypto.createHash("sha256").update(body.initData).digest("hex");
    if(body.event==="panel_open"&&!analytics.panelSessions.has(session)){analytics.panelSessions.add(session);recordPanelOpen(user.id);if(analytics.panelSessions.size>50000)analytics.panelSessions.clear()}
    if(body.event==="panel_ping")analytics.onlineSessions.set(session,{userId:String(user.id),lastSeen:Date.now()});
    return send(res,200,{ok:true,admin:String(user.username||"").toLowerCase()==="paxexe"});
  }
  if (pathname === "/api/admin/stats") {
    if(req.method!=="GET"){res.setHeader("Allow","GET");return send(res,405,{error:"Method not allowed"})}
    const user=verifyTelegramInitData(String(req.headers["x-telegram-init-data"]||""));
    if(!user||String(user.username||"").toLowerCase()!=="paxexe")return send(res,403,{error:"Доступ закрыт"});
    const now=Date.now();for(const [key,value] of analytics.onlineSessions){if(now-value.lastSeen>90000)analytics.onlineSessions.delete(key)}
    const today=analytics.days.get(dayKey());
    const days=[];for(let i=13;i>=0;i--){const d=new Date();d.setUTCDate(d.getUTCDate()-i);const key=d.toISOString().slice(0,10);const value=analytics.days.get(key);days.push({date:key,botStarts:value?.botStarts||0,botUsers:value?.botUsers.size||0,panelOpens:value?.panelOpens||0,panelUsers:value?.panelUsers.size||0,totalPeople:value?.allUsers.size||0})}
    return send(res,200,{botStarts:analytics.botStarts,botUsers:analytics.botUsers.size,panelOpens:analytics.panelOpens,panelUsers:analytics.panelUsers.size,totalPeople:analytics.allUsers.size,onlineNow:analytics.onlineSessions.size,todayBotStarts:today?.botStarts||0,todayPanelOpens:today?.panelOpens||0,days,period:"С момента последнего запуска сервера",updatedAt:new Date().toISOString()});
  }
  if (pathname === "/api/chat") return chat(req,res);
  if (pathname === "/api/health") return send(res,200,{ok:true,geminiConfigured:Boolean(process.env.GEMINI_API_KEY),openaiConfigured:Boolean(process.env.OPENAI_API_KEY),claudeConfigured:Boolean(process.env.ANTHROPIC_API_KEY),deepseekConfigured:Boolean(process.env.DEEPSEEK_API_KEY),providers:["gemini","openai","claude","deepseek"],geminiModels:[...GEMINI_MODELS],openaiModels:[...OPENAI_MODELS],claudeModels:[...CLAUDE_MODELS],deepseekModels:[...DEEPSEEK_MODELS]});
  if (req.method !== "GET" && req.method !== "HEAD") { res.writeHead(405); return res.end("Method not allowed"); }
  let filePath = path.resolve(ROOT, "." + decodeURIComponent(pathname === "/" ? "/index.html" : pathname));
  if (!filePath.startsWith(ROOT + path.sep) && filePath !== path.join(ROOT,"index.html")) { res.writeHead(403); return res.end("Forbidden"); }
  fs.stat(filePath,(err,stat) => {
    if (err || !stat.isFile()) { res.writeHead(404,{"Content-Type":"text/plain; charset=utf-8"}); return res.end("Not found"); }
    res.writeHead(200,{"Content-Type":MIME[path.extname(filePath).toLowerCase()] || "application/octet-stream","X-Content-Type-Options":"nosniff"});
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(filePath).pipe(res);
  });
});


// Telegram private-chat bot. It is activated when TELEGRAM_BOT_TOKEN is set in Railway.
const TELEGRAM_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const TELEGRAM_API = TELEGRAM_TOKEN ? "https://api.telegram.org/bot" + TELEGRAM_TOKEN : null;
const telegramOffsets = new Map();
const telegramMemoryFile = path.join(process.env.DATA_DIR || "/tmp", "telegram-memory.json");
const SUPABASE_URL = String(process.env.SUPABASE_URL || "").replace(/\/$/, "");
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const hasSupabaseMemory = Boolean(SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY);
const telegramHistories = new Map();
const telegramModes = new Map();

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
async function loadTelegramMemory() {
  if (!hasSupabaseMemory) {
    console.warn("Persistent Telegram memory is not configured; using temporary local storage.");
    loadLocalTelegramMemory();
    return;
  }
  try {
    const response = await fetch(SUPABASE_URL + "/rest/v1/telegram_memories?select=chat_id,history", {
      headers: {apikey:SUPABASE_SERVICE_ROLE_KEY,Authorization:"Bearer " + SUPABASE_SERVICE_ROLE_KEY}
    });
    if (!response.ok) throw new Error("Supabase read failed with HTTP " + response.status);
    const rows = await response.json();
    for (const row of rows) if (row && row.chat_id && Array.isArray(row.history)) telegramHistories.set(String(row.chat_id),row.history.slice(-50));
    console.log("Persistent Telegram memory loaded from Supabase for " + telegramHistories.size + " chats");
  } catch (error) {
    console.error("Supabase memory load failed:",error.message);
    loadLocalTelegramMemory();
  }
}
async function saveTelegramMemory(chatId) {
  const key = String(chatId);
  const history = telegramHistories.get(key) || [];
  if (hasSupabaseMemory) {
    try {
      const response = await fetch(SUPABASE_URL + "/rest/v1/telegram_memories?on_conflict=chat_id", {
        method:"POST",
        headers:{
          apikey:SUPABASE_SERVICE_ROLE_KEY,
          Authorization:"Bearer " + SUPABASE_SERVICE_ROLE_KEY,
          "Content-Type":"application/json",
          Prefer:"resolution=merge-duplicates,return=minimal"
        },
        body:JSON.stringify({chat_id:key,history:history.slice(-50),updated_at:new Date().toISOString()})
      });
      if (!response.ok) throw new Error("Supabase write failed with HTTP " + response.status);
      return;
    } catch (error) { console.error("Supabase memory save failed:",error.message); }
  }
  saveLocalTelegramMemory();
}
async function deleteTelegramMemory(chatId) {
  const key = String(chatId);
  if (hasSupabaseMemory) {
    try {
      const response = await fetch(SUPABASE_URL + "/rest/v1/telegram_memories?chat_id=eq." + encodeURIComponent(key), {
        method:"DELETE",
        headers:{apikey:SUPABASE_SERVICE_ROLE_KEY,Authorization:"Bearer " + SUPABASE_SERVICE_ROLE_KEY}
      });
      if (!response.ok) throw new Error("Supabase delete failed with HTTP " + response.status);
      return;
    } catch (error) { console.error("Supabase memory delete failed:",error.message); }
  }
  saveLocalTelegramMemory();
}
const BOT_SYSTEM_PROMPT = [
  "Ты VORTEX AI — дружелюбный, умный и естественный русскоязычный помощник в личном чате Telegram.",
  "Веди себя как живой полезный собеседник: отвечай на приветствия и короткие сообщения коротко, тепло и по-человечески.",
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

async function telegramAnswer(chatId, userText, mode = "chat") {
  const key = String(chatId);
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
  const messages = [
    {role:"user",text:BOT_SYSTEM_PROMPT + "\n" + modePrompt},
    ...history.slice(-12),
    {role:"user",text:userText.slice(0,12000)}
  ];
  try {
    let answer;
    const model = "gemini-3.5-flash-lite";
    for (const candidate of [model,...GEMINI_FALLBACKS.filter(x=>x!==model)]) {
      try { answer = await callGemini(candidate,messages,null); break; }
      catch (error) {
        if (![429,500,502,503,504].includes(error.status)) throw error;
      }
    }
    if (!answer) throw new Error("Сейчас AI перегружен. Попробуй ещё раз чуть позже.");
    const updated = [...history,{role:"user",text:userText.slice(0,12000)},{role:"assistant",text:answer}].slice(-16);
    telegramHistories.set(key,updated);
    await saveTelegramMemory(key);
    await telegramSend(chatId,answer);
  } catch (error) {
    console.error("Telegram AI reply failed:",error.message);
    await telegramSend(chatId,"Сейчас не получилось получить ответ от AI. Попробуй ещё раз через минуту.");
  }
}
async function telegramHandleUpdate(update) {
  const message = update.message;
  if (!message || !message.chat || message.chat.type !== "private" || !message.from || message.from.is_bot) return;
  const chatId = message.chat.id;
  const text = String(message.text || message.caption || "").trim();
  if (!text) {
    await telegramSend(chatId,"Пока я умею работать с текстовыми сообщениями. Напиши, что тебе нужно 🙂");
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
      telegramModes.set(String(chatId),"chat");
      await telegramSend(chatId,
        "Привет! Я VORTEX AI 👋\n\nМожешь просто написать мне что угодно — отвечу обычным сообщением, без ненужного кода.\n\nКоманды:\n/programming — программирование и отладка\n/code — режим написания кода\n/study — учёба и объяснения\n/translate — переводчик\n/writing — тексты и редактура\n/chat — обычное общение\n/clear — очистить контекст диалога\n/help — помощь\n\nИли просто напиши «ку» 🙂");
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
  try {
    await telegramCall("deleteWebhook",{drop_pending_updates:false});
    await telegramCall("setMyCommands",{commands});
    const me = await telegramCall("getMe");
    console.log("Telegram bot polling started: @" + me.username);
  } catch (error) {
    console.error("Telegram bot setup failed:",error.message);
    return;
  }
  let offset = 0;
  const poll = async () => {
    try {
      const updates = await telegramCall("getUpdates",{offset,timeout:30,allowed_updates:["message"]});
      for (const update of updates) {
        offset = Math.max(offset,update.update_id + 1);
        try { await telegramHandleUpdate(update); }
        catch (error) { console.error("Telegram update failed:",error.message); }
      }
    } catch (error) {
      console.error("Telegram polling error:",error.message);
      await new Promise(resolve=>setTimeout(resolve,3000));
    }
    setImmediate(poll);
  };
  poll();
}

server.listen(PORT,"0.0.0.0",() => console.log("VORTEX AI listening on " + PORT));
loadTelegramMemory().finally(() => startTelegramBot());

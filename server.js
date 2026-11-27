const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = __dirname;
const PORT = Number(process.env.PORT || 3000);
const GEMINI_MODELS = new Set(["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-3.1-pro-preview"]);
const OPENAI_MODELS = new Set(["gpt-6.2-sol", "gpt-6-luna", "gpt-6.2-astra"]);
const GEMINI_FALLBACKS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.8-flash"];
const MIME = { ".html":"text/html; charset=utf-8", ".css":"text/css; charset=utf-8", ".js":"text/javascript; charset=utf-8", ".json":"application/json; charset=utf-8", ".svg":"image/svg+xml", ".png":"image/png", ".jpg":"image/jpeg", ".jpeg":"image/jpeg", ".ico":"image/x-icon", ".webp":"image/webp" };
const hits = new Map();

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
  return {messages:clean,image};
}
async function callGemini(model, messages, image) {
  const contents = messages.map(m => ({role:m.role === "assistant" ? "model" : "user",parts:[{text:m.text}]}));
  if (image) {
    const last = [...contents].reverse().find(x => x.role === "user");
    if (last) last.parts.push({inlineData:{mimeType:image.mimeType,data:image.data}});
  }
  const upstream = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent", {
    method:"POST",
    headers:{"Content-Type":"application/json","x-goog-api-key":process.env.GEMINI_API_KEY},
    body:JSON.stringify({contents,generationConfig:{temperature:0.7,maxOutputTokens:2048}})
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
async function callOpenAI(model, messages, image) {
  const input = messages.map((m,index) => {
    const content = [{type:"input_text",text:m.text}];
    if (image && index === messages.length - 1 && m.role === "user") {
      content.push({type:"input_image",image_url:"data:"+image.mimeType+";base64,"+image.data,detail:"auto"});
    }
    return {role:m.role,content};
  });
  const upstream = await fetch("https://api.openai.com/v1/responses", {
    method:"POST",
    headers:{"Content-Type":"application/json","Authorization":"Bearer "+process.env.OPENAI_API_KEY},
    body:JSON.stringify({model,input,max_output_tokens:2048})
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
  const allowedOrigins = new Set([
    "https://kqxwx.github.io",
    "https://vortex-ai-production-202dd523.up.railway.app"
  ]);
  if (origin && !allowedOrigins.has(origin)) return send(res,403,{error:"Cross-origin request blocked"});
  const ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown").split(",")[0].trim();
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter(t => now - t < 60_000);
  if (recent.length >= 20) return send(res,429,{error:"Слишком много запросов. Подожди минуту."});
  recent.push(now); hits.set(ip,recent);
  let body;
  try { body = await readBody(req); }
  catch (e) { return send(res,e.message === "BODY_TOO_LARGE" ? 413 : 400,{error:e.message === "BODY_TOO_LARGE" ? "Запрос слишком большой." : "Некорректный JSON."}); }
  let prepared;
  try { prepared = prepareMessages(body); }
  catch (e) { return send(res,e.status || 400,{error:e.message}); }

  const selection = String(body.model || "gemini:gemini-3.5-flash-lite");
  const separator = selection.indexOf(":");
  const provider = separator > 0 ? selection.slice(0,separator) : "gemini";
  const model = separator > 0 ? selection.slice(separator+1) : selection;

  if (provider === "openai") {
    if (!OPENAI_MODELS.has(model)) return send(res,400,{error:"Выбранная модель OpenAI не разрешена сервером."});
    if (!process.env.OPENAI_API_KEY) return send(res,503,{error:"ChatGPT пока не подключён: добавь OPENAI_API_KEY в Railway → Variables."});
    try {
      const text = await callOpenAI(model,prepared.messages,prepared.image);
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
      const text = await callGemini(candidate,prepared.messages,prepared.image);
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
  const allowedOrigins = new Set([
    "https://kqxwx.github.io",
    "https://vortex-ai-production-202dd523.up.railway.app"
  ]);
  if (origin && allowedOrigins.has(origin)) {
    res.setHeader("Access-Control-Allow-Origin",origin);
    res.setHeader("Vary","Origin");
    res.setHeader("Access-Control-Allow-Methods","GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers","Content-Type");
  }
  if (req.method === "OPTIONS") {
    if (origin && !allowedOrigins.has(origin)) return send(res,403,{error:"Cross-origin request blocked"});
    res.writeHead(204);
    return res.end();
  }
  const pathname = new URL(req.url,"http://localhost").pathname;
  if (pathname === "/api/chat") return chat(req,res);
  if (pathname === "/api/health") return send(res,200,{ok:true,geminiConfigured:Boolean(process.env.GEMINI_API_KEY),openaiConfigured:Boolean(process.env.OPENAI_API_KEY),providers:["gemini","openai"],geminiModels:[...GEMINI_MODELS],openaiModels:[...OPENAI_MODELS]});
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
server.listen(PORT,"0.0.0.0",() => console.log("VORTEX AI listening on " + PORT));

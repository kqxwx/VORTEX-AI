const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = __dirname;
const PORT = Number(process.env.PORT || 3000);
const MODELS = new Set(["gemini-3.8-flash", "gemini-3.1-pro-preview", "gemini-3.1-flash-lite"]);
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
async function chat(req, res) {
  if (req.method !== "POST") { res.setHeader("Allow","POST"); return send(res,405,{error:"Method not allowed"}); }
  const origin = req.headers.origin;
  if (origin) {
    try { if (new URL(origin).host !== req.headers.host) return send(res,403,{error:"Cross-origin request blocked"}); }
    catch { return send(res,403,{error:"Invalid origin"}); }
  }
  const ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown").split(",")[0].trim();
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter(t => now - t < 60_000);
  if (recent.length >= 20) return send(res,429,{error:"Слишком много запросов. Подожди минуту."});
  recent.push(now); hits.set(ip,recent);
  if (!process.env.GEMINI_API_KEY) return send(res,503,{error:"Сервер ещё не настроен: добавь GEMINI_API_KEY в Railway → Variables."});
  let body;
  try { body = await readBody(req); }
  catch (e) { return send(res,e.message === "BODY_TOO_LARGE" ? 413 : 400,{error:e.message === "BODY_TOO_LARGE" ? "Запрос слишком большой." : "Некорректный JSON."}); }
  const model = String(body.model || "gemini-3.8-flash");
  if (!MODELS.has(model)) return send(res,400,{error:"Выбранная AI-модель не разрешена сервером."});
  const messages = Array.isArray(body.messages) ? body.messages.slice(-20) : [];
  const contents = [];
  let total = 0;
  for (const item of messages) {
    if (!item || !["user","model"].includes(item.role) || typeof item.text !== "string") continue;
    const text = item.text.trim().slice(0,12000);
    if (!text) continue;
    total += text.length;
    contents.push({ role:item.role, parts:[{text}] });
  }
  if (!contents.length) return send(res,400,{error:"Напиши сообщение для AI."});
  if (total > 40000) return send(res,413,{error:"Слишком большой диалог. Начни новый чат."});
  if (body.image) {
    const img = body.image;
    if (typeof img.data !== "string" || img.data.length > 2_500_000 || !["image/jpeg","image/png","image/webp","image/gif"].includes(img.mimeType)) return send(res,400,{error:"Фото слишком большое или неподдерживаемого формата."});
    const last = [...contents].reverse().find(x => x.role === "user");
    if (last) last.parts.push({inlineData:{mimeType:img.mimeType,data:img.data}});
  }
  try {
    const upstream = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent", {
      method:"POST",
      headers:{"Content-Type":"application/json","x-goog-api-key":process.env.GEMINI_API_KEY},
      body:JSON.stringify({contents,generationConfig:{temperature:0.7,maxOutputTokens:2048}})
    });
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) return send(res,upstream.status === 429 ? 429 : upstream.status === 400 ? 400 : 502,{error:String(data?.error?.message || "Ошибка Gemini API.").slice(0,350)});
    const text = (data.candidates || []).flatMap(c => c.content?.parts || []).map(p => p.text || "").join("").trim();
    if (!text) return send(res,502,{error:"Gemini не вернул текстовый ответ. Попробуй ещё раз."});
    return send(res,200,{text,model});
  } catch { return send(res,502,{error:"Не удалось связаться с Gemini API."}); }
}
const server = http.createServer(async (req,res) => {
  const pathname = new URL(req.url,"http://localhost").pathname;
  if (pathname === "/api/chat") return chat(req,res);
  if (pathname === "/api/health") return send(res,200,{ok:true,provider:"Google Gemini",configured:Boolean(process.env.GEMINI_API_KEY),models:[...MODELS]});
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

const ALLOWED_MODELS = new Set([
  "gemini-3.6-flash",
  "gemini-3.1-pro-preview",
  "gemini-3.1-flash-lite"
]);
const recentRequests = new Map();

function json(res, status, payload) {
  res.status(status).setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  return res.end(JSON.stringify(payload));
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return json(res, 405, { error: "Method not allowed" });
  }

  // Browser requests must be same-origin. This is not a substitute for user auth,
  // but blocks ordinary cross-site browser abuse.
  const origin = req.headers.origin;
  const host = req.headers.host;
  if (origin) {
    try {
      if (new URL(origin).host !== host) return json(res, 403, { error: "Cross-origin request blocked" });
    } catch {
      return json(res, 403, { error: "Invalid request origin" });
    }
  }

  const ip = String(req.headers["x-forwarded-for"] || "unknown").split(",")[0].trim();
  const now = Date.now();
  const recent = (recentRequests.get(ip) || []).filter(t => now - t < 60_000);
  if (recent.length >= 20) return json(res, 429, { error: "Слишком много запросов. Подожди минуту." });
  recent.push(now);
  recentRequests.set(ip, recent);

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return json(res, 503, { error: "Сервер ещё не настроен: добавь GEMINI_API_KEY в Vercel → Settings → Environment Variables и redeploy." });

  const body = req.body && typeof req.body === "object" ? req.body : {};
  const model = String(body.model || "gemini-3.6-flash");
  if (!ALLOWED_MODELS.has(model)) return json(res, 400, { error: "Эта AI-модель не разрешена сервером." });

  const incoming = Array.isArray(body.messages) ? body.messages.slice(-20) : [];
  const contents = [];
  let totalChars = 0;
  for (const item of incoming) {
    if (!item || !["user", "model"].includes(item.role) || typeof item.text !== "string") continue;
    const text = item.text.trim().slice(0, 12_000);
    if (!text) continue;
    totalChars += text.length;
    contents.push({ role: item.role, parts: [{ text }] });
  }
  if (!contents.length) return json(res, 400, { error: "Напиши сообщение для AI." });
  if (totalChars > 40_000) return json(res, 413, { error: "Слишком большой диалог. Начни новый чат." });

  const image = body.image;
  if (image) {
    if (typeof image.data !== "string" || image.data.length > 2_500_000 ||
        !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(image.mimeType)) {
      return json(res, 400, { error: "Фото слишком большое или имеет неподдерживаемый формат." });
    }
    const lastUser = [...contents].reverse().find(item => item.role === "user");
    if (lastUser) lastUser.parts.push({ inlineData: { mimeType: image.mimeType, data: image.data } });
  }

  try {
    const upstream = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          contents,
          generationConfig: { temperature: 0.7, maxOutputTokens: 2048 }
        })
      }
    );
    const result = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      const providerMessage = result?.error?.message || "Google Gemini API вернул ошибку.";
      const status = upstream.status === 429 ? 429 : upstream.status === 400 ? 400 : 502;
      return json(res, status, { error: providerMessage.slice(0, 350) });
    }
    const text = (result.candidates || [])
      .flatMap(candidate => candidate.content?.parts || [])
      .map(part => part.text || "")
      .join("")
      .trim();
    if (!text) return json(res, 502, { error: "Gemini не вернул текстовый ответ. Попробуй переформулировать запрос." });
    return json(res, 200, { text, model });
  } catch (error) {
    return json(res, 502, { error: "Не удалось связаться с Gemini API. Попробуй ещё раз." });
  }
};

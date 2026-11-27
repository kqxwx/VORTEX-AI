module.exports = function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }
  res.setHeader("Cache-Control", "no-store");
  return res.status(200).json({
    ok: true,
    provider: "Google Gemini",
    configured: Boolean(process.env.GEMINI_API_KEY),
    models: ["gemini-3.6-flash", "gemini-3.1-pro-preview", "gemini-3.1-flash-lite"]
  });
};

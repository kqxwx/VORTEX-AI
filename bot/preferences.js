"use strict";

const fs = require("node:fs");
const path = require("node:path");

const GEMINI_MODEL = "gemini-3.5-flash-lite";
const compatibleApiKey = String(process.env.AI_COMPATIBLE_API_KEY || "").trim();
const compatibleBaseUrl = String(process.env.AI_COMPATIBLE_BASE_URL || "").trim();
const compatibleModel = String(process.env.AI_COMPATIBLE_MODEL || "").trim();
const compatibleEnabled = Boolean(compatibleApiKey && compatibleBaseUrl && compatibleModel);

const models = {
  [GEMINI_MODEL]: {
    label: "Gemini Flash-Lite",
    temperature: 0.7,
    provider: "gemini",
    model: GEMINI_MODEL
  }
};

if (compatibleEnabled) {
  models["compatible:" + compatibleModel] = {
    label: String(process.env.AI_COMPATIBLE_LABEL || compatibleModel).slice(0, 64),
    temperature: 0.7,
    provider: "openai-compatible",
    model: compatibleModel
  };
}

const ALLOWED_MODELS = Object.freeze(models);
const DEFAULT_MODEL = !process.env.GEMINI_API_KEY && compatibleEnabled
  ? "compatible:" + compatibleModel
  : GEMINI_MODEL;
const DEFAULT_SYSTEM_PROMPT = "You are VORTEX AI, a helpful assistant. Be clear, accurate and concise. Reply in the user's selected language.";

function normaliseTemperature(value, fallback = 0.7) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.max(0, Math.min(1.5, Math.round(number * 10) / 10));
}

function normalisePreferences(value = {}) {
  const model = Object.hasOwn(ALLOWED_MODELS, String(value.model || ""))
    ? String(value.model)
    : DEFAULT_MODEL;
  const language = ["ru", "en", "uk"].includes(String(value.language))
    ? String(value.language)
    : "en";
  const prompt = typeof value.systemPrompt === "string"
    ? value.systemPrompt.trim().slice(0, 3000)
    : "";
  return {
    language,
    model,
    temperature: normaliseTemperature(value.temperature, ALLOWED_MODELS[model].temperature),
    systemPrompt: prompt || DEFAULT_SYSTEM_PROMPT
  };
}

class PreferenceStore {
  constructor({ dataDir = process.env.DATA_DIR || "/tmp", supabaseUrl = "", supabaseKey = "" } = {}) {
    this.file = path.join(dataDir, "telegram-user-preferences.json");
    this.supabaseUrl = String(supabaseUrl || "").replace(/\/$/, "");
    this.supabaseKey = String(supabaseKey || "");
    this.supabaseEnabled = Boolean(this.supabaseUrl && this.supabaseKey);
    this.records = new Map();
    this.queues = new Map();
    this.loadLocal();
    this.loadRemote().catch(() => {
      console.warn("[bot-preferences] Remote preferences unavailable; local fallback remains active.");
    });
  }

  loadLocal() {
    try {
      const parsed = JSON.parse(fs.readFileSync(this.file, "utf8"));
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return;
      for (const [id, value] of Object.entries(parsed)) this.records.set(String(id), normalisePreferences(value));
    } catch (error) {
      if (error.code !== "ENOENT") console.warn("[bot-preferences] Local preferences could not be loaded.");
    }
  }

  get(userId) {
    return { ...normalisePreferences(this.records.get(String(userId))) };
  }

  async set(userId, patch) {
    const key = String(userId);
    const current = this.get(key);
    const next = normalisePreferences({ ...current, ...patch });
    this.records.set(key, next);
    this.saveLocal();
    if (this.supabaseEnabled) await this.enqueue(key, () => this.saveRemote(key, next));
    return { ...next };
  }

  async reset(userId) {
    return this.set(userId, {
      language: "en",
      model: DEFAULT_MODEL,
      temperature: 0.7,
      systemPrompt: DEFAULT_SYSTEM_PROMPT
    });
  }

  saveLocal() {
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      const tmp = this.file + ".tmp";
      fs.writeFileSync(tmp, JSON.stringify(Object.fromEntries(this.records)), { mode: 0o600 });
      fs.renameSync(tmp, this.file);
    } catch {
      console.warn("[bot-preferences] Local preferences could not be saved.");
    }
  }

  enqueue(key, operation) {
    const previous = this.queues.get(key) || Promise.resolve();
    const next = previous.catch(() => {}).then(operation);
    this.queues.set(key, next);
    return next.finally(() => {
      if (this.queues.get(key) === next) this.queues.delete(key);
    });
  }

  async loadRemote() {
    if (!this.supabaseEnabled) return;
    const headers = { apikey: this.supabaseKey };
    if (!this.supabaseKey.startsWith("sb_secret_")) headers.Authorization = "Bearer " + this.supabaseKey;
    const response = await fetch(this.supabaseUrl + "/rest/v1/telegram_preferences?select=user_id,preferences", {
      headers,
      signal: AbortSignal.timeout(8000)
    });
    if (!response.ok) throw new Error("storage unavailable");
    const rows = await response.json();
    if (!Array.isArray(rows)) throw new Error("invalid storage response");
    for (const row of rows) {
      if (!row || row.user_id === undefined) continue;
      if (!this.records.has(String(row.user_id))) this.records.set(String(row.user_id), normalisePreferences(row.preferences));
    }
    this.saveLocal();
  }

  async saveRemote(userId, preferences) {
    const headers = {
      apikey: this.supabaseKey,
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=minimal"
    };
    if (!this.supabaseKey.startsWith("sb_secret_")) headers.Authorization = "Bearer " + this.supabaseKey;
    try {
      const response = await fetch(this.supabaseUrl + "/rest/v1/telegram_preferences?on_conflict=user_id", {
        method: "POST",
        headers,
        body: JSON.stringify({ user_id: userId, preferences, updated_at: new Date().toISOString() }),
        signal: AbortSignal.timeout(8000)
      });
      if (!response.ok) throw new Error("storage unavailable");
    } catch {
      this.saveLocal();
      console.warn("[bot-preferences] Remote preferences unavailable; local copy retained.");
    }
  }
}

module.exports = {
  PreferenceStore,
  ALLOWED_MODELS,
  DEFAULT_MODEL,
  DEFAULT_SYSTEM_PROMPT,
  normalisePreferences,
  normaliseTemperature
};

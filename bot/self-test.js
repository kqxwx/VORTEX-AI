"use strict";

const assert = require("node:assert/strict");
const { translate, normaliseLanguage } = require("./i18n");
const { normalisePreferences, normaliseTemperature, ALLOWED_MODELS, DEFAULT_SYSTEM_PROMPT } = require("./preferences");

assert.equal(normaliseLanguage("ru-RU"), "ru");
assert.equal(normaliseLanguage("uk-UA"), "uk");
assert.equal(normaliseLanguage("en-US"), "en");
assert.equal(normaliseLanguage("de-DE"), "en");
assert.equal(translate("ru", "welcome").startsWith("Привет!"), true);
assert.equal(translate("uk", "welcome").startsWith("Привіт!"), true);
assert.equal(translate("unknown", "welcome").startsWith("Hi!"), true);

assert.equal(normaliseTemperature(-1), 0);
assert.equal(normaliseTemperature(2), 1.5);
assert.equal(normaliseTemperature("not-a-number"), 0.7);
assert.equal(normaliseTemperature(0.74), 0.7);

const defaults = normalisePreferences({});
assert.equal(defaults.language, "en");
assert.equal(defaults.model, "gemini-3.5-flash-lite");
assert.equal(defaults.temperature, ALLOWED_MODELS[defaults.model].temperature);
assert.equal(defaults.systemPrompt, DEFAULT_SYSTEM_PROMPT);

const custom = normalisePreferences({
  language: "uk",
  model: "not-an-enabled-model",
  temperature: 1.2,
  systemPrompt: "  Use clear, short answers.  "
});
assert.equal(custom.language, "uk");
assert.equal(custom.model, "gemini-3.5-flash-lite");
assert.equal(custom.temperature, 1.2);
assert.equal(custom.systemPrompt, "Use clear, short answers.");

const oversized = normalisePreferences({ systemPrompt: "x".repeat(5000) });
assert.equal(oversized.systemPrompt.length, 3000);

console.log("Telegram bot self-tests passed.");

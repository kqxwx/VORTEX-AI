"use strict";

const EN = {
  welcome: "Hi! I’m VORTEX AI. Send a message and I’ll help with ideas, learning, writing and code.",
  help: "Commands:\n/start — start the assistant\n/help — show this help\n/model — choose an AI model\n/lang — choose reply language\n/reset — clear this conversation\n/settings — view your preferences\n\nYou can also send a photo or a supported document.",
  chooseModel: "Choose an AI model:",
  chooseLanguage: "Choose your reply language:",
  modelSaved: "Model saved: {value}",
  languageSaved: "Language saved: {value}",
  settings: "Your settings\nLanguage: {language}\nModel: {model}\nTemperature: {temperature}\nSystem prompt: {prompt}",
  resetDone: "This conversation has been cleared.",
  unknownCommand: "Unknown command. Use /help to see available commands.",
  cancelled: "Cancelled.",
  aiBusy: "The AI service is busy right now. Please try again shortly.",
  aiTimeout: "The AI request timed out. Please try again.",
  aiUnavailable: "The AI provider is temporarily unavailable. Please try again later.",
  aiNotConfigured: "The AI provider is not configured on the server yet.",
  attachmentUnsupported: "Please send a text message, a photo, or a supported document.",
  openApp: "Open VORTEX AI",
  settingsHint: "To change a setting, use /model or /lang.",
  invalidModel: "That model is not available. Choose one from the buttons below.",
  invalidLanguage: "Choose RU, EN or UK using the buttons below.",
  temperature: "Temperature saved: {value}",
  promptSaved: "System prompt saved."
};

const RU = {
  welcome: "Привет! Я VORTEX AI. Напиши сообщение — помогу с идеями, учёбой, текстами и кодом.",
  help: "Команды:\n/start — запустить ассистента\n/help — показать эту справку\n/model — выбрать AI-модель\n/lang — выбрать язык ответа\n/reset — очистить этот диалог\n/settings — посмотреть настройки\n\nТакже можно отправить фото или поддерживаемый документ.",
  chooseModel: "Выбери AI-модель:",
  chooseLanguage: "Выбери язык ответов:",
  modelSaved: "Модель сохранена: {value}",
  languageSaved: "Язык сохранён: {value}",
  settings: "Твои настройки\nЯзык: {language}\nМодель: {model}\nТемпература: {temperature}\nСистемный промт: {prompt}",
  resetDone: "История этого диалога очищена.",
  unknownCommand: "Неизвестная команда. Напиши /help, чтобы посмотреть список команд.",
  cancelled: "Отменено.",
  aiBusy: "Сервис AI сейчас занят. Попробуй ещё раз чуть позже.",
  aiTimeout: "AI не успел ответить. Попробуй отправить запрос ещё раз.",
  aiUnavailable: "Провайдер AI временно недоступен. Попробуй позже.",
  aiNotConfigured: "Провайдер AI ещё не настроен на сервере.",
  attachmentUnsupported: "Отправь текст, фото или поддерживаемый документ.",
  openApp: "Открыть VORTEX AI",
  settingsHint: "Чтобы изменить настройку, используй /model или /lang.",
  invalidModel: "Эта модель недоступна. Выбери модель кнопкой ниже.",
  invalidLanguage: "Выбери RU, EN или UK кнопками ниже.",
  temperature: "Температура сохранена: {value}",
  promptSaved: "Системный промт сохранён."
};

const UK = {
  welcome: "Привіт! Я VORTEX AI. Напиши повідомлення — допоможу з ідеями, навчанням, текстами та кодом.",
  help: "Команди:\n/start — запустити асистента\n/help — показати цю довідку\n/model — вибрати AI-модель\n/lang — вибрати мову відповіді\n/reset — очистити цю розмову\n/settings — переглянути налаштування\n\nТакож можна надіслати фото або підтримуваний документ.",
  chooseModel: "Вибери AI-модель:",
  chooseLanguage: "Вибери мову відповідей:",
  modelSaved: "Модель збережено: {value}",
  languageSaved: "Мову збережено: {value}",
  settings: "Твої налаштування\nМова: {language}\nМодель: {model}\nТемпература: {temperature}\nСистемний промт: {prompt}",
  resetDone: "Історію цієї розмови очищено.",
  unknownCommand: "Невідома команда. Напиши /help, щоб переглянути доступні команди.",
  cancelled: "Скасовано.",
  aiBusy: "Сервіс AI зараз зайнятий. Спробуй ще раз трохи пізніше.",
  aiTimeout: "AI не встиг відповісти. Спробуй надіслати запит ще раз.",
  aiUnavailable: "Провайдер AI тимчасово недоступний. Спробуй пізніше.",
  aiNotConfigured: "Провайдер AI ще не налаштований на сервері.",
  attachmentUnsupported: "Надішли текст, фото або підтримуваний документ.",
  openApp: "Відкрити VORTEX AI",
  settingsHint: "Щоб змінити налаштування, використовуй /model або /lang.",
  invalidModel: "Ця модель недоступна. Вибери модель кнопкою нижче.",
  invalidLanguage: "Вибери RU, EN або UK кнопками нижче.",
  temperature: "Температуру збережено: {value}",
  promptSaved: "Системний промт збережено."
};

const CATALOG = Object.freeze({ en: EN, ru: RU, uk: UK });
const LANGUAGE_NAMES = Object.freeze({ en: "English", ru: "Русский", uk: "Українська" });

function normaliseLanguage(value) {
  const language = String(value || "").toLowerCase().split(/[-_]/)[0];
  return Object.hasOwn(CATALOG, language) ? language : "en";
}

function translate(language, key, values = {}) {
  const dictionary = CATALOG[normaliseLanguage(language)] || EN;
  const template = dictionary[key] || EN[key] || key;
  return String(template).replace(/\{([a-zA-Z0-9_]+)\}/g, (_, name) =>
    Object.hasOwn(values, name) ? String(values[name]) : ""
  );
}

module.exports = { translate, normaliseLanguage, LANGUAGE_NAMES, CATALOG };

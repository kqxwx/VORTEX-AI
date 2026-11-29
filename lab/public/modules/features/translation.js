export function createTranslationFeature({
  $,
  on,
  API,
  modelSelector,
  translateModelSelector,
  modelDefault,
  tg,
  toast,
  copyText
}) {
  async function translateText() {
    const source = $("#translateInput")?.value.trim();
    if (!source) {
      toast("Введи текст для перевода");
      return;
    }

    const button = $("#translateButton");
    const output = $("#translationOutput");
    if (!button || !output) return;

    button.disabled = true;
    button.textContent = "Перевожу…";
    output.textContent = "Выполняется перевод…";

    try {
      const response = await fetch(API.chat, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: translateModelSelector?.value || modelSelector?.value || modelDefault,
          messages: [{
            role: "user",
            text: "Переведи следующий текст на " + $("#translateTarget").value + ". Сохрани смысл, стиль и форматирование. Верни только перевод.\n\n" + source
          }],
          instructions: "Ты профессиональный переводчик. Не добавляй комментарии, только перевод.",
          initData: tg?.initData || ""
        })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Ошибка сервера");
      output.textContent = data.text || "Пустой ответ";
    } catch (error) {
      const detail = error.message || "ошибка соединения";
      output.textContent = "Не удалось перевести: " + detail +
        (/balance|quota|кредит|баланс/i.test(detail)
          ? "\n\nВыбери другую AI-модель в поле «AI-модель» выше."
          : "");
    } finally {
      button.disabled = false;
      button.textContent = "Перевести ↗";
    }
  }

  on("#translateButton", "click", translateText);
  on("#copyTranslation", "click", () => {
    const output = $("#translationOutput");
    if (output) copyText(output.textContent);
  });

  return { translateText };
}

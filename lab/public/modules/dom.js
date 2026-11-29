export function createDOM(root = document) {
  const $ = (selector) => root.querySelector(selector);
  const $$ = (selector) => Array.from(root.querySelectorAll(selector));
  const on = (selector, event, handler) => {
    const element = $(selector);
    if (element) element.addEventListener(event, handler);
    else console.warn("[VORTEX] Не найден элемент для обработчика:", selector);
  };
  return { $, $$, on };
}

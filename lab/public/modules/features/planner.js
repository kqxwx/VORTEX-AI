export function createPlannerFeature({ $, on, read, write, toast }) {
  const state = { tasks: read("vortex-tasks", []) };
  if (!Array.isArray(state.tasks)) state.tasks = [];
  state.tasks = state.tasks.filter((task) => task && typeof task === "object" && typeof task.text === "string").slice(0, 500).map((task, index) => ({ ...task, id: typeof task.id === "string" && task.id ? task.id : "legacy-task-" + index, text: task.text.slice(0, 160), done: !!task.done }));

  function renderTasks() {
    const list = $("#taskList");
    if (!list) return;
    list.replaceChildren();
    const done = state.tasks.filter((task) => task.done).length;
    const count = $("#taskCount");
    const summary = $("#miniTaskSummary");
    if (count) count.textContent = state.tasks.length + " задач";
    if (summary) summary.textContent = state.tasks.length
      ? done + " из " + state.tasks.length + " выполнено · " + (state.tasks.length - done) + " осталось"
      : "Пока нет задач. Добавь первую.";

    if (!state.tasks.length) {
      const empty = document.createElement("p");
      empty.className = "empty-state";
      empty.textContent = "Пока задач нет. Добавь первую.";
      list.append(empty);
      return;
    }

    state.tasks.forEach((item) => {
      const row = document.createElement("label");
      row.className = "task-item" + (item.done ? " done" : "");
      const check = document.createElement("input");
      check.type = "checkbox";
      check.checked = !!item.done;
      check.addEventListener("change", () => {
        item.done = check.checked;
        saveTasks();
      });
      const text = document.createElement("span");
      text.textContent = item.text;
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "task-delete";
      remove.textContent = "×";
      remove.setAttribute("aria-label", "Удалить задачу");
      remove.addEventListener("click", (event) => {
        event.preventDefault();
        state.tasks = state.tasks.filter((task) => task.id !== item.id);
        saveTasks();
      });
      row.append(check, text, remove);
      list.append(row);
    });
  }

  function saveTasks() {
    write("vortex-tasks", state.tasks);
    renderTasks();
  }

  function setTasks(next) {
    state.tasks = Array.isArray(next)
      ? next.filter((task) => task && typeof task === "object" && typeof task.text === "string").slice(0, 500).map((task, index) => ({
          ...task,
          id: typeof task.id === "string" && task.id ? task.id : "imported-task-" + index,
          text: String(task.text || "").slice(0, 160),
          done: !!task.done
        }))
      : [];
    saveTasks();
  }

  on("#taskForm", "submit", (event) => {
    event.preventDefault();
    const input = $("#taskInput");
    const text = input?.value.trim();
    if (!text) return;
    state.tasks.unshift({
      id: "t" + Date.now() + Math.random().toString(36).slice(2, 5),
      text,
      done: false
    });
    input.value = "";
    saveTasks();
  });

  renderTasks();

  let timerSeconds = 1500;
  let timerId = null;

  function updateTimer() {
    const text = $("#timerText");
    const status = $("#timerStatus");
    if (!text || !status) return;
    const minutes = String(Math.floor(timerSeconds / 60)).padStart(2, "0");
    const seconds = String(timerSeconds % 60).padStart(2, "0");
    text.textContent = minutes + ":" + seconds;
    status.textContent = timerId
      ? "Фокус-сессия идёт. Ты справишься."
      : "Один спокойный шаг за раз.";
  }

  on("#timerToggle", "click", () => {
    const button = $("#timerToggle");
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
      if (button) button.textContent = "Продолжить";
    } else {
      if (timerSeconds <= 0) timerSeconds = 1500;
      timerId = setInterval(() => {
        timerSeconds -= 1;
        updateTimer();
        if (timerSeconds <= 0) {
          clearInterval(timerId);
          timerId = null;
          if (button) button.textContent = "Начать заново";
          toast("Фокус-сессия завершена!");
        }
      }, 1000);
      if (button) button.textContent = "Пауза";
    }
    updateTimer();
  });

  on("#timerReset", "click", () => {
    if (timerId) clearInterval(timerId);
    timerId = null;
    timerSeconds = 1500;
    const button = $("#timerToggle");
    if (button) button.textContent = "Начать";
    updateTimer();
  });

  const ideas = [
    "Запиши идею, которую давно откладывал.",
    "Посмотри на привычную задачу под новым углом.",
    "Выдели 10 минут на то, что давно хотел изучить.",
    "Преврати одну мысль в конкретный следующий шаг.",
    "Сделай паузу и выбери одну главную цель на сегодня.",
    "Начни с маленького действия — не жди идеального момента."
  ];
  on("#newIdeaButton", "click", () => {
    const output = $("#ideaText");
    if (output) output.textContent = ideas[Math.floor(Math.random() * ideas.length)];
  });
  on("#resetMindButton", "click", () => toast("Сделай глубокий вдох. Ты можешь продолжить в своём темпе."));

  return { state, renderTasks, saveTasks, setTasks, updateTimer };
}

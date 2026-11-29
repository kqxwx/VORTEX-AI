export function createProjectsFeature({ $, on, read, write, toast }) {
  const state = { projects: read("vortex-projects", []) };
  if (!Array.isArray(state.projects)) state.projects = [];
  state.projects = state.projects.filter((project) => project && typeof project === "object" && typeof project.name === "string").slice(0, 200).map((project, index) => ({ id: typeof project.id === "string" && project.id ? project.id : "legacy-project-" + index, name: project.name.trim().slice(0, 50), description: String(project.description || "Личное рабочее пространство").slice(0, 240) }));

  function renderProjects() {
    const root = $("#projectsGrid");
    const home = $("#homeProjectList");
    if (!root || !home) return;
    root.replaceChildren();
    home.replaceChildren();

    if (!state.projects.length) {
      const homeEmpty = document.createElement("p");
      homeEmpty.textContent = "Создай отдельное пространство для своей идеи.";
      home.append(homeEmpty);
      const empty = document.createElement("p");
      empty.className = "empty-state";
      empty.textContent = "Пока проектов нет. Создай первый.";
      root.append(empty);
      return;
    }

    state.projects.forEach((project) => {
      const card = document.createElement("article");
      card.className = "project-card";
      const heading = document.createElement("h3");
      heading.textContent = project.name;
      const description = document.createElement("p");
      description.textContent = project.description || "Личное рабочее пространство";
      const remove = document.createElement("button");
      remove.className = "danger-button";
      remove.type = "button";
      remove.textContent = "Удалить";
      remove.addEventListener("click", () => {
        if (!confirm("Удалить проект «" + project.name + "»?")) return;
        state.projects = state.projects.filter((item) => item.id !== project.id);
        saveProjects();
      });
      card.append(heading, description, remove);
      root.append(card);
    });

    const summary = document.createElement("p");
    const count = state.projects.length;
    summary.textContent = count + " " + (count === 1 ? "проект" : count < 5 ? "проекта" : "проектов") + " в твоём пространстве.";
    home.append(summary);
  }

  function saveProjects() {
    write("vortex-projects", state.projects);
    renderProjects();
  }

  function setProjects(next) {
    state.projects = Array.isArray(next)
      ? next.slice(0, 200).filter((project) => project && typeof project.name === "string").map((project, index) => ({
          id: typeof project.id === "string" && project.id ? project.id : "imported-project-" + index,
          name: project.name.trim().slice(0, 50),
          description: String(project.description || "Личное рабочее пространство").slice(0, 240)
        }))
      : [];
    saveProjects();
  }

  on("#createProjectButton", "click", () => {
    const name = prompt("Название проекта");
    if (!name?.trim()) return;
    state.projects.unshift({
      id: "p" + Date.now(),
      name: name.trim().slice(0, 50),
      description: "Личное рабочее пространство"
    });
    saveProjects();
    toast("Проект создан");
  });

  renderProjects();
  return { state, renderProjects, saveProjects, setProjects };
}

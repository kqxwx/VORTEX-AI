export function createStorage(onWriteError = () => {}) {
  const read = (key, fallback) => {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  };

  const write = (key, value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      onWriteError("Не удалось сохранить данные на устройстве");
      return false;
    }
  };

  const getText = (key, fallback) => {
    try {
      return localStorage.getItem(key) || fallback;
    } catch {
      return fallback;
    }
  };

  const setText = (key, value) => {
    try {
      localStorage.setItem(key, value);
      return true;
    } catch {
      onWriteError("Не удалось сохранить данные на устройстве");
      return false;
    }
  };

  const remove = (key) => {
    try {
      localStorage.removeItem(key);
      return true;
    } catch {
      return false;
    }
  };

  return { read, write, getText, setText, remove };
}

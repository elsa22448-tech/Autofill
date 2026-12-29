(() => {
  if (window.chrome?.storage?.local) return;

  const STORAGE_KEY = "__exas_chrome_storage_local__";
  const listeners = new Set();

  function readAll() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function writeAll(next) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch (_) {}
  }

  function emit(changes) {
    if (!Object.keys(changes).length) return;
    listeners.forEach(fn => {
      try {
        fn(changes, "local");
      } catch (_) {}
    });
    // Notify sibling iframes (popup <-> simulated portal)
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: "EXAS_STORAGE_CHANGED", changes }, "*");
      }
    } catch (_) {}
  }

  window.addEventListener("message", ev => {
    if (ev.data?.type === "EXAS_STORAGE_CHANGED" && ev.data.changes) {
      listeners.forEach(fn => {
        try {
          fn(ev.data.changes, "local");
        } catch (_) {}
      });
    }
  });

  window.addEventListener("storage", ev => {
    if (ev.key !== STORAGE_KEY) return;
    let oldObj = {};
    let newObj = {};
    try { oldObj = ev.oldValue ? JSON.parse(ev.oldValue) : {}; } catch (_) {}
    try { newObj = ev.newValue ? JSON.parse(ev.newValue) : {}; } catch (_) {}
    const keys = new Set([...Object.keys(oldObj), ...Object.keys(newObj)]);
    const changes = {};
    keys.forEach(k => {
      if (JSON.stringify(oldObj[k]) !== JSON.stringify(newObj[k])) {
        changes[k] = { oldValue: oldObj[k], newValue: newObj[k] };
      }
    });
    if (Object.keys(changes).length) {
      listeners.forEach(fn => {
        try { fn(changes, "local"); } catch (_) {}
      });
    }
  });

  const local = {
    get(keys, cb) {
      const store = readAll();
      let result = {};
      if (keys == null) {
        result = { ...store };
      } else if (typeof keys === "string") {
        if (keys in store) result[keys] = store[keys];
      } else if (Array.isArray(keys)) {
        keys.forEach(k => {
          if (k in store) result[k] = store[k];
        });
      } else if (typeof keys === "object") {
        Object.keys(keys).forEach(k => {
          result[k] = k in store ? store[k] : keys[k];
        });
      }
      if (typeof cb === "function") {
        cb(result);
        return;
      }
      return Promise.resolve(result);
    },
    set(items, cb) {
      const store = readAll();
      const changes = {};
      Object.keys(items || {}).forEach(k => {
        const oldValue = store[k];
        store[k] = items[k];
        changes[k] = { oldValue, newValue: items[k] };
      });
      writeAll(store);
      emit(changes);
      if (typeof cb === "function") {
        cb();
        return;
      }
      return Promise.resolve();
    },
    remove(keys, cb) {
      const store = readAll();
      const list = Array.isArray(keys) ? keys : [keys];
      const changes = {};
      list.forEach(k => {
        if (k in store) {
          changes[k] = { oldValue: store[k], newValue: undefined };
          delete store[k];
        }
      });
      writeAll(store);
      emit(changes);
      if (typeof cb === "function") {
        cb();
        return;
      }
      return Promise.resolve();
    },
    clear(cb) {
      const store = readAll();
      const changes = {};
      Object.keys(store).forEach(k => {
        changes[k] = { oldValue: store[k], newValue: undefined };
      });
      writeAll({});
      emit(changes);
      if (typeof cb === "function") {
        cb();
        return;
      }
      return Promise.resolve();
    }
  };

  window.chrome = {
    ...(window.chrome || {}),
    storage: {
      local,
      onChanged: {
        addListener(fn) { listeners.add(fn); },
        removeListener(fn) { listeners.delete(fn); }
      }
    }
  };
})();

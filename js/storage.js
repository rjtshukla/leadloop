/*
  storage.js — SAVES AND LOADS YOUR LEADS.
  Leads are kept in the browser's built-in storage ("localStorage").
  Every other file asks THIS file to read or save leads, so if we ever
  move to an online database later, only this file needs to change.
*/

const LeadStore = (() => {
  const KEY = "leadloop.leads.v1";       // the "drawer name" our leads are saved under
  const META_KEY = "leadloop.meta.v1";   // extra info, like when we last saved

  // Check once whether this browser lets us save. (Private/incognito
  // windows or strict settings can block it.) If not, we keep leads
  // in memory only — they will vanish when the page is closed.
  let canSave = false;
  try {
    localStorage.setItem("__leadloop_test", "1");
    localStorage.removeItem("__leadloop_test");
    canSave = true;
  } catch (e) {
    canSave = false;
  }

  let memoryCopy = null; // used when saving is blocked

  // Reads the saved list. Returns null if nothing was ever saved.
  function readList() {
    if (!canSave) return memoryCopy;
    try {
      const text = localStorage.getItem(KEY);
      if (!text) return null;
      try {
        const list = JSON.parse(text);
        return Array.isArray(list) ? list : [];
      } catch (e) {
        // The saved data is damaged. Keep a copy so nothing is lost, then start empty.
        localStorage.setItem(KEY + ".damaged-" + Date.now(), text);
        localStorage.setItem(KEY, "[]");
        return [];
      }
    } catch (e) {
      return null;
    }
  }

  // Writes the whole list back to storage.
  function writeList(list) {
    memoryCopy = list;
    if (!canSave) return false;
    try {
      localStorage.setItem(KEY, JSON.stringify(list));
      localStorage.setItem(META_KEY, JSON.stringify({ lastSaved: new Date().toISOString() }));
      return true;
    } catch (e) {
      return false; // e.g. storage is full
    }
  }

  // Makes sure every lead has every field, with sensible defaults.
  // This protects the app from broken or old data (e.g. from a backup file).
  function normalize(raw) {
    const now = new Date().toISOString();
    const lead = raw || {};
    return {
      id: lead.id || Utils.newId(),
      name: String(lead.name || "").trim(),
      phone: String(lead.phone || "").replace(/\D/g, "").slice(-10),
      business: String(lead.business || "").trim(),
      source: Utils.matchSource(lead.source),
      status: STATUSES.includes(lead.status) ? lead.status : "New",
      notes: String(lead.notes || "").trim(),
      followUpDate: Utils.parseISODate(lead.followUpDate) ? String(lead.followUpDate).slice(0, 10) : "",
      createdAt: lead.createdAt || now,
      updatedAt: lead.updatedAt || lead.createdAt || now
    };
  }

  return {
    // Is real saving working in this browser?
    isAvailable() {
      return canSave;
    },

    // True the very first time the app is opened (nothing saved yet).
    isFirstRun() {
      return readList() === null;
    },

    // Returns all leads (a copy, so nobody changes them by accident).
    getAll() {
      return (readList() || []).map(normalize);
    },

    // Finds one lead by its ID.
    get(id) {
      return this.getAll().find((l) => l.id === id) || null;
    },

    // Adds a new lead and returns it.
    add(data) {
      const now = new Date().toISOString();
      const lead = normalize({ ...data, id: Utils.newId(), createdAt: now, updatedAt: now });
      const list = this.getAll();
      list.unshift(lead);
      writeList(list);
      return lead;
    },

    // Changes some fields of an existing lead.
    update(id, changes) {
      const list = this.getAll();
      const i = list.findIndex((l) => l.id === id);
      if (i === -1) return null;
      list[i] = normalize({ ...list[i], ...changes, id, updatedAt: new Date().toISOString() });
      writeList(list);
      return list[i];
    },

    // Deletes one lead.
    remove(id) {
      const list = this.getAll().filter((l) => l.id !== id);
      writeList(list);
    },

    // Replaces ALL leads at once (used for demo data and restoring backups).
    replaceAll(leads) {
      const list = (leads || []).map(normalize);
      writeList(list);
      return list;
    },

    // Deletes every lead (but remembers the app has been used).
    clear() {
      writeList([]);
    },

    // Makes a lead complete and tidy (used when restoring or importing).
    normalize,

    // When did we last save? Returns an ISO time or null.
    lastSaved() {
      try {
        const meta = JSON.parse(localStorage.getItem(META_KEY) || "null");
        return meta ? meta.lastSaved : null;
      } catch (e) {
        return null;
      }
    }
  };
})();

/*
  Settings — small preferences, saved separately from leads:
  - waMessage:  the ready-made WhatsApp message ({name} and {business} get filled in)
  - lastBackup: when you last downloaded a backup or CSV
*/
const Settings = (() => {
  const KEY = "leadloop.settings.v1";
  const DEFAULTS = {
    waMessage: "Hi {name}, following up on your enquiry. Is this a good time to talk?",
    lastBackup: null
  };
  let memory = {};

  function readAll() {
    try {
      return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || "{}"), ...memory };
    } catch (e) {
      return { ...DEFAULTS, ...memory };
    }
  }

  return {
    get(name) {
      return readAll()[name];
    },
    set(name, value) {
      const all = readAll();
      all[name] = value;
      memory[name] = value;
      try { localStorage.setItem(KEY, JSON.stringify(all)); } catch (e) { /* saving blocked: keep in memory */ }
    },
    defaults: DEFAULTS
  };
})();

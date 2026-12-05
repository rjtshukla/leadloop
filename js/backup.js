/*
  backup.js — THE "BACKUP & SETTINGS" SCREEN.
  - Export leads as a CSV file (opens in Excel / Google Sheets), or copy it
  - Download a full backup file, and restore from it
  - Import leads from a CSV file (e.g. a list you already keep in Excel)
  - Edit the ready-made WhatsApp message
  - Demo data and "delete everything"
*/

const Backup = (() => {
  // ---------- Saving a file to the device ----------
  // Inside the Claude app we must use its "downloads" feature.
  // When index.html is opened directly, a normal browser download is used.
  let claudeDownloads = null;
  try {
    if (window.claude && typeof window.claude.use === "function") {
      window.claude.use("downloads").then((d) => { claudeDownloads = d; }).catch(() => {});
    }
  } catch (e) { /* not inside Claude */ }

  async function saveFile(filename, text, mime) {
    if (claudeDownloads) {
      try {
        await claudeDownloads.save({ filename, data: text });
        return true;
      } catch (e) {
        if (e && e.code === "declined") return false;
        LeadLoop.toast("Download isn't available here. Use “Copy” instead, or open the app in a browser.", "info");
        return false;
      }
    }
    const blob = new Blob([text], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return true;
  }

  function stamp() {
    const d = new Date();
    return d.getFullYear() + "-" + Utils.pad(d.getMonth() + 1) + "-" + Utils.pad(d.getDate());
  }

  // ---------- CSV (spreadsheet) helpers ----------
  const CSV_HEADERS = ["Name", "Phone", "Business", "Source", "Status", "Next follow-up", "Notes", "Added on"];

  // Puts quotes around a value when needed, and stops spreadsheet formulas
  // (a value starting with = + - @ could run as a formula in Excel).
  function cell(v) {
    let s = String(v ?? "");
    if (/^[=+\-@]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function toCSV(leads) {
    const rows = leads.map((l) => [
      l.name,
      l.phone ? l.phone.slice(0, 5) + " " + l.phone.slice(5) : "",
      l.business, l.source, l.status,
      l.followUpDate ? Utils.formatDate(l.followUpDate) : "",
      l.notes,
      Utils.formatDate(Utils.toISODate(new Date(l.createdAt)))
    ]);
    // "﻿" at the start helps Excel show Hindi and other characters correctly
    return "﻿" + [CSV_HEADERS].concat(rows).map((r) => r.map(cell).join(",")).join("\r\n");
  }

  // Reads CSV text into rows of cells (handles quotes and commas inside quotes).
  // Works with commas, semicolons or tabs between values (some Excel versions use ;).
  // Each row remembers its line number in the file, for clear error messages.
  function parseCSV(text) {
    text = text.replace(/^﻿/, "");
    const firstLine = text.split(/\r?\n/)[0] || "";
    const count = (ch) => firstLine.split(ch).length - 1;
    const sep = [",", ";", "\t"].sort((x, y) => count(y) - count(x))[0];

    const rows = [];
    let row = [], val = "", inQuotes = false, line = 1, rowLine = 1;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (inQuotes) {
        if (c === '"' && text[i + 1] === '"') { val += '"'; i++; }
        else if (c === '"') inQuotes = false;
        else { if (c === "\n") line++; val += c; }
      } else if (c === '"') inQuotes = true;
      else if (c === sep) { row.push(val); val = ""; }
      else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(val); row.line = rowLine; rows.push(row);
        row = []; val = ""; line++; rowLine = line;
      } else val += c;
    }
    if (val !== "" || row.length) { row.push(val); row.line = rowLine; rows.push(row); }
    return rows.filter((r) => r.some((x) => x.trim() !== ""));
  }

  // "05/12/2026" or "2026-12-05" -> "2026-12-05"
  function readDate(s) {
    s = String(s || "").trim();
    let m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
    if (m) return m[3] + "-" + Utils.pad(m[2]) + "-" + Utils.pad(m[1]);
    m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m) return m[1] + "-" + Utils.pad(m[2]) + "-" + Utils.pad(m[3]);
    return "";
  }

  // Turns CSV rows into leads. Returns { leads, skipped: [reasons] }
  function leadsFromCSV(text) {
    const rows = parseCSV(text);
    if (rows.length < 2) return { leads: [], skipped: [], error: "The file has no rows of leads." };
    const head = rows[0].map((h) => h.trim().toLowerCase());
    const find = (...words) => head.findIndex((h) => words.some((w) => h.includes(w)));
    const col = {
      name: find("name", "customer"),
      phone: find("phone", "mobile", "number", "contact"),
      business: find("business", "company", "shop", "firm"),
      source: find("source"),
      status: find("status", "stage"),
      follow: find("follow"),
      notes: find("note", "remark", "comment"),
      added: find("added", "created")
    };
    if (col.name < 0 || col.phone < 0) {
      return { leads: [], skipped: [], error: "The first row must have column names, including “Name” and “Phone”." };
    }
    const used = Object.values(col);
    const ignored = rows[0].filter((h, i) => h.trim() && !used.includes(i)).map((h) => h.trim());

    const existing = new Set(LeadStore.getAll().map((l) => l.phone));
    const leads = [], skipped = [];
    const pick = (list, v, fallback) => list.find((x) => x.toLowerCase() === String(v || "").trim().toLowerCase()) || fallback;

    rows.slice(1).forEach((r) => {
      const line = r.line;
      const get = (k) => (col[k] >= 0 ? (r[col[k]] || "").trim().replace(/^'/, "") : "");
      const name = get("name");
      const phone = Utils.cleanPhone(get("phone"));
      if (!name) return skipped.push("Row " + line + ": no name");
      if (!phone) return skipped.push("Row " + line + " (" + name + "): phone number missing");
      if (phone.length !== 10 || !/^[6-9]/.test(phone)) return skipped.push("Row " + line + " (" + name + "): phone number not valid (" + get("phone") + ")");
      if (existing.has(phone)) return skipped.push("Row " + line + " (" + name + "): phone already saved");
      existing.add(phone);
      const added = readDate(get("added"));
      leads.push({
        name, phone,
        business: get("business"),
        source: Utils.matchSource(get("source")), // unknown sources like "Newspaper ad" are kept
        status: pick(STATUSES, get("status"), "New"),
        followUpDate: readDate(get("follow")),
        notes: get("notes"),
        createdAt: added ? new Date(Utils.parseISODate(added).setHours(12)).toISOString() : undefined
      });
    });
    return { leads, skipped, ignored };
  }

  // ---------- Draw the screen ----------
  function render(view) {
    const leads = LeadStore.getAll();
    const last = Settings.get("lastBackup");
    const daysSince = last ? Math.floor((Date.now() - new Date(last)) / 86400000) : null;
    const needsBackup = leads.length && (daysSince === null || daysSince >= 7);

    view.innerHTML = '<div class="stack-gap">' +
      '<section class="card backup-status' + (needsBackup ? " warn" : "") + '">' +
        '<span class="dot ' + (needsBackup ? "warn" : "ok") + '"><svg><use href="#i-' + (needsBackup ? "alert" : "check") + '"/></svg></span>' +
        "<div><h2>" + leads.length + " leads saved in this browser</h2>" +
        '<p class="card-sub">Last backup: <strong>' + (last ? Utils.formatDateTime(last) : "never") + "</strong>. " +
          (needsBackup ? "Download a backup now. If this browser's data is cleared, your leads are gone." : "Back up at least once a week.") + "</p></div>" +
      "</section>" +

      '<div class="grid grid-2">' +
        '<section class="card">' +
          "<h2>Export to spreadsheet</h2>" +
          '<p class="card-sub">A CSV file opens in Excel or Google Sheets. Good for sharing or printing.</p>' +
          '<div class="btn-row">' +
            '<button class="btn btn-primary" type="button" id="export-csv"' + (leads.length ? "" : " disabled") + '><svg><use href="#i-download"/></svg>Download CSV</button>' +
            '<button class="btn btn-ghost" type="button" id="copy-csv"' + (leads.length ? "" : " disabled") + '><svg><use href="#i-copy"/></svg>Copy</button>' +
          "</div>" +
        "</section>" +

        '<section class="card">' +
          "<h2>Full backup</h2>" +
          '<p class="card-sub">Saves everything in one file. Keep it on Google Drive or email it to yourself.</p>' +
          '<div class="btn-row">' +
            '<button class="btn btn-primary" type="button" id="backup-json"' + (leads.length ? "" : " disabled") + '><svg><use href="#i-download"/></svg>Download backup</button>' +
            '<label class="btn btn-ghost file-btn"><svg><use href="#i-upload"/></svg>Restore backup<input type="file" id="restore-file" accept=".json,application/json"></label>' +
          "</div>" +
        "</section>" +

        '<section class="card">' +
          "<h2>Import from CSV</h2>" +
          '<p class="card-sub">Bring in leads from Excel or Google Sheets (save as CSV first). The first row needs column names. <strong>Name</strong> and <strong>Phone</strong> are required. Business, Source, Status, Next follow-up, Notes and Added on are optional (dates as DD/MM/YYYY). Without “Added on”, leads count as added today. Numbers already saved are skipped, and you can undo an import.</p>' +
          '<div class="btn-row"><label class="btn btn-ghost file-btn"><svg><use href="#i-upload"/></svg>Choose CSV file<input type="file" id="import-csv" accept=".csv,text/csv"></label></div>' +
          '<div id="import-result"></div>' +
        "</section>" +

        '<section class="card">' +
          "<h2>WhatsApp message</h2>" +
          '<p class="card-sub">Used by the WhatsApp button on Follow-ups. <strong>{name}</strong> becomes the customer\'s first name, <strong>{business}</strong> their business.</p>' +
          '<textarea id="wa-message" rows="3" maxlength="500" aria-label="WhatsApp message"></textarea>' +
          '<p class="small muted wa-preview" id="wa-preview"></p>' +
          '<p class="small muted">Tip: some leads have no business name, so write the message so it still reads well without {business}.</p>' +
          '<div class="btn-row">' +
            '<button class="btn btn-primary" type="button" id="wa-save"><svg><use href="#i-check"/></svg>Save message</button>' +
            '<button class="btn btn-ghost" type="button" id="wa-reset">Use default</button>' +
          "</div>" +
        "</section>" +
      "</div>" +

      '<section class="card danger-zone">' +
        "<h2>Demo data and reset</h2>" +
        '<p class="card-sub">Demo leads are made up, for trying the app. Delete them before adding real customers.</p>' +
        '<div class="btn-row">' +
          '<button class="btn btn-ghost" type="button" id="reset-demo"><svg><use href="#i-refresh"/></svg>Load demo data</button>' +
          '<button class="btn btn-ghost" type="button" id="clear-demo"><svg><use href="#i-trash"/></svg>Delete demo leads only</button>' +
          '<button class="btn btn-danger" type="button" id="clear-all"><svg><use href="#i-trash"/></svg>Delete all leads</button>' +
        "</div>" +
      "</section>" +
    "</div>";

    // WhatsApp message box
    const wa = document.getElementById("wa-message");
    wa.value = Settings.get("waMessage");
    const preview = () => {
      const fill = (business) => wa.value.replace(/\{name\}/g, "Aarav").replace(/\{business\}/g, business)
        .replace(/ {2,}/g, " ").replace(/ ([,.!?])/g, "$1").trim();
      document.getElementById("wa-preview").textContent = "Preview: " + fill("Demo Sweets Corner") +
        (wa.value.includes("{business}") ? "\nIf a lead has no business name: " + fill("") : "");
    };
    // Saves automatically as you type, so nothing is lost if you leave the screen
    wa.addEventListener("input", () => {
      preview();
      Settings.set("waMessage", wa.value.trim() || Settings.defaults.waMessage);
    });
    preview();

    view.onclick = onClick;
    view.onchange = onChange;
  }

  // ---------- Buttons ----------
  async function onClick(e) {
    const id = (e.target.closest("button") || {}).id;
    if (!id) return;
    const leads = LeadStore.getAll();

    if (id === "export-csv") {
      if (await saveFile("LeadLoop-leads-" + stamp() + ".csv", toCSV(leads), "text/csv")) {
        Settings.set("lastBackup", new Date().toISOString());
        LeadLoop.toast(leads.length + " leads exported");
        LeadLoop.render();
      }
    }
    if (id === "copy-csv") {
      try {
        await navigator.clipboard.writeText(toCSV(leads).replace(/^﻿/, ""));
        LeadLoop.toast("Copied. Paste into Google Sheets or Excel.");
      } catch (err) {
        LeadLoop.toast("Copy was blocked by the browser.", "info");
      }
    }
    if (id === "backup-json") {
      const data = JSON.stringify({ app: "LeadLoop", version: 1, exportedAt: new Date().toISOString(), settings: { waMessage: Settings.get("waMessage") }, leads }, null, 2);
      if (await saveFile("LeadLoop-backup-" + stamp() + ".json", data, "application/json")) {
        Settings.set("lastBackup", new Date().toISOString());
        LeadLoop.toast("Backup downloaded");
        LeadLoop.render();
      }
    }
    if (id === "wa-save") {
      const v = document.getElementById("wa-message").value.trim();
      Settings.set("waMessage", v || Settings.defaults.waMessage);
      LeadLoop.toast("WhatsApp message saved");
      LeadLoop.render();
    }
    if (id === "wa-reset") {
      Settings.set("waMessage", Settings.defaults.waMessage);
      LeadLoop.render();
      LeadLoop.toast("Default message restored");
    }
    if (id === "reset-demo") {
      const yes = await LeadLoop.confirmDialog({
        title: "Load demo data?",
        message: "This replaces ALL current leads (" + leads.length + ") with 24 made-up demo leads.",
        confirmText: "Load demo data", danger: leads.some((l) => !l.id.startsWith("DEMO-"))
      });
      if (!yes) return;
      LeadStore.replaceAll(buildSampleLeads());
      LeadLoop.toast("Demo data loaded");
      LeadLoop.render();
    }
    if (id === "clear-demo") {
      const demo = leads.filter((l) => l.id.startsWith("DEMO-")).length;
      if (!demo) { LeadLoop.toast("There are no demo leads", "info"); return; }
      const yes = await LeadLoop.confirmDialog({
        title: "Delete " + demo + " demo leads?", message: "Your own leads stay.", confirmText: "Delete demo leads", danger: true
      });
      if (!yes) return;
      LeadStore.replaceAll(leads.filter((l) => !l.id.startsWith("DEMO-")));
      LeadLoop.toast("Demo leads deleted");
      LeadLoop.render();
    }
    if (id === "clear-all") {
      const yes = await LeadLoop.confirmDialog({
        title: "Delete all leads?",
        message: "All " + leads.length + " leads in this browser will be removed. This cannot be undone. Download a backup first if unsure.",
        confirmText: "Delete all", danger: true
      });
      if (!yes) return;
      LeadStore.clear();
      LeadLoop.toast("All leads deleted");
      LeadLoop.render();
    }
  }

  // ---------- Files chosen ----------
  async function onChange(e) {
    const input = e.target;
    if (input.type !== "file" || !input.files.length) return;
    const file = input.files[0];
    input.value = ""; // so the same file can be chosen again
    let text;
    try { text = await file.text(); } catch (err) { LeadLoop.toast("Could not read that file.", "info"); return; }

    if (input.id === "restore-file") restore(text, file.name);
    if (input.id === "import-csv") importCSV(text);
  }

  async function restore(text, filename) {
    let data;
    try { data = JSON.parse(text); } catch (err) {
      LeadLoop.toast("That isn't a LeadLoop backup file.", "info"); return;
    }
    const list = Array.isArray(data) ? data : data && Array.isArray(data.leads) ? data.leads : null;
    if (!list) { LeadLoop.toast("That isn't a LeadLoop backup file.", "info"); return; }
    const valid = list.filter((l) => l && l.name);
    const when = data.exportedAt ? " from " + Utils.formatDateTime(data.exportedAt) : "";
    const yes = await LeadLoop.confirmDialog({
      title: "Restore " + valid.length + " leads?",
      message: "Your current " + LeadStore.getAll().length + " leads will be replaced by the backup" + when + ".",
      confirmText: "Restore", danger: true
    });
    if (!yes) return;
    LeadStore.replaceAll(valid);
    if (data.settings && data.settings.waMessage) Settings.set("waMessage", data.settings.waMessage);
    LeadLoop.toast(valid.length + " leads restored");
    LeadLoop.render();
  }

  function importCSV(text) {
    const res = leadsFromCSV(text);
    const box = () => document.getElementById("import-result");
    if (res.error) {
      box().innerHTML = '<p class="import-msg bad"></p>';
      box().firstChild.textContent = res.error;
      return;
    }
    const ids = res.leads.map((l) => {
      const saved = LeadStore.add(l);
      if (l.createdAt) LeadStore.update(saved.id, { createdAt: l.createdAt });
      return saved.id;
    });
    LeadLoop.render();
    LeadLoop.toast(res.leads.length + " leads imported", "ok", ids.length === 0 ? null : {
      actionText: "Undo",
      onAction: () => {
        LeadStore.replaceAll(LeadStore.getAll().filter((l) => !ids.includes(l.id)));
        LeadLoop.render();
        LeadLoop.toast("Import undone");
      }
    });
    const html = '<p class="import-msg ok">Imported ' + res.leads.length + " lead" + (res.leads.length === 1 ? "" : "s") +
      (res.skipped.length ? ", skipped " + res.skipped.length + ":" : ".") + "</p>" +
      (res.skipped.length ? '<ul class="import-skips"></ul>' : "") +
      (res.ignored.length ? '<p class="small muted ignored-cols"></p>' : "");
    box().innerHTML = html;
    const ul = box().querySelector("ul");
    if (ul) {
      res.skipped.slice(0, 20).forEach((s) => { const li = document.createElement("li"); li.textContent = s; ul.appendChild(li); });
      if (res.skipped.length > 20) { const li = document.createElement("li"); li.textContent = "…and " + (res.skipped.length - 20) + " more"; ul.appendChild(li); }
    }
    const ig = box().querySelector(".ignored-cols");
    if (ig) ig.textContent = "Columns not used: " + res.ignored.join(", ") + ". Tip: put extra details in a “Notes” column.";
  }

  return { render, toCSV, parseCSV, leadsFromCSV };
})();

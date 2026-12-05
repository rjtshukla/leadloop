/*
  dashboard.js — THE DASHBOARD (home screen).
  Counts your leads and shows:
  - Today's focus: follow-ups due today and overdue
  - 7 numbers: total, new, contacted, interested, converted, lost, pending follow-ups
  - A bar showing how leads are spread across the pipeline
  - The newest leads, and the leads that need attention
  Tap any number to open the matching list.
*/

const Dashboard = (() => {
  // Leads that are finished (won or lost) don't need follow-ups.
  const isOpen = (l) => l.status !== "Converted" && l.status !== "Lost";

  // Works out all the numbers in one place.
  function getStats(leads) {
    const today = Utils.todayISO();
    const byStatus = {};
    STATUSES.forEach((s) => (byStatus[s] = leads.filter((l) => l.status === s).length));

    const withFollowUp = leads.filter((l) => isOpen(l) && l.followUpDate);
    const dueToday = withFollowUp.filter((l) => l.followUpDate === today);
    const overdue = withFollowUp.filter((l) => l.followUpDate < today);
    const upcoming = withFollowUp.filter((l) => l.followUpDate > today);

    const closed = byStatus.Converted + byStatus.Lost;
    return {
      total: leads.length,
      byStatus,
      dueToday,
      overdue,
      upcoming,
      pending: dueToday.length + overdue.length, // "pending" = due today + overdue
      // Conversion rate = converted ÷ all leads
      conversion: leads.length ? Math.round((byStatus.Converted / leads.length) * 100) : 0,
      winRate: closed ? Math.round((byStatus.Converted / closed) * 100) : 0
    };
  }

  function greeting() {
    const h = new Date().getHours();
    return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
  }

  function longDate() {
    return new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  }

  // ---------- Draw the screen ----------
  function render(view) {
    const leads = LeadStore.getAll();
    const s = getStats(leads);

    const focusText = s.pending === 0
      ? (s.total ? "You're all caught up. No follow-ups are pending." : "Add your first lead to get started.")
      : "You have " + s.pending + " follow-up" + (s.pending === 1 ? "" : "s") + " to do.";

    // Brand-new, empty app: show how to get started instead of a wall of zeros
    const startCard = s.total ? "" :
      '<section class="card start-card"><h2>Get started</h2>' +
        '<p class="card-sub">Add leads one by one, bring in a list from Excel, or try the app with made-up demo leads.</p>' +
        '<div class="btn-row">' +
          '<button class="btn btn-primary" type="button" data-action="add"><svg><use href="#i-plus"/></svg>Add a lead</button>' +
          '<a class="btn btn-ghost" href="#backup"><svg><use href="#i-upload"/></svg>Import from CSV</a>' +
          '<button class="btn btn-ghost" type="button" data-action="demo"><svg><use href="#i-refresh"/></svg>Load demo data</button>' +
        "</div></section>";

    // Empty app: only the Get started card and the data card
    if (!s.total) {
      view.innerHTML = '<div class="stack-gap">' + startCard + dataCard(leads) + "</div>";
      view.onclick = onClick;
      return;
    }

    view.innerHTML = '<div class="stack-gap">' + startCard +
      // 1. Today's focus
      '<section class="focus">' +
        '<div class="focus-text">' +
          '<p class="focus-date">' + greeting() + " · " + longDate() + "</p>" +
          "<h2>" + focusText + "</h2>" +
          '<div class="btn-row">' +
            (s.total
              ? '<a class="btn btn-light" href="#followups"><svg><use href="#i-bell"/></svg>Open follow-ups</a>'
              : '<button class="btn btn-light" type="button" data-action="add"><svg><use href="#i-plus"/></svg>Add your first lead</button>') +
          "</div>" +
        "</div>" +
        '<div class="focus-numbers">' +
          focusNum(s.dueToday.length, "Due today", "due") +
          focusNum(s.overdue.length, "Overdue", "late") +
          focusNum(s.upcoming.length, "Upcoming", "soon") +
        "</div>" +
      "</section>" +

      // 2. The 7 numbers
      '<section class="stats" aria-label="Lead summary">' +
        stat("Total leads", s.total, "All", "users", "total", s.conversion + "% converted") +
        STATUSES.map((st) => stat(st, s.byStatus[st], st, null, st.toLowerCase(), pct(s.byStatus[st], s.total))).join("") +
        stat("Pending", s.pending, "followups", "bell", "pending", "follow-ups · " + s.overdue.length + " overdue", "Pending follow-ups") +
      "</section>" +

      // 3. Pipeline bar
      '<section class="card">' +
        '<div class="card-title-row"><div><h2>Pipeline</h2><p class="card-sub">How your ' + s.total + " leads are spread across the sales stages</p></div>" +
          '<a class="link-btn" href="#pipeline">View pipeline</a></div>' +
        (s.total
          ? '<div class="pipe-bar">' + STATUSES.map((st) => s.byStatus[st]
              ? '<span class="seg seg-' + st.toLowerCase() + '" style="width:' + (s.byStatus[st] / s.total) * 100 + '%" title="' + st + ": " + s.byStatus[st] + '"></span>'
              : "").join("") + "</div>" +
            '<ul class="pipe-legend">' + STATUSES.map((st) =>
              '<li><span class="key seg-' + st.toLowerCase() + '"></span>' + st + " <strong>" + s.byStatus[st] + "</strong></li>").join("") + "</ul>"
          : '<p class="muted">No leads yet.</p>') +
      "</section>" +

      // 4. Two lists side by side
      '<div class="grid grid-2">' +
        '<section class="card">' +
          '<div class="card-title-row"><div><h2>Needs attention</h2><p class="card-sub">Overdue and due today</p></div>' +
            '<a class="link-btn" href="#followups">See all</a></div>' +
          miniList(s.overdue.slice().sort((a, b) => a.followUpDate.localeCompare(b.followUpDate)).concat(s.dueToday).slice(0, 5), true, s.total ? "Nothing pending. Nice work!" : "No leads yet.") +
        "</section>" +
        '<section class="card">' +
          '<div class="card-title-row"><div><h2>Newest leads</h2><p class="card-sub">The latest people to show interest</p></div>' +
            '<a class="link-btn" href="#leads" data-action="all-leads">See all</a></div>' +
          miniList(leads.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5), false, "No leads yet.") +
        "</section>" +
      "</div>" +

      // 5. Saving and backup reminder
      dataCard(leads) +
    "</div>";

    view.onclick = onClick;
  }

  function focusNum(n, label, tone) {
    return '<div class="fnum fnum-' + tone + '"><strong>' + n + "</strong><span>" + label + "</span></div>";
  }

  function pct(n, total) {
    return total ? Math.round((n / total) * 100) + "% of leads" : "0% of leads";
  }

  function stat(label, value, target, icon, key, foot, fullName) {
    return '<button type="button" class="stat stat-' + key + '" data-target="' + target + '" aria-label="' + (fullName || label) + ": " + value + '">' +
      '<span class="stat-label">' + (icon ? '<svg><use href="#i-' + icon + '"/></svg>' : '<i class="stat-dot"></i>') + label + "</span>" +
      '<strong class="stat-value">' + value + "</strong>" +
      '<span class="stat-foot">' + foot + "</span>" +
    "</button>";
  }

  function miniList(list, showFollowUp, emptyText) {
    if (!list.length) return '<p class="mini-empty">' + emptyText + "</p>";
    return '<ul class="mini-list">' + list.map((l) => {
      const f = Utils.followUpLabel(l.followUpDate);
      const right = showFollowUp
        ? '<span class="fu fu-' + f.tone + '"><small>' + f.text + "</small></span>"
        : '<span class="pill ' + Utils.statusClass(l.status) + '">' + Utils.escape(l.status) + "</span>";
      return '<li><button type="button" class="mini-item" data-edit="' + Utils.escape(l.id) + '">' +
        '<span class="avatar sm">' + Utils.escape(Utils.initials(l.name)) + "</span>" +
        '<span class="lead-name"><strong>' + Utils.escape(l.name) + "</strong><small>" + Utils.escape(l.business || Utils.formatPhone(l.phone)) + "</small></span>" +
        right + "</button></li>";
    }).join("") + "</ul>";
  }

  // Small card about saving and backups
  function dataCard(leads) {
    const demo = leads.filter((l) => l.id.startsWith("DEMO-")).length;
    const last = Settings.get("lastBackup");
    const days = last ? Math.floor((Date.now() - new Date(last)) / 86400000) : null;
    const warn = leads.length && (days === null || days >= 7);
    return '<section class="card demo-card' + (warn ? " warn" : "") + '">' +
      '<div><h2>Your data</h2><p class="card-sub">' +
        '<span id="lead-count">' + leads.length + "</span> leads saved in this browser" +
        (demo ? " (" + demo + " are made-up demo leads)" : "") + ". " +
        "Last backup: <strong>" + (last ? Utils.formatDate(Utils.toISODate(new Date(last))) : "never") + "</strong>." +
        (LeadStore.isAvailable() ? "" : " <strong>Saving is blocked in this browser, so leads vanish when you close it.</strong>") +
      "</p></div>" +
      '<a class="btn ' + (warn ? "btn-primary" : "btn-ghost") + '" href="#backup"><svg><use href="#i-backup"/></svg>' + (warn ? "Back up now" : "Backup & settings") + "</a>" +
    "</section>";
  }

  // ---------- Taps ----------
  function onClick(e) {
    const statBtn = e.target.closest("[data-target]");
    if (statBtn) {
      const t = statBtn.dataset.target;
      if (t === "followups") location.hash = "#followups";
      else Leads.showFiltered(t);
      return;
    }
    const edit = e.target.closest("[data-edit]");
    if (edit) { Leads.openForm(edit.dataset.edit); return; }

    if (e.target.closest('[data-action="add"]')) { Leads.openForm(); return; }
    if (e.target.closest('[data-action="demo"]')) { LeadStore.replaceAll(buildSampleLeads()); LeadLoop.toast("Demo data loaded"); LeadLoop.render(); return; }
    if (e.target.closest('[data-action="all-leads"]')) { e.preventDefault(); Leads.showFiltered("All"); return; }

  }

  return { render, getStats };
})();

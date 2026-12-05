/*
  followups.js — THE FOLLOW-UPS SCREEN.
  Sorts open leads (not Converted / Lost) into four tabs:
    Overdue · Today · Upcoming · No date
  Each lead has one-tap Call and WhatsApp buttons, plus:
    "Done"     -> record what happened and pick the next follow-up date
    "+1 day"   -> push the follow-up to tomorrow
*/

const Followups = (() => {
  let tab = null; // which tab is open; null = choose automatically

  const isOpen = (l) => l.status !== "Converted" && l.status !== "Lost";

  // Splits open leads into the four groups.
  function groups() {
    const today = Utils.todayISO();
    const open = LeadStore.getAll().filter(isOpen);
    const byDate = (a, b) => a.followUpDate.localeCompare(b.followUpDate) || a.name.localeCompare(b.name);
    return {
      overdue: open.filter((l) => l.followUpDate && l.followUpDate < today).sort(byDate),
      today: open.filter((l) => l.followUpDate === today).sort(byDate),
      upcoming: open.filter((l) => l.followUpDate && l.followUpDate > today).sort(byDate),
      nodate: open.filter((l) => !l.followUpDate).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    };
  }

  const TABS = [
    ["overdue", "Overdue"],
    ["today", "Today"],
    ["upcoming", "Upcoming"],
    ["nodate", "No date"]
  ];

  // ---------- Draw the screen ----------
  function render(view) {
    const g = groups();
    // First visit: open "Overdue" if anything is late, else "Today", else "Upcoming"
    if (!tab) tab = g.overdue.length ? "overdue" : g.today.length ? "today" : "upcoming";

    const list = g[tab];
    view.innerHTML =
      '<div class="fu-tabs" role="tablist" aria-label="Follow-up groups">' +
        TABS.map(([key, label]) =>
          '<button type="button" role="tab" class="fu-tab fu-tab-' + key + (tab === key ? " active" : "") + '" data-tab="' + key + '" aria-selected="' + (tab === key) + '">' +
            '<strong>' + g[key].length + "</strong><span>" + label + "</span></button>").join("") +
      "</div>" +
      '<p class="result-count">' + tabHint(tab, list.length) + "</p>" +
      (list.length ? '<div class="fu-list">' + listHtml(list) + "</div>" : empty(tab));

    view.onclick = onClick;
  }

  function tabHint(t, n) {
    if (!n) return "";
    return {
      overdue: "These follow-up dates have passed. Call them first.",
      today: "Call or message these leads today.",
      upcoming: "Planned for the coming days.",
      nodate: "Open leads with no follow-up date. Give each one a date so nobody is forgotten."
    }[t];
  }

  function empty(t) {
    const text = {
      overdue: ["Nothing overdue", "Great, you're on top of every follow-up."],
      today: ["No follow-ups today", "Check Overdue or Upcoming, or add a new lead."],
      upcoming: ["Nothing planned yet", "Set a next follow-up date when you edit a lead."],
      nodate: ["Every open lead has a date", "Nobody will be forgotten."]
    }[t];
    return '<section class="card soon"><div class="soon-icon"><svg><use href="#i-check"/></svg></div><h2>' + text[0] + '</h2><p class="muted">' + text[1] + "</p></section>";
  }

  // In Upcoming, show a small date heading whenever the date changes.
  function listHtml(list) {
    let lastDate = null;
    return list.map((l) => {
      let head = "";
      if (tab === "upcoming" && l.followUpDate !== lastDate) {
        lastDate = l.followUpDate;
        const d = Utils.parseISODate(l.followUpDate);
        head = '<h3 class="fu-date-head">' + d.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short" }) +
          " <span>" + Utils.followUpLabel(l.followUpDate).text + "</span></h3>";
      }
      return head + card(l);
    }).join("");
  }

  function card(l) {
    const f = Utils.followUpLabel(l.followUpDate);
    const phone = Utils.formatPhone(l.phone);
    return (
      '<article class="fu-card card fu-card-' + f.tone + '" data-id="' + Utils.escape(l.id) + '">' +
        '<div class="fu-top">' +
          '<button type="button" class="lead-main" data-action="edit" aria-label="Edit ' + Utils.escape(l.name) + '">' +
            '<span class="avatar">' + Utils.escape(Utils.initials(l.name)) + "</span>" +
            '<span class="lead-name"><strong>' + Utils.escape(l.name) + "</strong><small>" + Utils.escape(l.business || "No business name") + "</small></span>" +
          "</button>" +
          '<span class="pill ' + Utils.statusClass(l.status) + '">' + Utils.escape(l.status) + "</span>" +
        "</div>" +
        '<div class="fu-meta">' +
          '<span class="fu fu-' + f.tone + '">' + (l.followUpDate ? Utils.formatDate(l.followUpDate) + " · " : "") + "<small>" + f.text + "</small></span>" +
          '<span class="fu-phone">' + Utils.escape(phone) + "</span>" +
        "</div>" +
        (l.notes ? '<p class="fu-notes">' + Utils.escape(l.notes) + "</p>" : "") +
        '<div class="fu-actions">' +
          '<a class="btn btn-ghost btn-call" href="tel:+91' + Utils.escape(l.phone) + '"><svg><use href="#i-phone"/></svg>Call</a>' +
          '<a class="btn btn-ghost btn-wa" href="' + Utils.escape(whatsappLink(l)) + '" target="_blank" rel="noopener"><svg><use href="#i-wa"/></svg>WhatsApp</a>' +
          '<button type="button" class="btn btn-ghost" data-action="snooze" title="Move the follow-up to tomorrow"><svg><use href="#i-clock"/></svg>Tomorrow</button>' +
          '<button type="button" class="btn btn-primary" data-action="done"><svg><use href="#i-check"/></svg>Done</button>' +
        "</div>" +
      "</article>"
    );
  }

  // Builds a WhatsApp link with a ready-made message.
  // The message can be changed on the Backup & settings screen.
  function whatsappLink(l) {
    const first = (l.name || "").split(" ")[0];
    const text = Settings.get("waMessage").replace(/\{name\}/g, first).replace(/\{business\}/g, l.business || "")
      .replace(/ {2,}/g, " ").replace(/ ([,.!?])/g, "$1").trim();
    return "https://wa.me/91" + l.phone + "?text=" + encodeURIComponent(text);
  }

  // ---------- Taps ----------
  function onClick(e) {
    const t = e.target.closest("[data-tab]");
    if (t) { tab = t.dataset.tab; LeadLoop.render(); return; }

    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const id = btn.closest("[data-id]").dataset.id;
    const action = btn.dataset.action;
    if (action === "edit") Leads.openForm(id);
    if (action === "done") openDone(id);
    if (action === "snooze") {
      const lead = LeadStore.get(id);
      const before = lead.followUpDate;
      const tomorrow = Utils.addDays(Utils.todayISO(), 1);
      LeadStore.update(id, { followUpDate: tomorrow });
      LeadLoop.toast(lead.name + " moved to tomorrow", "ok", {
        actionText: "Undo",
        onAction: () => { LeadStore.update(id, { followUpDate: before }); LeadLoop.render(); }
      });
      LeadLoop.render();
    }
  }

  // ---------- "Done" box: what happened + next date ----------
  function openDone(id) {
    const l = LeadStore.get(id);
    if (!l) return;
    // You just followed up, so a "New" lead is now at least "Contacted"
    const current = l.status === "New" ? "Contacted" : l.status;
    const opts = STATUSES.map((s) => '<option value="' + s + '"' + (s === current ? " selected" : "") + ">" + s + "</option>").join("");
    const modal = LeadLoop.openModal(
      '<form class="lead-form done-form" novalidate>' +
        '<div class="form-head"><h3 id="modal-title"></h3>' +
          '<button type="button" class="icon-btn sm" data-cancel aria-label="Close"><svg><use href="#i-x"/></svg></button></div>' +
        '<div class="form-grid">' +
          '<div class="field wide"><label for="d-note">What happened? <span class="opt">(optional)</span></label>' +
            '<textarea id="d-note" rows="2" maxlength="500" placeholder="e.g. Spoke to him, wants a quote by Friday"></textarea></div>' +
          '<div class="field"><label for="d-status">Status now</label><select id="d-status">' + opts + "</select></div>" +
          '<div class="field" data-field="next"><label for="d-next">Next follow-up</label><input id="d-next" type="date">' +
            '<div class="quick-dates"></div></div>' +
        "</div>" +
        '<p class="small muted" id="d-closed" hidden>Converted and Lost leads don\'t need a next follow-up.</p>' +
        '<div class="btn-row form-actions">' +
          '<button type="button" class="btn btn-ghost" data-cancel>Cancel</button>' +
          '<button type="submit" class="btn btn-primary"><svg><use href="#i-check"/></svg>Save</button>' +
        "</div>" +
      "</form>",
      "modal-form"
    );
    modal.querySelector("h3").textContent = "Follow-up done: " + l.name;
    const next = modal.querySelector("#d-next");
    const status = modal.querySelector("#d-status");
    next.value = Utils.addDays(Utils.todayISO(), 3); // sensible default
    Leads.dateHint(next);

    const quick = modal.querySelector(".quick-dates");
    [["Tomorrow", 1], ["In 3 days", 3], ["Next week", 7], ["In 2 weeks", 14], ["No date", null]].forEach(([label, days]) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "mini-chip"; b.textContent = label;
      b.addEventListener("click", () => { next.value = days === null ? "" : Utils.addDays(Utils.todayISO(), days); });
      quick.appendChild(b);
    });

    // Closed leads: hide the next date
    function syncClosed() {
      const closed = status.value === "Converted" || status.value === "Lost";
      modal.querySelector('[data-field="next"]').hidden = closed;
      modal.querySelector("#d-closed").hidden = !closed;
    }
    status.addEventListener("change", syncClosed);
    syncClosed();
    if (innerWidth > 900) modal.querySelector("#d-note").focus(); // phones: don't pop up the keyboard straight away

    modal.querySelector("form").addEventListener("submit", (e) => {
      e.preventDefault();
      const note = modal.querySelector("#d-note").value.trim();
      const closed = status.value === "Converted" || status.value === "Lost";
      // New notes are added on top with today's date, old notes are kept
      const notes = note ? Utils.formatDate(Utils.todayISO()) + ": " + note + (l.notes ? "\n" + l.notes : "") : l.notes;
      const before = { status: l.status, followUpDate: l.followUpDate, notes: l.notes };
      LeadStore.update(id, {
        status: status.value,
        followUpDate: closed ? "" : next.value,
        notes
      });
      LeadLoop.closeModal();
      LeadLoop.toast("Saved. " + (closed ? l.name + " marked " + status.value : next.value ? "Next follow-up " + Utils.formatDate(next.value) : "No next date set"), "ok", {
        actionText: "Undo",
        onAction: () => { LeadStore.update(id, before); LeadLoop.render(); }
      });
      LeadLoop.render();
    });
  }

  // Called when you open the Follow-ups screen: start again on the most urgent tab
  function resetTab() { tab = null; }

  return { render, groups, whatsappLink, resetTab };
})();

/*
  leads.js — THE LEADS SCREEN.
  - Shows the list of leads, with search, filters and sorting.
  - Opens the form to add a new lead or edit an existing one.
  - Checks the form (e.g. phone must be 10 digits) before saving.
  - Deletes a lead after asking "Are you sure?".
*/

const Leads = (() => {
  // What the person has typed or chosen in the filters.
  // Kept here so it is remembered when you switch screens and come back.
  const filters = { search: "", status: "All", source: "All", sort: "newest" };

  let viewEl = null;

  // ---------- Draw the whole Leads screen ----------
  function render(view) {
    viewEl = view;
    view.innerHTML =
      '<section class="card toolbar">' +
        '<div class="search-box">' +
          '<svg><use href="#i-search"/></svg>' +
          '<input id="lead-search" type="search" placeholder="Search name, phone, business or notes" autocomplete="off" aria-label="Search leads">' +
        "</div>" +
        '<div class="toolbar-row">' +
          '<label class="select-wrap"><span>Source</span>' +
            '<select id="filter-source">' +
              '<option value="All">All sources</option>' +
              Utils.allSources(LeadStore.getAll()).map((s) => '<option value="' + Utils.escape(s) + '">' + Utils.escape(s) + "</option>").join("") +
            "</select></label>" +
          '<label class="select-wrap"><span>Sort</span>' +
            '<select id="sort-by">' +
              '<option value="newest">Newest first</option>' +
              '<option value="oldest">Oldest first</option>' +
              '<option value="name">Name A–Z</option>' +
              '<option value="followup">Follow-up date</option>' +
            "</select></label>" +
        "</div>" +
        '<div class="chips" id="status-chips" role="tablist" aria-label="Filter by status"></div>' +
      "</section>" +
      '<p class="result-count" id="result-count"></p>' +
      '<div id="lead-list"></div>';

    // Put back what was typed/selected before
    const search = document.getElementById("lead-search");
    search.value = filters.search;
    document.getElementById("filter-source").value = filters.source;
    document.getElementById("sort-by").value = filters.sort;

    // React to changes
    search.addEventListener("input", () => { filters.search = search.value; drawList(); });
    document.getElementById("filter-source").addEventListener("change", (e) => { filters.source = e.target.value; drawList(); });
    document.getElementById("sort-by").addEventListener("change", (e) => { filters.sort = e.target.value; drawList(); });

    // One click handler for the whole list (edit / delete / chips)
    // (we use "onclick =" so it is replaced, not added again, each time the screen is drawn)
    view.onclick = onClick;
    drawList();
  }

  // ---------- Work out which leads to show ----------
  function filteredLeads() {
    const all = LeadStore.getAll();
    const q = filters.search.trim().toLowerCase();
    // Phone search: "+91 98765", "098765" and "98765" all work
    let qDigits = q.replace(/\D/g, "");
    if (/^\s*\+\s*91/.test(q)) qDigits = qDigits.slice(2);
    else if (qDigits.length > 3 && qDigits.startsWith("0")) qDigits = qDigits.slice(1);
    else if (qDigits.length === 12 && qDigits.startsWith("91")) qDigits = qDigits.slice(2);

    let list = all.filter((l) => {
      if (filters.status !== "All" && l.status !== filters.status) return false;
      if (filters.source !== "All" && l.source !== filters.source) return false;
      if (!q) return true;
      const text = (l.name + " " + l.business + " " + l.notes).toLowerCase();
      return text.includes(q) || (qDigits.length >= 3 && l.phone.includes(qDigits));
    });

    const sorters = {
      newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
      oldest: (a, b) => a.createdAt.localeCompare(b.createdAt),
      name: (a, b) => a.name.localeCompare(b.name),
      // leads without a follow-up date go to the bottom
      followup: (a, b) => (a.followUpDate || "9999").localeCompare(b.followUpDate || "9999")
    };
    list.sort(sorters[filters.sort]);
    return { all, list };
  }

  // ---------- Draw the status chips and the list ----------
  function drawList() {
    const { all, list } = filteredLeads();

    // Status chips with counts
    const chips = ["All"].concat(STATUSES).map((s) => {
      const count = s === "All" ? all.length : all.filter((l) => l.status === s).length;
      const on = filters.status === s;
      return '<button type="button" role="tab" class="chip' + (on ? " active" : "") + '" data-status="' + s + '" aria-selected="' + on + '">' +
        s + ' <span class="chip-count">' + count + "</span></button>";
    }).join("");
    document.getElementById("status-chips").innerHTML = chips;

    const filtering = filters.search || filters.status !== "All" || filters.source !== "All";
    document.getElementById("result-count").textContent =
      all.length === 0 ? "" : "Showing " + list.length + " of " + all.length + " leads";

    const box = document.getElementById("lead-list");

    // Empty states
    if (all.length === 0) {
      box.innerHTML = emptyState("users", "No leads yet", "Add your first lead to start tracking it.",
        '<button type="button" class="btn btn-primary" data-action="add"><svg><use href="#i-plus"/></svg>Add your first lead</button>');
      return;
    }
    if (list.length === 0) {
      box.innerHTML = emptyState("search", "No leads match", "Try a different word, or clear the filters.",
        filtering ? '<button type="button" class="btn btn-ghost" data-action="clear-filters">Clear filters</button>' : "");
      return;
    }

    // The list (a table on big screens, cards on phones — same HTML, CSS changes the look)
    box.innerHTML =
      '<div class="lead-table card">' +
        '<div class="lead-head" aria-hidden="true"><span>Lead</span><span>Phone</span><span>Source</span><span>Status</span><span>Next follow-up</span><span></span></div>' +
        list.map(row).join("") +
      "</div>";
  }

  function row(l) {
    const f = Utils.followUpLabel(l.followUpDate);
    const fu = l.followUpDate
      ? '<span class="fu fu-' + f.tone + '">' + Utils.formatDate(l.followUpDate) + "<small>" + f.text + "</small></span>"
      : '<span class="fu fu-none">—</span>';
    return (
      '<article class="lead-row" data-id="' + Utils.escape(l.id) + '">' +
        '<button type="button" class="lead-main" data-action="edit" aria-label="Edit ' + Utils.escape(l.name) + '">' +
          '<span class="avatar">' + Utils.escape(Utils.initials(l.name)) + "</span>" +
          '<span class="lead-name"><strong>' + Utils.escape(l.name) + "</strong>" +
            "<small>" + Utils.escape(l.business || "No business name") + "</small></span>" +
        "</button>" +
        '<span class="cell cell-phone" data-l="Phone">' + Utils.escape(Utils.formatPhone(l.phone)) + "</span>" +
        '<span class="cell cell-source" data-l="Source">' + Utils.escape(l.source) + "</span>" +
        '<span class="cell cell-status" data-l="Status"><span class="pill ' + Utils.statusClass(l.status) + '">' + Utils.escape(l.status) + "</span></span>" +
        '<span class="cell cell-fu" data-l="Follow-up">' + fu + "</span>" +
        '<span class="row-actions">' +
          '<button type="button" class="icon-btn sm" data-action="edit" aria-label="Edit"><svg><use href="#i-edit"/></svg></button>' +
          '<button type="button" class="icon-btn sm danger" data-action="delete" aria-label="Delete"><svg><use href="#i-trash"/></svg></button>' +
        "</span>" +
        (l.notes ? '<p class="lead-notes">' + Utils.escape(l.notes) + "</p>" : "") +
      "</article>"
    );
  }

  function emptyState(icon, title, text, button) {
    return '<section class="card soon"><div class="soon-icon"><svg><use href="#i-' + icon + '"/></svg></div>' +
      "<h2>" + title + '</h2><p class="muted">' + text + "</p>" +
      (button ? '<div class="btn-row" style="justify-content:center">' + button + "</div>" : "") + "</section>";
  }

  // ---------- Clicks on buttons inside the screen ----------
  function onClick(e) {
    const chip = e.target.closest("[data-status]");
    if (chip) { filters.status = chip.dataset.status; drawList(); return; }

    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const action = btn.dataset.action;
    const rowEl = btn.closest(".lead-row");
    const id = rowEl ? rowEl.dataset.id : null;

    if (action === "add") openForm();
    if (action === "edit") openForm(id);
    if (action === "delete") deleteLead(id);
    if (action === "clear-filters") {
      Object.assign(filters, { search: "", status: "All", source: "All" });
      render(viewEl);
    }
  }

  // ---------- Delete ----------
  async function deleteLead(id) {
    const lead = LeadStore.get(id);
    if (!lead) return;
    const yes = await LeadLoop.confirmDialog({
      title: "Delete " + lead.name + "?",
      message: "This lead and its notes will be removed. This cannot be undone.",
      confirmText: "Delete",
      danger: true
    });
    if (!yes) return;
    LeadStore.remove(id);
    LeadLoop.toast(lead.name + " deleted");
    LeadLoop.render();
  }

  // ---------- The Add / Edit form ----------
  function openForm(id) {
    const editing = id ? LeadStore.get(id) : null;
    const l = editing || { name: "", phone: "", business: "", source: "WhatsApp", status: "New", followUpDate: "", notes: "" };

    const options = (list, selected) =>
      list.map((v) => '<option value="' + Utils.escape(v) + '"' + (v === selected ? " selected" : "") + ">" + Utils.escape(v) + "</option>").join("");

    const html =
      '<form class="lead-form" novalidate>' +
        '<div class="form-head"><h3 id="modal-title">' + (editing ? "Edit lead" : "Add a new lead") + "</h3>" +
          '<button type="button" class="icon-btn sm" data-cancel aria-label="Close"><svg><use href="#i-x"/></svg></button></div>' +
        '<div class="form-grid">' +
          field("name", "Customer name", '<input id="f-name" name="name" type="text" maxlength="80" autocomplete="off" placeholder="e.g. Aarav Demo">', true) +
          field("phone", "Phone number", '<div class="phone-input"><span>+91</span><input id="f-phone" name="phone" type="tel" inputmode="tel" maxlength="17" autocomplete="off" placeholder="98765 00001"></div>', true) +
          field("business", "Business", '<input id="f-business" name="business" type="text" maxlength="80" autocomplete="off" placeholder="e.g. Demo Sweets Corner">') +
          field("source", "Lead source", '<select id="f-source" name="source">' + options(Utils.allSources(LeadStore.getAll()), l.source) + "</select>", null) +
          field("status", "Status", '<select id="f-status" name="status">' + options(STATUSES, l.status) + "</select>", null) +
          field("followUpDate", "Next follow-up date", '<input id="f-followUpDate" name="followUpDate" type="date">') +
          field("notes", "Notes", '<textarea id="f-notes" name="notes" rows="3" maxlength="1000" placeholder="What did they ask for? When to call?"></textarea>', false, true) +
        "</div>" +
        '<div class="btn-row form-actions">' +
          '<button type="button" class="btn btn-ghost" data-cancel>Cancel</button>' +
          '<button type="submit" class="btn btn-primary"><svg><use href="#i-check"/></svg>' + (editing ? "Save changes" : "Add lead") + "</button>" +
        "</div>" +
      "</form>";

    const modal = LeadLoop.openModal(html, "modal-form");
    const form = modal.querySelector("form");

    // Fill in the values safely (never as HTML)
    form.name.value = l.name;
    form.phone.value = l.phone ? Utils.formatPhone(l.phone).replace("+91 ", "") : "";
    form.business.value = l.business;
    form.followUpDate.value = l.followUpDate || "";
    form.notes.value = l.notes;

    // Quick buttons for common follow-up dates
    const fuWrap = form.querySelector('[data-field="followUpDate"]');
    const quick = document.createElement("div");
    quick.className = "quick-dates";
    [["Today", 0], ["Tomorrow", 1], ["In 3 days", 3], ["Next week", 7], ["Clear", null]].forEach(([label, days]) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "mini-chip"; b.textContent = label;
      b.addEventListener("click", () => {
        form.followUpDate.value = days === null ? "" : Utils.addDays(Utils.todayISO(), days);
      });
      quick.appendChild(b);
    });
    fuWrap.appendChild(quick);

    if (!editing) form.name.focus(); // new lead: start typing the name. Editing: don't pop up the keyboard.
    dateHint(form.followUpDate);

    // Remove the red error as soon as the person starts fixing it
    form.addEventListener("input", (e) => {
      const wrap = e.target.closest(".field");
      if (wrap) setError(wrap.dataset.field, "");
    });

    form.addEventListener("submit", (e) => {
      e.preventDefault(); // stop the browser from reloading the page
      const data = {
        name: form.name.value.trim(),
        phone: form.phone.value.replace(/\D/g, ""),
        business: form.business.value.trim(),
        source: form.source.value,
        status: form.status.value,
        followUpDate: form.followUpDate.value,
        notes: form.notes.value.trim()
      };

      const errors = validate(data, editing ? editing.id : null);
      Object.keys(errors).forEach((k) => setError(k, errors[k]));
      if (Object.keys(errors).length) {
        const first = form.querySelector(".field.has-error input, .field.has-error select");
        if (first) first.focus();
        return;
      }

      if (data.phone.length === 12 && data.phone.startsWith("91")) data.phone = data.phone.slice(2);

      if (editing) {
        LeadStore.update(editing.id, data);
        LeadLoop.toast("Changes saved");
      } else {
        LeadStore.add(data);
        LeadLoop.toast(data.name + " added");
      }
      LeadLoop.closeModal();
      LeadLoop.render();
    });

    function setError(name, message) {
      const wrap = form.querySelector('[data-field="' + name + '"]');
      if (!wrap) return;
      wrap.classList.toggle("has-error", !!message);
      wrap.querySelector(".error").textContent = message || "";
    }
  }

  // required: true = red star, false = "(optional)", null = no label hint
  function field(name, label, control, required = false, wide = false) {
    return '<div class="field' + (wide ? " wide" : "") + '" data-field="' + name + '">' +
      '<label for="f-' + name + '">' + label + (required === true ? ' <span class="req">*</span>' : required === false ? ' <span class="opt">(optional)</span>' : "") + "</label>" +
      control + '<p class="error" role="alert"></p></div>';
  }

  // Shows the chosen date in words under a date box ("Sat, 12 Dec 2026"),
  // because some phones show date boxes in month/day order.
  function dateHint(input) {
    const p = document.createElement("p");
    p.className = "date-hint";
    input.insertAdjacentElement("afterend", p);
    const update = () => {
      const d = Utils.parseISODate(input.value);
      p.textContent = d ? "Chosen: " + d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" }) : "";
    };
    input.addEventListener("input", update);
    input.addEventListener("change", update);
    input.closest("form").addEventListener("click", (e) => { if (e.target.classList.contains("mini-chip")) update(); });
    update();
  }

  // ---------- Form checks ----------
  // Returns an object like { phone: "Enter a 10-digit mobile number" }
  function validate(data, currentId) {
    const errors = {};
    if (!data.name) errors.name = "Please enter the customer's name.";
    else if (data.name.length < 2) errors.name = "Name looks too short.";

    let phone = data.phone;
    if (phone.length === 12 && phone.startsWith("91")) phone = phone.slice(2); // allow +91 typed in
    if (phone.length === 11 && phone.startsWith("0")) phone = phone.slice(1);  // allow 0 in front
    data.phone = phone;

    if (!phone) errors.phone = "Please enter a phone number.";
    else if (phone.length !== 10) errors.phone = "Enter a 10-digit mobile number (you typed " + phone.length + " digits).";
    else if (!/^[6-9]/.test(phone)) errors.phone = "Indian mobile numbers start with 6, 7, 8 or 9.";
    else {
      const twin = LeadStore.getAll().find((l) => l.phone === phone && l.id !== currentId);
      if (twin) errors.phone = "This number is already saved for " + twin.name + ".";
    }

    if (data.followUpDate && !Utils.parseISODate(data.followUpDate)) errors.followUpDate = "Please pick a valid date.";
    return errors;
  }

  // Lets other screens open the Leads list already filtered,
  // e.g. tapping "Converted" on the Dashboard.
  function showFiltered(status) {
    Object.assign(filters, { search: "", status: status || "All", source: "All" });
    if (location.hash === "#leads") LeadLoop.render();
    else location.hash = "#leads";
  }

  return { render, openForm, validate, showFiltered, dateHint };
})();

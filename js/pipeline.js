/*
  pipeline.js — THE SALES PIPELINE BOARD.
  Five columns: New → Contacted → Interested → Converted / Lost.
  - Computer: drag a card into another column.
  - Phone (or keyboard): use the "Move to" menu on each card.
  Every move can be undone from the message that pops up.
*/

const Pipeline = (() => {
  let search = "";

  function render(view) {
    const all = LeadStore.getAll();
    const q = search.trim().toLowerCase();
    const leads = q ? all.filter((l) => (l.name + " " + l.business).toLowerCase().includes(q)) : all;

    view.innerHTML =
      '<div class="pipe-tools">' +
        '<div class="search-box"><svg><use href="#i-search"/></svg>' +
          '<input id="pipe-search" type="search" placeholder="Find a lead on the board" autocomplete="off" aria-label="Find a lead"></div>' +
        '<p class="small muted pipe-tip"><span class="desk">Drag cards between columns, or use </span><span class="mob">Use </span>the stage menu on a card to move it.<span class="mob"> Swipe sideways to see all five stages.</span></p>' +
      "</div>" +
      '<div class="board" id="board">' + STATUSES.map((s) => column(s, leads.filter((l) => l.status === s), all.length)).join("") + "</div>";

    const input = document.getElementById("pipe-search");
    input.value = search;
    input.addEventListener("input", () => {
      search = input.value;
      const pos = input.selectionStart;
      render(view);
      const again = document.getElementById("pipe-search");
      again.focus(); again.setSelectionRange(pos, pos);
    });

    view.onclick = onClick;
    view.onchange = onChange;
    setupDrag(view);
  }

  function column(status, list, total) {
    const key = status.toLowerCase();
    list.sort((a, b) => (a.followUpDate || "9999").localeCompare(b.followUpDate || "9999") || b.createdAt.localeCompare(a.createdAt));
    return (
      '<section class="col col-' + key + '" data-status="' + status + '" aria-label="' + status + '">' +
        '<header class="col-head"><span class="col-name"><i class="key seg-' + key + '"></i>' + status + "</span>" +
          '<span class="col-count">' + list.length + "</span></header>" +
        '<div class="col-body">' +
          (list.length ? list.map(card).join("") : '<p class="col-empty">Drop leads here</p>') +
        "</div>" +
      "</section>"
    );
  }

  function card(l) {
    const f = Utils.followUpLabel(l.followUpDate);
    const closed = l.status === "Converted" || l.status === "Lost";
    const moveOpts = STATUSES.map((s) => '<option value="' + s + '"' + (s === l.status ? " selected" : "") + ">" + s + "</option>").join("");
    return (
      '<article class="pcard" draggable="true" data-id="' + Utils.escape(l.id) + '">' +
        '<button type="button" class="pcard-name" data-action="edit">' +
          "<strong>" + Utils.escape(l.name) + "</strong><small>" + Utils.escape(l.business || Utils.formatPhone(l.phone)) + "</small></button>" +
        '<div class="pcard-meta">' +
          '<span class="src">' + Utils.escape(l.source) + "</span>" +
          (!closed && l.followUpDate ? '<span class="fu fu-' + f.tone + '"><small>' + f.text + "</small></span>" : "") +
        "</div>" +
        '<label class="move"><span class="sr-only">Move to stage</span><select data-move aria-label="Move ' + Utils.escape(l.name) + ' to">' + moveOpts + "</select></label>" +
      "</article>"
    );
  }

  // Changes the stage and offers Undo.
  function move(id, status) {
    const lead = LeadStore.get(id);
    if (!lead || lead.status === status) return;
    const before = lead.status;
    LeadStore.update(id, { status });
    LeadLoop.render();
    LeadLoop.toast(lead.name + " moved to " + status, "ok", {
      actionText: "Undo",
      onAction: () => { LeadStore.update(id, { status: before }); LeadLoop.render(); }
    });
  }

  function onClick(e) {
    const btn = e.target.closest('[data-action="edit"]');
    if (btn) Leads.openForm(btn.closest("[data-id]").dataset.id);
  }

  function onChange(e) {
    if (!e.target.matches("[data-move]")) return;
    move(e.target.closest("[data-id]").dataset.id, e.target.value);
  }

  // ---------- Drag and drop (computer) ----------
  function setupDrag(view) {
    const board = view.querySelector("#board");
    let dragId = null;
    board.addEventListener("dragstart", (e) => {
      const c = e.target.closest(".pcard");
      if (!c) return;
      dragId = c.dataset.id;
      c.classList.add("dragging");
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", dragId);
    });
    board.addEventListener("dragend", (e) => {
      const c = e.target.closest(".pcard");
      if (c) c.classList.remove("dragging");
      board.querySelectorAll(".col.over").forEach((x) => x.classList.remove("over"));
    });
    board.addEventListener("dragover", (e) => {
      const col = e.target.closest(".col");
      if (!col || !dragId) return;
      e.preventDefault(); // allows dropping here
      board.querySelectorAll(".col.over").forEach((x) => x !== col && x.classList.remove("over"));
      col.classList.add("over");
    });
    board.addEventListener("drop", (e) => {
      const col = e.target.closest(".col");
      if (!col || !dragId) return;
      e.preventDefault();
      const id = dragId;
      dragId = null;
      move(id, col.dataset.status);
    });
  }

  return { render, move };
})();

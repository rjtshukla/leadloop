/*
  app.js — THE CONTROL CENTRE.
  - Decides which screen to show (Dashboard, Leads, ...) based on the
    menu you tap. The screen name lives after the # in the address, e.g. #leads.
  - Provides pop-up messages ("toasts") and "Are you sure?" dialogs.
  - Loads the demo leads the first time the app opens.
*/

{
  const view = document.getElementById("view");
  const titleEl = document.getElementById("page-title");
  const subtitleEl = document.getElementById("page-subtitle");

  // ---------- Pop-up message at the bottom of the screen ----------
  // toast("Saved") or toast("Moved", "ok", { actionText: "Undo", onAction: fn })
  function toast(message, type = "ok", action = null) {
    const root = document.getElementById("toast-root");
    const el = document.createElement("div");
    el.className = "toast";
    el.innerHTML = '<svg><use href="#i-' + (type === "ok" ? "check" : "alert") + '"/></svg><span></span>';
    el.querySelector("span").textContent = message;
    if (action) {
      const b = document.createElement("button");
      b.type = "button"; b.className = "toast-action"; b.textContent = action.actionText;
      b.addEventListener("click", () => { el.remove(); action.onAction(); });
      el.appendChild(b);
    }
    const max = innerWidth <= 900 ? 1 : 2; // phones: only one message at a time
    while (root.children.length >= max) root.firstChild.remove();
    root.appendChild(el);
    setTimeout(() => el.remove(), action ? 6000 : 3200);
  }

  // ---------- Dialog box ("modal") ----------
  // openModal(html) shows a box in the middle of the screen (a sheet on phones).
  // Any button with data-cancel, the Esc key, or tapping outside closes it.
  let onModalClose = null;
  let focusBefore = null;    // the button that opened the dialog (focus returns there)
  let pushedHistory = false; // we add a history step so the phone's Back button closes the dialog

  function openModal(html, extraClass = "") {
    const root = document.getElementById("modal-root");
    if (root.innerHTML) closeModal(); // only one dialog at a time
    focusBefore = document.activeElement;
    try { history.pushState({ leadloopDialog: true }, ""); pushedHistory = true; } catch (e) { pushedHistory = false; }
    root.innerHTML =
      '<div class="modal-backdrop" data-close>' +
        '<div class="modal ' + extraClass + '" role="dialog" aria-modal="true" aria-labelledby="modal-title">' + html + "</div>" +
      "</div>";
    document.body.classList.add("no-scroll");
    root.querySelectorAll("[data-cancel]").forEach((b) => b.addEventListener("click", () => closeModal()));
    root.querySelector(".modal-backdrop").addEventListener("mousedown", (e) => {
      if (e.target.hasAttribute("data-close")) closeModal(); // tapped outside the box
    });
    document.addEventListener("keydown", onModalKey);
    return root.querySelector(".modal");
  }

  function closeModal(answer = false, fromBackButton = false) {
    const root = document.getElementById("modal-root");
    if (!root.innerHTML) return;
    document.removeEventListener("keydown", onModalKey);
    document.body.classList.remove("no-scroll");
    root.innerHTML = "";
    if (pushedHistory && !fromBackButton) { pushedHistory = false; ignoreNextPop = true; history.back(); }
    pushedHistory = false;
    if (focusBefore && document.contains(focusBefore)) focusBefore.focus({ preventScroll: true });
    const cb = onModalClose;
    onModalClose = null;
    if (cb) cb(answer);
  }

  // Back button: if a dialog is open, close it instead of changing screens
  let ignoreNextPop = false;
  window.addEventListener("popstate", () => {
    if (ignoreNextPop) { ignoreNextPop = false; return; }
    if (document.getElementById("modal-root").innerHTML) closeModal(false, true);
  });

  function onModalKey(e) {
    if (e.key === "Escape") { closeModal(); return; }
    // Keep the Tab key inside the dialog
    if (e.key === "Tab") {
      const modal = document.querySelector("#modal-root .modal");
      const items = [...modal.querySelectorAll("button, input, select, textarea, a[href]")].filter((x) => !x.disabled && x.offsetParent !== null);
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      else if (!modal.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    }
  }

  // ---------- "Are you sure?" dialog ----------
  // Usage: const yes = await confirmDialog({ title, message, confirmText, danger: true });
  function confirmDialog({ title, message, confirmText = "Confirm", danger = false }) {
    return new Promise((resolve) => {
      const modal = openModal(
        '<h3 id="modal-title"></h3><p></p>' +
        '<div class="btn-row">' +
          '<button type="button" class="btn btn-ghost" data-cancel>Cancel</button>' +
          '<button type="button" class="btn ' + (danger ? "btn-danger" : "btn-primary") + '" data-ok></button>' +
        "</div>"
      );
      onModalClose = resolve;
      modal.querySelector("h3").textContent = title;
      modal.querySelector("p").textContent = message;
      modal.querySelector("[data-ok]").textContent = confirmText;
      modal.querySelector("[data-ok]").addEventListener("click", () => closeModal(true));
      modal.querySelector("[data-cancel]").focus();
    });
  }

  // ---------- The list of screens ----------
  const routes = {
    dashboard: {
      title: "Dashboard",
      subtitle: "Your sales at a glance",
      render: () => Dashboard.render(view)
    },
    leads: {
      title: "Leads",
      subtitle: "Everyone who showed interest",
      render: () => Leads.render(view)
    },
    followups: {
      title: "Follow-ups",
      subtitle: "Who to call and when",
      render: () => Followups.render(view)
    },
    pipeline: {
      title: "Pipeline",
      subtitle: "Move leads towards a sale",
      render: () => Pipeline.render(view)
    },
    analytics: {
      title: "Analytics",
      subtitle: "How your sales are going",
      render: () => Analytics.render(view)
    },
    backup: {
      title: "Backup & settings",
      subtitle: "Keep your data safe",
      render: () => Backup.render(view)
    }
  };

  // ---------- Show the right screen ----------
  function currentRoute() {
    const name = location.hash.replace("#", "");
    return routes[name] ? name : "dashboard";
  }

  let lastRoute = null;
  function render() {
    const name = currentRoute();
    if (name !== lastRoute) {
      window.scrollTo(0, 0); // jump to top only when changing screens
      document.getElementById("toast-root").innerHTML = "";
      if (name === "followups") Followups.resetTab();
    }
    lastRoute = name;
    const route = routes[name];
    titleEl.textContent = route.title;
    subtitleEl.textContent = route.subtitle;
    document.title = route.title + " · LeadLoop";

    // Highlight the active menu item (sidebar and bottom menu)
    document.querySelectorAll("[data-route]").forEach((a) => {
      const on = a.dataset.route === name;
      a.classList.toggle("active", on);
      if (on) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });

    view.onclick = null; // forget the old screen's handlers
    view.onchange = null;
    route.render();
    updateBadge();
  }

  // Small red number on the Follow-ups menu item = overdue + due today
  function updateBadge() {
    const g = Followups.groups();
    const n = g.overdue.length + g.today.length;
    document.querySelectorAll('[data-route="followups"]').forEach((a) => {
      let badge = a.querySelector(".badge");
      if (!badge) { badge = document.createElement("span"); badge.className = "badge"; a.appendChild(badge); }
      badge.textContent = n > 99 ? "99+" : n;
      badge.hidden = n === 0;
    });
  }

  // ---------- Start the app ----------
  if (LeadStore.isFirstRun()) {
    // First visit: start with an empty list. The Dashboard offers
    // "Add a lead", "Import from CSV" and "Load demo data".
    LeadStore.replaceAll([]);
  }

  document.getElementById("add-lead-btn").addEventListener("click", () => {
    Leads.openForm();
  });

  window.addEventListener("hashchange", render);
  render();

  // Make these available to the files we add in later stages.
  window.LeadLoop = { toast, confirmDialog, openModal, closeModal, render };
}

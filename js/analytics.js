/*
  analytics.js — THE ANALYTICS SCREEN.
  - Key numbers: conversion rate, win rate, leads this month, open leads
  - Monthly performance: leads added each month and how many converted
  - Lead sources: which source brings the most leads and sales
  - Follow-up statistics: overdue, due, planned, missing dates
  Charts are drawn with plain HTML bars, so no extra tools or internet needed.
*/

const Analytics = (() => {
  let period = "all"; // all | 1 | 3 | 6 | 12 (months)

  const PERIODS = [["all", "All time"], ["1", "This month"], ["3", "Last 3 months"], ["6", "Last 6 months"], ["12", "Last 12 months"]];
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  // "2026-12" style key for a lead's created month (local time)
  const monthKey = (iso) => { const d = new Date(iso); return d.getFullYear() + "-" + Utils.pad(d.getMonth() + 1); };

  // First day of the month, n months ago (n = 0 is this month)
  function monthStart(n) {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth() - n, 1);
  }

  function inPeriod(l) {
    if (period === "all") return true;
    return new Date(l.createdAt) >= monthStart(Number(period) - 1);
  }

  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

  function render(view) {
    const all = LeadStore.getAll();
    const leads = all.filter(inPeriod);
    const count = (s) => leads.filter((l) => l.status === s).length;
    const converted = count("Converted");
    const lost = count("Lost");

    // This month vs last month
    const thisKey = monthKey(monthStart(0)), lastKey = monthKey(monthStart(1));
    const thisMonth = all.filter((l) => monthKey(l.createdAt) === thisKey).length;
    const lastMonth = all.filter((l) => monthKey(l.createdAt) === lastKey).length;
    const change = thisMonth - lastMonth;

    view.innerHTML = '<div class="stack-gap">' +
      '<div class="period-row"><label class="select-wrap"><span>Show leads added in</span><select id="period">' +
        PERIODS.map(([v, t]) => '<option value="' + v + '"' + (v === period ? " selected" : "") + ">" + t + "</option>").join("") +
      "</select></label>" +
      '<p class="small muted">' + leads.length + " lead" + (leads.length === 1 ? "" : "s") + " in this period. The period changes the rates and sources; the monthly chart always shows the last 6 months.</p></div>" +

      // 1. Key numbers
      '<section class="kpis">' +
        kpi("Conversion rate", pct(converted, leads.length) + "%", converted + " of " + leads.length + " leads became customers", "converted") +
        kpi("Win rate", pct(converted, converted + lost) + "%", "Of " + (converted + lost) + " closed leads, " + converted + " won", "interested") +
        kpi("Leads this month", thisMonth, (change === 0 ? "Same as" : change > 0 ? "▲ " + change + " more than" : "▼ " + -change + " fewer than") + " last month (" + lastMonth + ")", change >= 0 ? "new" : "lost") +
        kpi("Open leads", leads.length - converted - lost, "Still in New, Contacted or Interested", "contacted") +
      "</section>" +

      '<div class="grid grid-2 analytics-grid">' +
        monthlyCard(all) +
        sourcesCard(leads) +
      "</div>" +
      followupCard(all) +
    "</div>";

    document.getElementById("period").addEventListener("change", (e) => { period = e.target.value; render(view); });
  }

  function kpi(label, value, foot, tone) {
    return '<div class="kpi kpi-' + tone + '"><span class="kpi-label">' + label + '</span><strong class="kpi-value">' + value + '</strong><span class="kpi-foot">' + foot + "</span></div>";
  }

  // ---------- Monthly performance: last 6 months ----------
  function monthlyCard(all) {
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const start = monthStart(i);
      const key = monthKey(start);
      const list = all.filter((l) => monthKey(l.createdAt) === key);
      months.push({ label: MONTHS[start.getMonth()], year: start.getFullYear(), total: list.length, won: list.filter((l) => l.status === "Converted").length });
    }
    const max = Math.max(1, ...months.map((m) => m.total));
    const topWon = Math.max(...months.map((m) => m.won));
    const bestMonths = months.filter((m) => m.won === topWon).map((m) => m.label + " " + m.year);

    return '<section class="card">' +
      '<div class="card-title-row"><div><h2>Monthly performance</h2><p class="card-sub">Last 6 months: leads added each month, and how many of them converted</p></div></div>' +
      '<div class="months" role="img" aria-label="Bar chart of leads per month">' +
        months.map((m) =>
          '<div class="month">' +
            '<div class="month-bars">' +
              '<span class="mbar mbar-total" style="height:' + (m.total / max) * 100 + '%"><em>' + m.total + "</em></span>" +
              '<span class="mbar mbar-won" style="height:' + (m.won / max) * 100 + '%"><em>' + m.won + "</em></span>" +
            "</div>" +
            '<span class="month-label">' + m.label + "</span>" +
          "</div>").join("") +
      "</div>" +
      '<ul class="pipe-legend"><li><span class="key mkey-total"></span>Leads added</li><li><span class="key seg-converted"></span>Converted</li></ul>' +
      (topWon ? '<p class="insight">' + (bestMonths.length > 1 ? "Best months (tied): <strong>" : "Best month: <strong>") + bestMonths.join(", ") + "</strong> with " + topWon + " conversion" + (topWon === 1 ? "" : "s") + ".</p>" : "") +
    "</section>";
  }

  // ---------- Lead sources ----------
  function sourcesCard(leads) {
    const rows = Utils.allSources(leads).map((s) => {
      const list = leads.filter((l) => l.source === s);
      const won = list.filter((l) => l.status === "Converted").length;
      return { source: s, total: list.length, won, rate: pct(won, list.length) };
    }).filter((r) => r.total).sort((a, b) => b.total - a.total || b.won - a.won);

    const max = Math.max(1, ...rows.map((r) => r.total));
    const top = rows[0];
    const bestRate = rows.filter((r) => r.total >= 3).sort((a, b) => b.rate - a.rate)[0];

    return '<section class="card">' +
      '<div class="card-title-row"><div><h2>Lead sources</h2><p class="card-sub">Where your leads come from, and which ones buy</p></div></div>' +
      (rows.length
        ? '<ul class="src-list">' + rows.map((r) =>
            "<li>" +
              '<div class="src-top"><span class="src-name">' + Utils.escape(r.source) + '</span><span class="src-nums"><strong>' + r.total + "</strong> lead" + (r.total === 1 ? "" : "s") + " · " + r.won + " won · " + r.rate + "%</span></div>" +
              '<div class="src-track"><span class="src-fill" style="width:' + (r.total / max) * 100 + '%"></span>' +
                '<span class="src-won" style="width:' + (r.won / max) * 100 + '%"></span></div>' +
            "</li>").join("") + "</ul>" +
          '<p class="insight">Most leads come from <strong>' + Utils.escape(top.source) + "</strong>" +
            (bestRate ? ". Best converting, among sources with 3 or more leads: <strong>" + Utils.escape(bestRate.source) + "</strong> (" + bestRate.rate + "%)." : ".") + "</p>"
        : '<p class="muted">No leads in this period.</p>') +
    "</section>";
  }

  // ---------- Follow-up statistics (always "right now", not filtered by period) ----------
  function followupCard(all) {
    const g = Followups.groups();
    const today = Utils.todayISO(), weekEnd = Utils.addDays(today, 7);
    const next7 = g.upcoming.filter((l) => l.followUpDate <= weekEnd).length;
    const open = g.overdue.length + g.today.length + g.upcoming.length + g.nodate.length;
    const onTrack = pct(g.today.length + g.upcoming.length, open);

    return '<section class="card">' +
      '<div class="card-title-row"><div><h2>Follow-up statistics</h2><p class="card-sub">Right now, across all ' + open + " open leads</p></div>" +
        '<a class="link-btn" href="#followups">Open follow-ups</a></div>' +
      '<div class="fstats">' +
        fstat(g.overdue.length, "Overdue", "late") +
        fstat(g.today.length, "Due today", "due") +
        fstat(next7, "Next 7 days", "soon") +
        fstat(g.nodate.length, "No date set", "none") +
      "</div>" +
      '<div class="ontrack"><div class="ontrack-top"><span>On track</span><strong>' + onTrack + "%</strong></div>" +
        '<div class="src-track"><span class="src-fill ok" style="width:' + onTrack + '%"></span></div>' +
        '<p class="small muted">Open leads with a follow-up planned for today or later. Aim for 100%: every open lead should have a date that hasn\'t passed.</p></div>' +
    "</section>";
  }

  function fstat(n, label, tone) {
    return '<div class="fstat fstat-' + tone + '"><strong>' + n + "</strong><span>" + label + "</span></div>";
  }

  return { render };
})();

/*
  utils.js — SMALL HELPER TOOLS used by every other file.
  Things like "format a date as DD/MM/YYYY" or "format a phone number".
  It also holds the fixed lists: lead statuses and lead sources.
*/

// The 5 stages of the sales pipeline, in order.
const STATUSES = ["New", "Contacted", "Interested", "Converted", "Lost"];

// Where leads can come from. Edit this list to add your own sources.
const SOURCES = ["WhatsApp", "Instagram", "Facebook", "Google", "JustDial", "IndiaMART", "Website", "Referral", "Walk-in", "Phone call", "Other"];

const Utils = {
  // Finds the matching source name ignoring capitals ("instagram" -> "Instagram").
  // An unknown source (e.g. "Newspaper ad") is kept as typed; empty becomes "Other".
  matchSource(value) {
    const v = String(value || "").trim().slice(0, 40);
    if (!v) return "Other";
    return SOURCES.find((s) => s.toLowerCase() === v.toLowerCase()) || v;
  },

  // The standard sources plus any extra ones found in your leads (from imports).
  allSources(leads) {
    const extra = [];
    (leads || []).forEach((l) => {
      if (l.source && !SOURCES.includes(l.source) && !extra.includes(l.source)) extra.push(l.source);
    });
    return SOURCES.slice(0, -1).concat(extra.sort(), ["Other"]);
  },

  // Cleans a typed phone number: removes spaces, +91 and a leading 0.
  cleanPhone(text) {
    let p = String(text || "").replace(/\D/g, "");
    if (p.length === 12 && p.startsWith("91")) p = p.slice(2);
    if (p.length === 11 && p.startsWith("0")) p = p.slice(1);
    return p;
  },

  // Adds a leading zero: 5 -> "05"
  pad(n) {
    return String(n).padStart(2, "0");
  },

  // Turns a JavaScript date into "2026-12-04" (the format we save in).
  // We use the LOCAL date (India time), not world time, so "today" is correct.
  toISODate(date) {
    return date.getFullYear() + "-" + Utils.pad(date.getMonth() + 1) + "-" + Utils.pad(date.getDate());
  },

  // Today's date as "YYYY-MM-DD".
  todayISO() {
    return Utils.toISODate(new Date());
  },

  // Turns "2026-12-04" back into a date (at local midnight).
  parseISODate(iso) {
    if (!iso) return null;
    const parts = String(iso).slice(0, 10).split("-").map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return null;
    return new Date(parts[0], parts[1] - 1, parts[2]);
  },

  // Moves a "YYYY-MM-DD" date forwards (or backwards with a minus number).
  addDays(iso, days) {
    const d = Utils.parseISODate(iso);
    d.setDate(d.getDate() + days);
    return Utils.toISODate(d);
  },

  // Shows a date the Indian way: "2026-12-04" -> "04/12/2026".
  formatDate(iso) {
    const d = Utils.parseISODate(iso);
    if (!d) return "—";
    return Utils.pad(d.getDate()) + "/" + Utils.pad(d.getMonth() + 1) + "/" + d.getFullYear();
  },

  // Shows a phone number nicely: "9876500001" -> "+91 98765 00001".
  formatPhone(phone) {
    const digits = String(phone || "").replace(/\D/g, "").slice(-10);
    if (digits.length !== 10) return phone || "—";
    return "+91 " + digits.slice(0, 5) + " " + digits.slice(5);
  },

  // Makes text safe to show on the page. This stops anyone from
  // typing code into a lead's notes and having it run.
  escape(text) {
    return String(text ?? "")
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  },

  // Turns "Converted" into "converted" for colour classes like pill-converted.
  statusClass(status) {
    return "pill-" + String(status || "new").toLowerCase();
  },

  // Creates a unique ID for each lead, like "L-mf3k2a-x7q".
  newId() {
    return "L-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 5);
  },

  // How many days from today until a date (negative = in the past).
  daysFromToday(iso) {
    const d = Utils.parseISODate(iso);
    if (!d) return null;
    const t = Utils.parseISODate(Utils.todayISO());
    return Math.round((d - t) / 86400000);
  },

  // A friendly follow-up label: "Today", "Overdue · 2 days", "In 3 days".
  // "tone" decides the colour: due (today), late (overdue), soon, none.
  followUpLabel(iso) {
    const n = Utils.daysFromToday(iso);
    if (n === null) return { text: "No follow-up", tone: "none" };
    if (n === 0) return { text: "Today", tone: "due" };
    if (n < 0) return { text: "Overdue · " + -n + (n === -1 ? " day" : " days"), tone: "late" };
    if (n === 1) return { text: "Tomorrow", tone: "soon" };
    return { text: "In " + n + " days", tone: "soon" };
  },

  // First letters of a name for the round avatar: "Aarav Demo" -> "AD".
  initials(name) {
    return String(name || "?").trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  },

  // Shows a time like "04/12/2026, 11:42 pm".
  formatDateTime(isoString) {
    const d = new Date(isoString);
    if (isNaN(d)) return "—";
    let h = d.getHours();
    const ampm = h >= 12 ? "pm" : "am";
    h = h % 12 || 12;
    return Utils.formatDate(Utils.toISODate(d)) + ", " + h + ":" + Utils.pad(d.getMinutes()) + " " + ampm;
  }
};

# LeadLoop — user guide

**Live app:** https://rjtshukla.github.io/leadloop

LeadLoop is a simple lead and follow-up manager for small businesses. It runs entirely in a web browser: no installation, no paid services, no internet needed after the first load.

---

## 1. How to start the app

1. Keep all the files together in one folder: `index.html`, the `css` folder and the `js` folder.
2. Double-click **`index.html`**. It opens in your browser (Chrome, Edge, Firefox or Safari).
3. The first time, the app is **empty**. The Dashboard offers three ways to start: **Add a lead**, **Import from CSV** (a list from Excel), or **Load demo data** (24 made-up leads to practise with). Remove demo leads later with **Backup & settings → Delete demo leads only**.

> Tip: bookmark the page so you can open it again quickly.

## 2. Where your data is saved — read this

Your leads are saved **inside this browser on this device**.

- They stay when you close and reopen the browser.
- They are **not** shared between devices. Your phone and your laptop each have their own list.
- **Clearing browser data, or using a private/incognito window, can erase them.**
- So: **download a backup at least once a week** (Backup & settings → Download backup). The app reminds you when it's been more than 7 days.

---

## 3. The screens

### Dashboard (home)
- The blue box: follow-ups **due today**, **overdue** and **upcoming**.
- 7 number cards: Total, New, Contacted, Interested, Converted, Lost and **Pending** follow-ups (due today + overdue). **Tap any card** to open that list.
- Pipeline bar: how your leads are spread across the 5 stages.
- **Needs attention** (most overdue first) and **Newest leads**. Tap a name to open it.

### Leads
- **+ Add lead** (top right, on every screen). Name and phone are required. The phone can be typed as `9876500001`, `98765 00001`, `09876500001` or `+91 98765 00001`.
- The app stops you from saving the same phone number twice.
- **Search** by name, business, phone or any word in the notes.
- **Filter** by status (the round buttons) or by source. **Sort** by newest, oldest, name or follow-up date.
- Tap a lead (or the pencil) to **edit**, and the bin to **delete** (it asks first).

### Follow-ups
Only open leads appear here (Converted and Lost leads are finished).
- 4 tabs: **Overdue**, **Today**, **Upcoming**, **No date**.
- Each lead has: **Call**, **WhatsApp** (opens WhatsApp with a ready message), **+1 day** (move to tomorrow, with Undo) and **Done**.
- **Done** asks what happened, the status now, and the next follow-up date. Your note is saved on top of the lead's notes with today's date.
- The red number on the Follow-ups menu = overdue + due today.

### Pipeline
Five columns: **New → Contacted → Interested → Converted / Lost**.
- Computer: **drag** a card to another column.
- Phone: use the **Move** menu on the card. Swipe sideways to see all columns.
- Every move can be **undone** from the message at the bottom.

### Analytics
- **Conversion rate** = converted ÷ all leads. **Win rate** = converted ÷ (converted + lost).
- **Monthly performance**: leads added each month (last 6 months) and how many of them converted.
- **Lead sources**: which source brings the most leads, and which converts best.
- **Follow-up statistics**: overdue, due today, next 7 days, no date, and **On track %** (aim for 100%).
- Use **"Show leads added in"** to look at this month, last 3/6/12 months or all time.

### Backup & settings
- **Download CSV**: a spreadsheet for Excel or Google Sheets. **Copy** puts the same data on the clipboard.
- **Download backup** / **Restore backup**: one file with everything. Restoring **replaces** your current leads (it asks first).
- **Import from CSV**: bring in a list from Excel. The first row must have column names; **Name** and **Phone** are required, and Business, Source, Status, Next follow-up (DD/MM/YYYY) and Notes are optional. Invalid and duplicate numbers are skipped and listed.
- **WhatsApp message**: change the ready-made message. `{name}` becomes the customer's first name, `{business}` their business.
- **Demo data and reset**: load demo data, delete only demo leads, or delete everything.

> Inside the Claude app preview, downloads show a confirmation first. If downloads are blocked, use **Copy**, or open `index.html` in a normal browser.

---

## 4. What each file does

| File | Job |
|---|---|
| `index.html` | The main page: sidebar, top bar, phone menu, icons, and the space where screens appear. |
| `css/styles.css` | The whole look: colours, fonts, cards, buttons, dark mode and the phone layout. |
| `js/utils.js` | Small helpers (dates as DD/MM/YYYY, phone formatting) and the lists of statuses and sources. |
| `js/storage.js` | Saves, loads, adds, edits and deletes leads in the browser; also stores settings. The only file to change when moving to an online database later. |
| `js/sample-data.js` | The 24 fake demo leads (loaded only when you tap “Load demo data”). |
| `js/leads.js` | Leads screen: list, search, filters, sorting, Add/Edit form and its checks. |
| `js/dashboard.js` | Dashboard: counts all the numbers and draws the home screen. |
| `js/followups.js` | Follow-ups screen: tabs, Call/WhatsApp, Done and +1 day. |
| `js/pipeline.js` | Pipeline board: columns, drag and drop, Move menu, Undo. |
| `js/analytics.js` | Analytics: rates, monthly bars, sources, follow-up statistics. |
| `js/backup.js` | Backup & settings: CSV export/import, backup/restore, WhatsApp message, reset. |
| `js/app.js` | The control centre: switches screens, pop-up messages, dialog boxes, the red badge. |

**To change the list of lead sources**, edit the `SOURCES` line near the top of `js/utils.js`.

## 5. Known limits of this version

- One device, one browser, one user. No login.
- No automatic reminders when the app is closed.
- For selling to many businesses, the next phase adds login and online storage (each client's data kept separate and safe).

## 6. Build progress

- [x] Stage 1 — Foundation
- [x] Stage 2 — Lead management
- [x] Stage 3 — Dashboard
- [x] Stage 4 — Follow-ups
- [x] Stage 5 — Sales pipeline
- [x] Stage 6 — Analytics
- [x] Stage 7 — Backup and export
- [x] Stage 8 — Polish, alpha test, beta test

// Stackly dashboard — view routing, theme, editable data, and portable workspace
const $ = (id) => document.getElementById(id);

/* ---------------- Persistence ---------------- */
function load(key, def) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : structuredClone(def); }
  catch (e) { return structuredClone(def); }
}
function save(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {} }
const uid = () => "x" + Math.random().toString(36).slice(2, 9);
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));

/* ---------------- Theme ---------------- */
const THEME_KEY = "stackly-theme";
function applyTheme(t) {
  document.documentElement.setAttribute("data-theme", t);
  try { localStorage.setItem(THEME_KEY, t); } catch (e) {}
}
function toggleTheme() {
  const cur = document.documentElement.getAttribute("data-theme") || "light";
  applyTheme(cur === "light" ? "dark" : "light");
}
(function initTheme() {
  let saved = "light";
  try { saved = localStorage.getItem(THEME_KEY) || "light"; } catch (e) {}
  applyTheme(saved);
})();

/* ---------------- Default (seed) data ---------------- */
const DEFAULT_BOARDS = [
  { id: "today", name: "Today", color: "todo", tickets: [
    { id: uid(), tag: "design", text: "Finalise onboarding wireframes", who: "A", meta: "Due 5pm" },
    { id: uid(), tag: "eng", text: "Review PR #482 — session export", who: "M", meta: "Due today" },
    { id: uid(), tag: "ops", text: "Rotate staging credentials", who: "R", meta: "Due today" },
  ]},
  { id: "prog", name: "In Progress", color: "prog", tickets: [
    { id: uid(), tag: "eng", text: "Portable workspace import flow", who: "M", meta: "2d left" },
    { id: uid(), tag: "design", text: "Dark mode polish", who: "A", meta: "1d left" },
  ]},
  { id: "back", name: "Backlog", color: "back", tickets: [
    { id: uid(), tag: "ops", text: "Audit third-party deps", who: "R", meta: "" },
    { id: uid(), tag: "eng", text: "Rate-limit the public API", who: "M", meta: "" },
  ]},
  { id: "done", name: "Done", color: "done", tickets: [
    { id: uid(), tag: "eng", text: "Ship health endpoint", who: "M", meta: "" },
    { id: uid(), tag: "design", text: "New sidebar icons", who: "A", meta: "" },
  ]},
];
const DEFAULT_EVENTS = { "2026-12-3": "Sprint review", "2026-12-12": "Release 2.5", "2026-12-19": "Retro", "2026-12-24": "Holiday", "2026-12-29": "Planning" };
const DEFAULT_TEAM = [
  { id: uid(), name: "Alex Morgan", role: "Product Lead", color: "#4f46e5", status: "on" },
  { id: uid(), name: "Maya Chen", role: "Senior Engineer", color: "#0ea5e9", status: "on" },
  { id: uid(), name: "Rohan Iyer", role: "DevOps", color: "#10b981", status: "off" },
  { id: uid(), name: "Sara Ali", role: "Designer", color: "#8b5cf6", status: "off" },
  { id: uid(), name: "Tom Becker", role: "Engineer", color: "#f59e0b", status: "off" },
  { id: uid(), name: "Priya Nair", role: "QA Lead", color: "#ec4899", status: "off" },
  { id: uid(), name: "Liam Scott", role: "Support", color: "#14b8a6", status: "off" },
  { id: uid(), name: "Nina Park", role: "Engineer", color: "#ef4444", status: "off" },
];

let boards = load("stk-boards", DEFAULT_BOARDS);
let events = load("stk-events", DEFAULT_EVENTS);
let team = load("stk-team", DEFAULT_TEAM);

/* ---------------- View routing ---------------- */
const TITLES = {
  dashboard: ["Good afternoon, Alex", "Here's what's happening across your workspace today."],
  boards:    ["My Boards", "Track work across every stage."],
  calendar:  ["Calendar", "Deadlines and scheduled work this month."],
  reports:   ["Reports", "Delivery metrics for the last six weeks."],
  team:      ["Team", "Everyone in your workspace."],
  settings:  ["Settings", "Manage your profile and appearance."],
  help:      ["Help & Support", "Guides and ways to reach us."],
};
function showView(name) {
  if (!TITLES[name]) name = "dashboard";
  document.querySelectorAll(".view").forEach((v) => v.classList.toggle("hidden", v.getAttribute("data-view") !== name));
  document.querySelectorAll(".nav-item").forEach((a) => a.classList.toggle("active", a.getAttribute("data-view") === name));
  $("viewTitle").textContent = TITLES[name][0];
  $("viewSub").textContent = TITLES[name][1];
  if (name === "boards") renderKanban();
  if (name === "calendar") renderCalendar();
  if (name === "reports") renderBars();
  if (name === "team") renderTeam();
  if (location.hash !== "#" + name) history.replaceState(null, "", "#" + name);
}
document.addEventListener("click", (e) => {
  const nav = e.target.closest("[data-view], [data-goto]");
  if (nav) { e.preventDefault(); showView(nav.getAttribute("data-view") || nav.getAttribute("data-goto")); }
});
window.addEventListener("hashchange", () => showView(location.hash.slice(1)));
$("themeToggle").addEventListener("click", toggleTheme);
const tt2 = $("themeToggle2"); if (tt2) tt2.addEventListener("click", toggleTheme);

/* ---------------- Reset buttons ---------------- */
document.addEventListener("click", (e) => {
  const r = e.target.closest("[data-reset]");
  if (!r) return;
  const which = r.getAttribute("data-reset");
  if (which === "boards") { boards = structuredClone(DEFAULT_BOARDS); save("stk-boards", boards); renderKanban(); }
  if (which === "events") { events = structuredClone(DEFAULT_EVENTS); save("stk-events", events); renderCalendar(); }
  if (which === "team") { team = structuredClone(DEFAULT_TEAM); save("stk-team", team); renderTeam(); }
});

/* ---------------- Kanban (editable + drag/drop) ---------------- */
const TAGS = ["eng", "design", "ops"];
const TAGLABEL = { eng: "Eng", design: "Design", ops: "Ops" };
let dragId = null;

function renderKanban() {
  const el = $("kanban");
  el.innerHTML = boards.map((col) => `
    <div class="col" data-col="${col.id}">
      <div class="col-head"><span class="board-icon ${col.color}"></span>${esc(col.name)}<span class="pill">${col.tickets.length}</span></div>
      <div class="col-body" data-col="${col.id}">
        ${col.tickets.map((t) => `
          <div class="ticket${col.id === "done" ? " done" : ""}" draggable="true" data-id="${t.id}">
            <button class="t-del" data-del="${t.id}" title="Delete">×</button>
            <span class="t-tag ${t.tag}" data-tag="${t.id}" title="Click to change type">${TAGLABEL[t.tag]}</span>
            <p contenteditable="true" data-id="${t.id}" data-field="text">${esc(t.text)}</p>
            <div class="t-foot">
              <span class="who" contenteditable="true" data-id="${t.id}" data-field="who">${esc(t.who || "?")}</span>
              <span class="muted small" contenteditable="true" data-id="${t.id}" data-field="meta" data-placeholder="add note">${esc(t.meta || "")}</span>
            </div>
          </div>`).join("")}
      </div>
      <button class="add-card" data-add="${col.id}">+ Add card</button>
    </div>`).join("");
}
function findTicket(id) {
  for (const col of boards) { const t = col.tickets.find((x) => x.id === id); if (t) return { col, t }; }
  return null;
}
$("kanban") && document.addEventListener("click", (e) => {
  const add = e.target.closest("[data-add]");
  if (add) {
    const col = boards.find((c) => c.id === add.getAttribute("data-add"));
    const t = { id: uid(), tag: "eng", text: "New task", who: "A", meta: "" };
    col.tickets.push(t); save("stk-boards", boards); renderKanban();
    const node = document.querySelector(`p[data-id="${t.id}"]`); if (node) { node.focus(); document.getSelection().selectAllChildren(node); }
    return;
  }
  const del = e.target.closest("[data-del]");
  if (del) { const f = findTicket(del.getAttribute("data-del")); if (f) { f.col.tickets = f.col.tickets.filter((x) => x.id !== f.t.id); save("stk-boards", boards); renderKanban(); } return; }
  const tag = e.target.closest("[data-tag]");
  if (tag) { const f = findTicket(tag.getAttribute("data-tag")); if (f) { f.t.tag = TAGS[(TAGS.indexOf(f.t.tag) + 1) % TAGS.length]; save("stk-boards", boards); renderKanban(); } return; }
});
// Disable drag while editing a card's text, so clicks land the cursor cleanly
document.addEventListener("focusin", (e) => { const n = e.target.closest(".ticket [contenteditable]"); if (n) { const t = n.closest(".ticket"); if (t) t.setAttribute("draggable", "false"); } });
document.addEventListener("focusout", (e) => { const n = e.target.closest(".ticket [contenteditable]"); if (n) { const t = n.closest(".ticket"); if (t) t.setAttribute("draggable", "true"); } });
// Drag & drop between columns
document.addEventListener("dragstart", (e) => { const t = e.target.closest(".ticket"); if (t) { dragId = t.getAttribute("data-id"); t.classList.add("dragging"); } });
document.addEventListener("dragend", (e) => { const t = e.target.closest(".ticket"); if (t) t.classList.remove("dragging"); dragId = null; });
document.addEventListener("dragover", (e) => { const body = e.target.closest(".col-body"); if (body && dragId) { e.preventDefault(); body.classList.add("drop-hot"); } });
document.addEventListener("dragleave", (e) => { const body = e.target.closest(".col-body"); if (body) body.classList.remove("drop-hot"); });
document.addEventListener("drop", (e) => {
  const body = e.target.closest(".col-body"); if (!body || !dragId) return;
  e.preventDefault(); body.classList.remove("drop-hot");
  const f = findTicket(dragId); const dest = boards.find((c) => c.id === body.getAttribute("data-col"));
  if (f && dest) { f.col.tickets = f.col.tickets.filter((x) => x.id !== f.t.id); dest.tickets.push(f.t); save("stk-boards", boards); renderKanban(); }
});

/* ---------------- Inline-edit persistence (contenteditable) ---------------- */
document.addEventListener("focusout", (e) => {
  const node = e.target.closest("[contenteditable][data-id][data-field]");
  if (!node) return;
  const id = node.getAttribute("data-id"), field = node.getAttribute("data-field"), val = node.textContent.trim();
  // Kanban fields
  const f = findTicket(id);
  if (f) { f.t[field] = field === "who" ? (val || "?").slice(0, 2) : val; save("stk-boards", boards); return; }
  // Team fields
  const member = team.find((m) => m.id === id);
  if (member && (field === "name" || field === "role")) { member[field] = val; save("stk-team", team); }
});
// Enter commits (blur) instead of newline inside single-line fields
document.addEventListener("keydown", (e) => {
  const node = e.target.closest("[contenteditable][data-field]");
  if (node && e.key === "Enter") { e.preventDefault(); node.blur(); }
});

/* ---------------- Calendar (editable events) ---------------- */
let calDate = new Date(2026, 11, 1);
let editDate = null;
const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
function evKey(y, m, d) { return `${y}-${m + 1}-${d}`; }
function renderCalendar() {
  const y = calDate.getFullYear(), m = calDate.getMonth();
  $("calMonth").textContent = MONTHS[m] + " " + y;
  const first = new Date(y, m, 1);
  const startDow = (first.getDay() + 6) % 7;
  const days = new Date(y, m + 1, 0).getDate();
  const today = new Date();
  const isThisMonth = today.getFullYear() === y && today.getMonth() === m;
  let html = "";
  for (let i = 0; i < startDow; i++) html += '<div class="cal-cell empty"></div>';
  for (let d = 1; d <= days; d++) {
    const key = evKey(y, m, d);
    const ev = events[key];
    const td = isThisMonth && today.getDate() === d ? " today" : "";
    let inner;
    if (editDate === key) {
      inner = `<input class="cal-input" data-key="${key}" value="${ev ? esc(ev) : ""}" placeholder="Event name…" />`;
    } else {
      inner = ev ? `<div class="cal-ev" title="Click to edit">${esc(ev)}</div>` : "";
    }
    html += `<div class="cal-cell${td}" data-key="${key}"><div class="d">${d}</div>${inner}</div>`;
  }
  $("calDays").innerHTML = html;
  if (editDate) { const i = $("calDays").querySelector(".cal-input"); if (i) { i.focus(); i.select(); } }
}
document.addEventListener("click", (e) => {
  const cell = e.target.closest(".cal-cell[data-key]");
  if (!cell || e.target.closest(".cal-input")) return;
  if (!$("calDays") || !$("calDays").contains(cell)) return;
  editDate = cell.getAttribute("data-key"); renderCalendar();
});
function commitCal(input) {
  const key = input.getAttribute("data-key"), val = input.value.trim();
  if (val) events[key] = val; else delete events[key];
  save("stk-events", events); editDate = null; renderCalendar();
}
document.addEventListener("keydown", (e) => {
  const input = e.target.closest(".cal-input"); if (!input) return;
  if (e.key === "Enter") commitCal(input);
  if (e.key === "Escape") { editDate = null; renderCalendar(); }
});
document.addEventListener("focusout", (e) => { const input = e.target.closest(".cal-input"); if (input) commitCal(input); });
function initCal() {
  const p = $("calPrev"), n = $("calNext"), t = $("calToday");
  if (p) p.addEventListener("click", () => { editDate = null; calDate = new Date(calDate.getFullYear(), calDate.getMonth() - 1, 1); renderCalendar(); });
  if (n) n.addEventListener("click", () => { editDate = null; calDate = new Date(calDate.getFullYear(), calDate.getMonth() + 1, 1); renderCalendar(); });
  if (t) t.addEventListener("click", () => { editDate = null; calDate = new Date(2026, 11, 1); renderCalendar(); });
}
initCal();

/* ---------------- Reports bar chart ---------------- */
function renderBars() {
  const data = [["W1",28],["W2",34],["W3",31],["W4",39],["W5",36],["W6",42]];
  const max = Math.max(...data.map((d) => d[1]));
  $("bars").innerHTML = data.map(([label, v]) =>
    `<div class="bar" style="height:${Math.round((v / max) * 100)}%"><span>${v}</span><small>${label}</small></div>`).join("");
}

/* ---------------- Team (editable) ---------------- */
const PALETTE = ["#4f46e5","#0ea5e9","#10b981","#8b5cf6","#f59e0b","#ec4899","#14b8a6","#ef4444"];
function renderTeam() {
  $("people").innerHTML = team.map((m) => `
    <li data-id="${m.id}">
      <span class="av" style="background:${m.color}">${esc((m.name || "?")[0])}</span>
      <div>
        <div class="nm" contenteditable="true" data-id="${m.id}" data-field="name">${esc(m.name)}</div>
        <div class="ro" contenteditable="true" data-id="${m.id}" data-field="role">${esc(m.role)}</div>
      </div>
      <span class="st ${m.status} toggle" data-status="${m.id}" title="Click to toggle">${m.status === "on" ? "Online" : "Offline"}</span>
      <button class="t-del inline" data-delm="${m.id}" title="Remove">×</button>
    </li>`).join("");
}
document.addEventListener("click", (e) => {
  const st = e.target.closest("[data-status]");
  if (st) { const m = team.find((x) => x.id === st.getAttribute("data-status")); if (m) { m.status = m.status === "on" ? "off" : "on"; save("stk-team", team); renderTeam(); } return; }
  const dm = e.target.closest("[data-delm]");
  if (dm) { team = team.filter((x) => x.id !== dm.getAttribute("data-delm")); save("stk-team", team); renderTeam(); return; }
});
const invite = $("inviteBtn");
if (invite) invite.addEventListener("click", () => {
  const m = { id: uid(), name: "New member", role: "Role", color: PALETTE[team.length % PALETTE.length], status: "off" };
  team.push(m); save("stk-team", team); renderTeam();
  const node = document.querySelector(`.nm[data-id="${m.id}"]`); if (node) { node.focus(); document.getSelection().selectAllChildren(node); }
});

/* ---------------- Portable workspace (export / restore) ---------------- */
const statusEl = $("status");
function setStatus(msg, kind) { statusEl.textContent = msg; statusEl.className = "status " + (kind || ""); }
$("exportBtn").addEventListener("click", async () => {
  setStatus("Exporting…", "");
  try {
    const res = await fetch("/api/session/save", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ theme: document.documentElement.getAttribute("data-theme") || "light", layout: "grid", boards: ["Today", "In Progress", "Backlog", "Done"], last_board: "Today" }) });
    const data = await res.json();
    if (data.status === "ok") { $("tokenBox").value = data.token; setStatus("Workspace exported — copy the token below.", "ok"); }
    else setStatus(data.message || "Export failed.", "err");
  } catch (e) { setStatus("Network error during export.", "err"); }
});
$("restoreBtn").addEventListener("click", async () => {
  const token = $("tokenBox").value.trim();
  if (!token) { setStatus("Paste a workspace token first.", "err"); return; }
  setStatus("Restoring…", "");
  try {
    const res = await fetch("/api/session/restore", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) });
    const data = await res.json();
    if (data.status === "ok") setStatus("Workspace restored successfully.", "ok");
    else setStatus(data.message || "Restore failed.", "err");
  } catch (e) { setStatus("Network error during restore.", "err"); }
});

/* ---------------- Boot ---------------- */
showView(location.hash ? location.hash.slice(1) : "dashboard");

/* ══════════════════════════════════════════════════════════
   StudyForge — script.js
   Full logic: Study Log, Tasks, Spaced Repetition,
   Progress, Streak, Quotes, Notifications, LocalStorage
   ══════════════════════════════════════════════════════════ */

'use strict';

/* ─────────────────────────────────────────────────────────
   1. STATE & LOCAL STORAGE HELPERS
   ───────────────────────────────────────────────────────── */

const KEYS = {
  logs:      'sf_logs',
  tasks:     'sf_tasks',
  revisions: 'sf_revisions',
  streak:    'sf_streak',
  completed: 'sf_completedDays',
  lastQuote: 'sf_lastQuote',
};

/** Load JSON from localStorage, return default if missing/corrupt */
function load(key, def) {
  try { return JSON.parse(localStorage.getItem(key)) ?? def; }
  catch { return def; }
}

/** Save any value as JSON to localStorage */
function save(key, val) {
  localStorage.setItem(key, JSON.stringify(val));
}

/* ─────────────────────────────────────────────────────────
   2. DATA MODELS
   ───────────────────────────────────────────────────────── */

let studyLogs  = load(KEYS.logs, []);
let tasks      = load(KEYS.tasks, []);
let revisions  = load(KEYS.revisions, []);
let streak     = load(KEYS.streak, { current: 0, longest: 0, lastDate: null });
let completedDays = load(KEYS.completed, []);

/* ─────────────────────────────────────────────────────────
   3. MOTIVATIONAL QUOTES
   ───────────────────────────────────────────────────────── */

const QUOTES = [
  "Success is the sum of small efforts, repeated day in and day out. — R. Collier",
  "The secret of getting ahead is getting started. — Mark Twain",
  "Don't watch the clock; do what it does. Keep going. — Sam Levenson",
  "The expert in anything was once a beginner. — Helen Hayes",
  "Believe you can and you're halfway there. — Theodore Roosevelt",
  "It does not matter how slowly you go as long as you do not stop. — Confucius",
  "You don't have to be great to start, but you have to start to be great.",
  "Every hour you study today is an hour you don't regret tomorrow.",
  "Hardships often prepare ordinary people for an extraordinary destiny. — C.S. Lewis",
  "Dream is not that which you see while sleeping; it is something that does not let you sleep. — A.P.J. Abdul Kalam",
  "Education is the most powerful weapon which you can use to change the world. — Nelson Mandela",
  "Your future is created by what you do today, not tomorrow.",
  "Pain is temporary. Rank is forever.",
  "Study hard, for the well is deep and our brains are shallow. — Richard Baxter",
  "Great things never come from comfort zones.",
  "You are braver than you believe, more talented than you know, and capable of more than you imagine.",
  "The difference between ordinary and extraordinary is that little extra effort.",
  "Focused, determined, relentless — that's the mindset of a topper.",
  "Results happen over time, not overnight. Work hard, stay consistent, be patient.",
  "One today is worth two tomorrows. Go study.",
];

let lastQuoteIdx = load(KEYS.lastQuote, -1);

function newQuote() {
  let idx;
  do { idx = Math.floor(Math.random() * QUOTES.length); }
  while (idx === lastQuoteIdx && QUOTES.length > 1);
  lastQuoteIdx = idx;
  save(KEYS.lastQuote, idx);
  const el = document.getElementById('quoteText');
  el.style.opacity = '0';
  setTimeout(() => {
    el.textContent = QUOTES[idx];
    el.style.opacity = '1';
  }, 200);
  el.style.transition = 'opacity 0.2s ease';
}

/* ─────────────────────────────────────────────────────────
   4. LOADER & PAGE TRANSITIONS
   ───────────────────────────────────────────────────────── */

window.addEventListener('load', () => {
  setTimeout(() => {
    const loader = document.getElementById('loader');
    loader.style.opacity = '0';
    setTimeout(() => loader.classList.add('hidden'), 500);
    initApp();
  }, 1900);
});

function initApp() {
  setTodayDateInputs();
  updateGreeting();
  newQuote();
  requestNotificationPermission();
  // Auto-refresh overview every 60s
  setInterval(renderOverview, 60000);
}

function enterDashboard() {
  document.getElementById('landing').classList.add('hidden');
  document.getElementById('dashboard').classList.remove('hidden');
  renderAll();
}

function goLanding() {
  document.getElementById('dashboard').classList.add('hidden');
  document.getElementById('landing').classList.remove('hidden');
}

function scrollFeatures() {
  document.getElementById('features').scrollIntoView({ behavior: 'smooth' });
}

/* ─────────────────────────────────────────────────────────
   5. UTILITY HELPERS
   ───────────────────────────────────────────────────────── */

/** Returns today's date string YYYY-MM-DD */
function today() {
  return new Date().toISOString().slice(0, 10);
}

/** Format minutes -> "Xh Ym" */
function fmtMins(mins) {
  if (mins < 60) return `${mins}m`;
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
}

/** Format total minutes -> "Xh" (approximate) */
function fmtHours(mins) {
  return `${(mins / 60).toFixed(1)}h`;
}

/** Return short day label e.g. "Mon" from YYYY-MM-DD */
function dayLabel(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-US', { weekday: 'short' });
}

/** Nice date e.g. "29 Mar 2026" */
function niceDate(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Days difference: positive = future, negative = past */
function daysDiff(dateStr) {
  const now  = new Date(today() + 'T00:00:00');
  const then = new Date(dateStr + 'T00:00:00');
  return Math.round((then - now) / 86400000);
}

/** Add N days to a date string, return new date string */
function addDays(dateStr, n) {
  const d = new Date(dateStr + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Get last 7 dates including today */
function last7Dates() {
  const dates = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    dates.push(d.toISOString().slice(0, 10));
  }
  return dates;
}

/** Total minutes for a given date */
function minsForDate(dateStr) {
  return studyLogs
    .filter(l => l.date === dateStr)
    .reduce((sum, l) => sum + l.mins, 0);
}

/** Pre-fill date inputs with today */
function setTodayDateInputs() {
  const t = today();
  ['logDate', 'revDate'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = t;
  });
}

function updateGreeting() {
  const h = new Date().getHours();
  let g = 'evening';
  if (h < 12) g = 'morning';
  else if (h < 17) g = 'afternoon';
  document.getElementById('greetTime').textContent = g;
  document.getElementById('todayDate').textContent =
    new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

/* ─────────────────────────────────────────────────────────
   6. TOAST NOTIFICATIONS
   ───────────────────────────────────────────────────────── */

let toastTimer = null;
function showToast(msg, duration = 2800) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add('hidden'), duration);
}

/* ─────────────────────────────────────────────────────────
   7. NOTIFICATION PERMISSION
   ───────────────────────────────────────────────────────── */

function requestNotificationPermission() {
  if ('Notification' in window && Notification.permission === 'default') {
    // Ask after short delay so it feels natural
    setTimeout(() => {
      Notification.requestPermission().then(perm => {
        if (perm === 'granted') {
          showToast('🔔 Notifications enabled! We\'ll remind you to revise.');
          scheduleReminder();
        }
      });
    }, 3000);
  } else if ('Notification' in window && Notification.permission === 'granted') {
    scheduleReminder();
  }
}

function scheduleReminder() {
  // Check every hour if user hasn't studied yet today
  setInterval(() => {
    const h = new Date().getHours();
    if (h >= 20 && minsForDate(today()) === 0) {
      new Notification('StudyForge Reminder 🔔', {
        body: 'You haven\'t logged any study time today. Keep the streak alive!',
        icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><text y="28" font-size="28">📚</text></svg>'
      });
    }
  }, 3600000);
}

/* ─────────────────────────────────────────────────────────
   8. SOUND EFFECTS
   ───────────────────────────────────────────────────────── */

function playDing() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1108, ctx.currentTime + 0.1);
    gain.gain.setValueAtTime(0.3, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
    osc.start(); osc.stop(ctx.currentTime + 0.4);
  } catch { /* silent fail */ }
}

/* ─────────────────────────────────────────────────────────
   9. SIDEBAR & TAB NAVIGATION
   ───────────────────────────────────────────────────────── */

function switchTab(btn, tab) {
  // Update sidebar buttons
  document.querySelectorAll('.sb-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');

  // Show/hide panes
  document.querySelectorAll('.tab-pane').forEach(p => p.classList.add('hidden'));
  document.getElementById('tab-' + tab).classList.remove('hidden');

  // Render the active tab
  if (tab === 'overview')  renderOverview();
  if (tab === 'log')       renderLogs();
  if (tab === 'tasks')     renderTasks();
  if (tab === 'revision')  renderRevisions();
  if (tab === 'progress')  renderProgress();

  // Close mobile sidebar
  document.getElementById('sidebar').classList.remove('open');
}

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
}

/* ─────────────────────────────────────────────────────────
   10. RENDER ALL (initial)
   ───────────────────────────────────────────────────────── */

function renderAll() {
  renderOverview();
  renderLogs();
  renderTasks();
  renderRevisions();
  renderProgress();
}

/* ─────────────────────────────────────────────────────────
   11. OVERVIEW TAB
   ───────────────────────────────────────────────────────── */

function renderOverview() {
  // Today's hours
  const todayMins = minsForDate(today());
  document.getElementById('todayHours').textContent = fmtMins(todayMins);

  // Week hours
  const weekMins = last7Dates().reduce((s, d) => s + minsForDate(d), 0);
  document.getElementById('weekHours').textContent = fmtHours(weekMins);

  // Streak
  document.getElementById('streakVal').textContent = `🔥 ${streak.current} day${streak.current !== 1 ? 's' : ''}`;

  // Tasks done
  const total = tasks.length;
  const done  = tasks.filter(t => t.done).length;
  document.getElementById('tasksDone').textContent = `${done} / ${total}`;

  // What to study today
  renderStudyToday();

  // Pending revisions
  renderPendingRevisions();
}

function renderStudyToday() {
  const container = document.getElementById('studyTodayList');
  const items = [];

  // Pending high-priority tasks
  tasks.filter(t => !t.done && t.priority === 'high').forEach(t => {
    items.push({ label: `[Task] ${t.name}`, type: 'high', sub: t.subject });
  });
  // Medium tasks
  tasks.filter(t => !t.done && t.priority === 'medium').forEach(t => {
    items.push({ label: `[Task] ${t.name}`, type: 'medium', sub: t.subject });
  });
  // Overdue / due revisions
  revisions.filter(r => !r.deleted && daysDiff(r.nextDate) <= 0).forEach(r => {
    items.push({ label: `[Revision] ${r.subject} — ${r.topic}`, type: 'revision', sub: 'Revision Due' });
  });
  // Low tasks
  tasks.filter(t => !t.done && t.priority === 'low').slice(0, 3).forEach(t => {
    items.push({ label: `[Task] ${t.name}`, type: 'low', sub: t.subject });
  });

  if (items.length === 0) {
    container.innerHTML = '<p class="empty-msg">🎉 Nothing pending! Add tasks or revisions.</p>';
    return;
  }

  container.innerHTML = items.map(item => `
    <div class="today-item">
      <div class="today-dot ${item.type}"></div>
      <div>
        <div style="font-size:0.88rem;font-weight:600;">${item.label}</div>
        ${item.sub ? `<div style="font-size:0.75rem;color:var(--text-dim);font-family:var(--font-mono)">${item.sub}</div>` : ''}
      </div>
    </div>
  `).join('');
}

function renderPendingRevisions() {
  const container = document.getElementById('pendingRevList');
  const pending = revisions.filter(r => !r.deleted && daysDiff(r.nextDate) <= 1);

  if (pending.length === 0) {
    container.innerHTML = '<p class="empty-msg">All caught up! No pending revisions.</p>';
    return;
  }

  container.innerHTML = pending.map(r => {
    const diff = daysDiff(r.nextDate);
    const cls  = diff < 0 ? 'overdue' : '';
    const label = diff < 0 ? `${Math.abs(diff)}d overdue` : diff === 0 ? 'Due today' : 'Due tomorrow';
    return `<span class="rev-pill ${cls}">${r.subject}: ${r.topic} — ${label}</span>`;
  }).join('');
}

/* ─────────────────────────────────────────────────────────
   12. STUDY LOG TAB
   ───────────────────────────────────────────────────────── */

function addStudyLog() {
  const subject = document.getElementById('logSubject').value.trim();
  const topic   = document.getElementById('logTopic').value.trim();
  const hours   = parseInt(document.getElementById('logHours').value) || 0;
  const mins    = parseInt(document.getElementById('logMins').value) || 0;
  const date    = document.getElementById('logDate').value || today();
  const notes   = document.getElementById('logNotes').value.trim();

  if (!subject) { showToast('⚠️ Please enter a subject.'); return; }
  if (hours === 0 && mins === 0) { showToast('⚠️ Please enter study duration.'); return; }

  const log = {
    id: Date.now(),
    subject, topic, date, notes,
    mins: hours * 60 + mins,
  };

  studyLogs.unshift(log);
  save(KEYS.logs, studyLogs);

  // Clear fields
  document.getElementById('logSubject').value = '';
  document.getElementById('logTopic').value = '';
  document.getElementById('logHours').value = '';
  document.getElementById('logMins').value = '';
  document.getElementById('logNotes').value = '';

  showToast(`✅ Logged ${fmtMins(log.mins)} for ${subject}!`);
  renderLogs();
  renderProgress();
  renderOverview();
}

function deleteLog(id) {
  studyLogs = studyLogs.filter(l => l.id !== id);
  save(KEYS.logs, studyLogs);
  renderLogs();
  renderProgress();
  renderOverview();
  showToast('🗑 Log entry removed.');
}

function renderLogs() {
  const container = document.getElementById('logList');
  if (studyLogs.length === 0) {
    container.innerHTML = '<p class="empty-msg" style="text-align:center;padding:24px 0;">No study sessions logged yet. Add your first one above!</p>';
    return;
  }

  container.innerHTML = studyLogs.map(l => `
    <div class="log-card">
      <div class="log-card-top">
        <div>
          <div class="log-subject">${esc(l.subject)}</div>
          <div class="log-topic">${esc(l.topic) || 'No topic specified'}</div>
          ${l.notes ? `<div class="log-notes">${esc(l.notes)}</div>` : ''}
        </div>
        <span class="log-time">${fmtMins(l.mins)}</span>
      </div>
      <div class="log-meta">
        <span class="log-date">${niceDate(l.date)}</span>
        <button class="delete-btn" onclick="deleteLog(${l.id})">✕ Delete</button>
      </div>
    </div>
  `).join('');
}

/* ─────────────────────────────────────────────────────────
   13. TASK LIST TAB
   ───────────────────────────────────────────────────────── */

let taskFilter = 'all';

function addTask() {
  const name     = document.getElementById('taskInput').value.trim();
  const priority = document.getElementById('taskPriority').value;
  const subject  = document.getElementById('taskSubject').value.trim();

  if (!name) { showToast('⚠️ Please enter a task name.'); return; }

  const task = {
    id: Date.now(),
    name, priority, subject,
    done: false,
    createdAt: today(),
  };

  tasks.unshift(task);
  save(KEYS.tasks, tasks);

  document.getElementById('taskInput').value = '';
  document.getElementById('taskSubject').value = '';

  showToast('✅ Task added!');
  renderTasks();
  renderOverview();
}

function toggleTask(id) {
  const task = tasks.find(t => t.id === id);
  if (!task) return;
  task.done = !task.done;
  save(KEYS.tasks, tasks);

  if (task.done) {
    playDing();
    showToast('🎉 Task completed! Keep going!');
  }

  renderTasks();
  renderOverview();
}

function deleteTask(id) {
  tasks = tasks.filter(t => t.id !== id);
  save(KEYS.tasks, tasks);
  renderTasks();
  renderOverview();
  showToast('🗑 Task removed.');
}

function filterTasks(filter, btn) {
  taskFilter = filter;
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderTasks();
}

const PRIORITY_EMOJI = { high: '🔴', medium: '🟡', low: '🟢' };
const PRIORITY_LABEL = { high: 'High', medium: 'Medium', low: 'Low' };

function renderTasks() {
  const container = document.getElementById('taskList');

  let filtered = [...tasks];
  if (taskFilter === 'high')   filtered = tasks.filter(t => t.priority === 'high' && !t.done);
  if (taskFilter === 'medium') filtered = tasks.filter(t => t.priority === 'medium' && !t.done);
  if (taskFilter === 'low')    filtered = tasks.filter(t => t.priority === 'low' && !t.done);
  if (taskFilter === 'done')   filtered = tasks.filter(t => t.done);

  // Sort: high > medium > low, done last
  filtered.sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    const order = { high: 0, medium: 1, low: 2 };
    return order[a.priority] - order[b.priority];
  });

  if (filtered.length === 0) {
    container.innerHTML = '<p class="empty-msg" style="text-align:center;padding:24px 0;">No tasks here. Add some above!</p>';
    return;
  }

  container.innerHTML = filtered.map(t => `
    <div class="task-card ${t.done ? 'done' : ''}">
      <div class="priority-bar ${t.priority}"></div>
      <div class="task-checkbox ${t.done ? 'checked' : ''}" onclick="toggleTask(${t.id})"></div>
      <div class="task-info">
        <div class="task-name">${esc(t.name)}</div>
        ${t.subject ? `<div class="task-subject">${esc(t.subject)}</div>` : ''}
      </div>
      <span class="priority-tag ${t.priority}">${PRIORITY_EMOJI[t.priority]} ${PRIORITY_LABEL[t.priority]}</span>
      <button class="delete-btn" onclick="deleteTask(${t.id})">✕</button>
    </div>
  `).join('');
}

/* ─────────────────────────────────────────────────────────
   14. SPACED REPETITION TAB
   ───────────────────────────────────────────────────────── */

/**
 * Spaced repetition intervals (days) used when rescheduling:
 * 1 → 3 → 7 → 14 → 30 → 60
 */
const SR_INTERVALS = [1, 3, 7, 14, 30, 60];

function addRevision() {
  const subject  = document.getElementById('revSubject').value.trim();
  const topic    = document.getElementById('revTopic').value.trim();
  const dateVal  = document.getElementById('revDate').value || today();
  const interval = parseInt(document.getElementById('revInterval').value);

  if (!subject) { showToast('⚠️ Please enter a subject.'); return; }
  if (!topic)   { showToast('⚠️ Please enter a topic.'); return; }

  const rev = {
    id: Date.now(),
    subject, topic,
    firstStudied: dateVal,
    nextDate: addDays(dateVal, interval),
    intervalIdx: SR_INTERVALS.indexOf(interval) !== -1 ? SR_INTERVALS.indexOf(interval) : 1,
    revisionCount: 0,
    deleted: false,
  };

  revisions.unshift(rev);
  save(KEYS.revisions, revisions);

  document.getElementById('revSubject').value = '';
  document.getElementById('revTopic').value = '';

  showToast(`📅 Revision scheduled for ${niceDate(rev.nextDate)}!`);
  renderRevisions();
  renderOverview();
}

function markRevised(id) {
  const rev = revisions.find(r => r.id === id);
  if (!rev) return;

  rev.revisionCount++;
  // Advance to next interval
  rev.intervalIdx = Math.min(rev.intervalIdx + 1, SR_INTERVALS.length - 1);
  rev.nextDate = addDays(today(), SR_INTERVALS[rev.intervalIdx]);

  save(KEYS.revisions, revisions);
  showToast(`✅ Revised! Next revision: ${niceDate(rev.nextDate)}`);
  renderRevisions();
  renderOverview();
}

function deleteRevision(id) {
  revisions = revisions.filter(r => r.id !== id);
  save(KEYS.revisions, revisions);
  renderRevisions();
  renderOverview();
  showToast('🗑 Revision entry removed.');
}

function renderRevisions() {
  const container = document.getElementById('revisionList');
  const active = revisions.filter(r => !r.deleted);

  if (active.length === 0) {
    container.innerHTML = '<p class="empty-msg" style="text-align:center;padding:24px 0;">No revision topics yet. Add one above!</p>';
    return;
  }

  // Sort: overdue first, then by date
  const sorted = [...active].sort((a, b) => {
    const da = daysDiff(a.nextDate), db = daysDiff(b.nextDate);
    return da - db;
  });

  container.innerHTML = sorted.map(r => {
    const diff  = daysDiff(r.nextDate);
    let badge;
    if (diff < 0)  badge = `<span class="overdue-badge">⚠️ ${Math.abs(diff)}d overdue</span>`;
    else if (diff === 0) badge = `<span class="due-badge">📌 Due Today</span>`;
    else if (diff === 1) badge = `<span class="due-badge">📌 Due Tomorrow</span>`;
    else badge = `<span class="ok-badge">✓ Due in ${diff}d</span>`;

    return `
      <div class="rev-card ${diff < 0 ? 'overdue-card' : ''}">
        <div class="rev-info">
          <div class="rev-name">${esc(r.topic)}</div>
          <div class="rev-sub">${esc(r.subject)}</div>
          <div class="rev-date-info">
            Next: ${niceDate(r.nextDate)} &nbsp;·&nbsp;
            Interval: ${SR_INTERVALS[Math.min(r.intervalIdx, SR_INTERVALS.length-1)]}d &nbsp;·&nbsp;
            Revised ${r.revisionCount}× &nbsp;·&nbsp;
            First studied: ${niceDate(r.firstStudied)}
          </div>
        </div>
        <div class="rev-actions">
          ${badge}
          <button class="btn-sm" onclick="markRevised(${r.id})">✓ Revised</button>
          <button class="delete-btn" onclick="deleteRevision(${r.id})">✕</button>
        </div>
      </div>
    `;
  }).join('');
}

/* ─────────────────────────────────────────────────────────
   15. PROGRESS TAB
   ───────────────────────────────────────────────────────── */

function renderProgress() {
  // Totals
  const totalMins = studyLogs.reduce((s, l) => s + l.mins, 0);
  const weekMins  = last7Dates().reduce((s, d) => s + minsForDate(d), 0);
  const uniqueDays = new Set(studyLogs.map(l => l.date)).size;

  document.getElementById('p-total').textContent  = fmtHours(totalMins);
  document.getElementById('p-week').textContent   = fmtHours(weekMins);
  document.getElementById('p-streak').textContent = streak.current;
  document.getElementById('p-days').textContent   = uniqueDays;

  renderBarChart();
  renderSubjectBreakdown();
  renderStreakCalendar();
}

function renderBarChart() {
  const chart = document.getElementById('barChart');
  const dates = last7Dates();
  const maxMins = Math.max(...dates.map(d => minsForDate(d)), 60); // min scale 1h

  chart.innerHTML = dates.map(d => {
    const mins = minsForDate(d);
    const pct  = (mins / maxMins) * 100;
    return `
      <div class="bar-item">
        <div class="bar-val">${mins > 0 ? fmtMins(mins) : ''}</div>
        <div class="bar-outer">
          <div class="bar-fill" style="height:${pct}%"></div>
        </div>
        <div class="bar-label">${d === today() ? 'Today' : dayLabel(d)}</div>
      </div>
    `;
  }).join('');
}

function renderSubjectBreakdown() {
  const container = document.getElementById('subjectBreakdown');
  const subjectMap = {};

  studyLogs.forEach(l => {
    const key = l.subject || 'Unknown';
    subjectMap[key] = (subjectMap[key] || 0) + l.mins;
  });

  const sorted = Object.entries(subjectMap).sort((a, b) => b[1] - a[1]);
  const maxMins = sorted[0]?.[1] || 1;

  if (sorted.length === 0) {
    container.innerHTML = '<p class="empty-msg">No subjects logged yet.</p>';
    return;
  }

  container.innerHTML = sorted.map(([sub, mins]) => `
    <div class="sub-row">
      <div class="sub-name">${esc(sub)}</div>
      <div class="sub-bar-wrap">
        <div class="sub-bar-fill" style="width:${(mins/maxMins)*100}%"></div>
      </div>
      <div class="sub-time">${fmtHours(mins)}</div>
    </div>
  `).join('');
}

function renderStreakCalendar() {
  const cal = document.getElementById('streakCal');
  const days = [];
  // Last 35 days
  for (let i = 34; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push(d.toISOString().slice(0, 10));
  }

  const studiedDates = new Set(studyLogs.map(l => l.date));

  cal.innerHTML = days.map(d => {
    const isStudied = studiedDates.has(d) || completedDays.includes(d);
    const isToday   = d === today();
    const label     = new Date(d + 'T00:00:00').getDate();
    return `
      <div class="cal-day ${isStudied ? 'done-day' : ''} ${isToday ? 'today-day' : ''}" title="${d}">
        ${label}
      </div>
    `;
  }).join('');
}

/* ─────────────────────────────────────────────────────────
   16. STREAK SYSTEM
   ───────────────────────────────────────────────────────── */

function markDayComplete() {
  const t = today();
  if (completedDays.includes(t)) {
    showToast('✅ Today is already marked complete!');
    return;
  }

  completedDays.push(t);
  save(KEYS.completed, completedDays);

  // Update streak
  const yesterday = addDays(t, -1);
  if (streak.lastDate === yesterday || streak.lastDate === t) {
    if (streak.lastDate !== t) {
      streak.current++;
      streak.longest = Math.max(streak.longest, streak.current);
    }
  } else if (streak.lastDate !== t) {
    // Broken streak — reset
    streak.current = 1;
  }
  streak.lastDate = t;
  save(KEYS.streak, streak);

  playDing();
  showToast(`🔥 Day complete! Streak: ${streak.current} day${streak.current !== 1 ? 's' : ''}!`, 3500);
  renderOverview();
  renderProgress();
}

/* ─────────────────────────────────────────────────────────
   17. RESET DATA
   ───────────────────────────────────────────────────────── */

function confirmReset() {
  document.getElementById('confirmModal').classList.remove('hidden');
}

function closeModal() {
  document.getElementById('confirmModal').classList.add('hidden');
}

function resetAllData() {
  Object.values(KEYS).forEach(k => localStorage.removeItem(k));
  studyLogs     = [];
  tasks         = [];
  revisions     = [];
  streak        = { current: 0, longest: 0, lastDate: null };
  completedDays = [];
  lastQuoteIdx  = -1;

  closeModal();
  newQuote();
  renderAll();
  showToast('🗑 All data has been reset.', 3000);
}

/* ─────────────────────────────────────────────────────────
   18. UTILITY: HTML ESCAPE
   ───────────────────────────────────────────────────────── */

function esc(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* ─────────────────────────────────────────────────────────
   19. KEYBOARD SHORTCUTS
   ───────────────────────────────────────────────────────── */

document.addEventListener('keydown', e => {
  // Enter to submit forms
  if (e.key === 'Enter' && !e.shiftKey) {
    const focused = document.activeElement;
    if (focused && focused.id === 'taskInput') addTask();
    if (focused && focused.id === 'logSubject') addStudyLog();
    if (focused && focused.id === 'revTopic') addRevision();
  }
  // Escape closes modal
  if (e.key === 'Escape') closeModal();
});

/* ─────────────────────────────────────────────────────────
   20. CLOSE SIDEBAR ON OUTSIDE CLICK (mobile)
   ───────────────────────────────────────────────────────── */

document.addEventListener('click', e => {
  const sidebar = document.getElementById('sidebar');
  const hamburger = document.querySelector('.hamburger');
  if (
    sidebar.classList.contains('open') &&
    !sidebar.contains(e.target) &&
    e.target !== hamburger
  ) {
    sidebar.classList.remove('open');
  }
});

/* ─────────────────────────────────────────────────────────
   21. INITIAL STREAK CHECK ON LOAD
   ───────────────────────────────────────────────────────── */

(function checkStreakOnLoad() {
  // If user didn't log anything yesterday, check if streak should break
  if (!streak.lastDate) return;
  const yesterday = addDays(today(), -1);
  const twoDaysAgo = addDays(today(), -2);

  // Streak breaks if last activity was before yesterday
  if (streak.lastDate < twoDaysAgo) {
    streak.current = 0;
    save(KEYS.streak, streak);
  }
})();

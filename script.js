/* Study Space — Main Application Controller & Dashboard */
import {
  getState,
  saveState,
  subscribe,
  WEEKDAYS,
  getSubjectName,
  getSubjectColor,
  getTotalStudySeconds,
  computeStreaks,
  checkDeadlinesAndNotify,
  getAssignmentEffectiveStatus,
  getDailyQuote,
  getWeekStartKey
} from './js/storage.js';
import { hydrateIcons, icon } from './js/icons.js';
import {
  escapeHtml,
  todayKey,
  parseDateKey,
  addDays,
  formatDateLong,
  formatDateShort,
  formatTimeDisplay,
  formatDuration,
  initDialogHandlers,
  showToast
} from './js/ui.js';
import {
  destroyAllCharts,
  renderBarChart,
  renderLineChart,
  renderDoughnutChart
} from './js/charts.js';
import { initTimer } from './js/timer.js';
import {
  renderTimetable,
  renderStudyPlanner,
  cleanupAcademicView,
  openTimetableModal
} from './js/views-academic.js';
import {
  renderNotes,
  renderTodos,
  renderAssignments,
  renderLinks,
  cleanupProductivityView,
  openNoteModal,
  openTaskModal,
  openAssignmentModal
} from './js/views-productivity.js';
import {
  renderDiary,
  renderQuotes,
  renderReports,
  renderSettings,
  openDiaryModal
} from './js/views-personal.js';
import { renderProgress } from './js/views-progress.js';

const VIEW_TITLES = {
  dashboard: 'Dashboard',
  timetable: 'Timetable',
  planner: 'Study Planner',
  notes: 'Notes',
  todos: 'To-do List',
  assignments: 'Assignment Tracker',
  links: 'Important Links',
  diary: 'My Diary',
  quotes: 'Daily Quotes',
  progress: 'My Progress',
  reports: 'Reports',
  settings: 'Settings'
};

let currentView = 'dashboard';

/* Apply theme, accent, name initials, unread badge & streak in shell chrome */
function applyThemeAndChrome() {
  const state = getState();
  const root = document.documentElement;
  root.setAttribute('data-theme', state.settings.theme === 'dark' ? 'dark' : 'light');
  root.setAttribute('data-accent', state.settings.accent || 'lavender');

  const themeIcon = document.getElementById('theme-toggle-icon');
  if (themeIcon) themeIcon.innerHTML = icon(state.settings.theme === 'dark' ? 'sun' : 'moon', 18);

  const initialEl = document.getElementById('profile-initial');
  if (initialEl) initialEl.textContent = ((state.settings.displayName || 'S').trim()[0] || 'S').toUpperCase();

  const streakEl = document.getElementById('sidebar-streak-count');
  if (streakEl) streakEl.textContent = String(computeStreaks().currentStreak);

  renderNotificationCenter();
}

/* SPA Router */
function navigate(view, options = {}) {
  if (!VIEW_TITLES[view]) view = 'dashboard';
  currentView = view;
  destroyAllCharts();
  cleanupAcademicView();
  cleanupProductivityView();

  // Active states on sidebar & mobile bottom nav
  document.querySelectorAll('[data-nav]').forEach((el) => {
    if (el.classList.contains('nav-item') || el.classList.contains('mobile-nav-item')) {
      el.classList.toggle('active', el.dataset.nav === view);
    }
  });
  document.getElementById('topbar-breadcrumb').textContent = VIEW_TITLES[view];

  // Close mobile drawer & notification dropdown
  closeSidebarDrawer();
  const notifPanel = document.getElementById('notif-panel');
  if (notifPanel) notifPanel.hidden = true;

  const main = document.getElementById('main-content');
  if (view === 'dashboard') renderDashboard(main);
  else if (view === 'timetable') renderTimetable(main, navigate);
  else if (view === 'planner') renderStudyPlanner(main, navigate, options);
  else if (view === 'notes') renderNotes(main);
  else if (view === 'todos') renderTodos(main);
  else if (view === 'assignments') renderAssignments(main);
  else if (view === 'links') renderLinks(main);
  else if (view === 'diary') renderDiary(main);
  else if (view === 'quotes') renderQuotes(main);
  else if (view === 'progress') renderProgress(main);
  else if (view === 'reports') renderReports(main);
  else if (view === 'settings') renderSettings(main, applyThemeAndChrome);

  window.scrollTo({ top: 0, behavior: 'auto' });
  applyThemeAndChrome();
}

/* ==========================================================================
   MAIN DASHBOARD
   ========================================================================== */
function getGreeting() {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning';
  if (hr < 17) return 'Good afternoon';
  return 'Good evening';
}

/* Small handmade stationery doodles (used sparingly for warmth) */
const DOODLE_FLOWER = `<svg class="doodle-inline" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="2" fill="currentColor" fill-opacity="0.25"/><ellipse cx="12" cy="7.5" rx="2" ry="3"/><ellipse cx="12" cy="16.5" rx="2" ry="3"/><ellipse cx="7.5" cy="12" rx="3" ry="2"/><ellipse cx="16.5" cy="12" rx="3" ry="2"/></svg>`;
const DOODLE_STAR = `<svg class="doodle-inline" viewBox="0 0 24 24" width="14" height="14" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l2 6.5L20.5 12 14 14l-2 7-2-7-6.5-2L10 9.5z"/></svg>`;

function renderDashboard(container) {
  const state = getState();
  const today = todayKey();
  const todayDayName = WEEKDAYS[(new Date().getDay() + 6) % 7];
  const streaks = computeStreaks();

  const totalSec = getTotalStudySeconds();
  const todaySec = getTotalStudySeconds((s) => s.date === today);
  const completedTasks = state.tasks.filter((t) => t.completed).length;
  const pendingTasks = state.tasks.length - completedTasks;
  const upcomingAssignments = state.assignments.filter((a) => getAssignmentEffectiveStatus(a) !== 'Submitted').length;

  const dailyGoal = Number(state.settings.dailyGoalMinutes) || 120;
  const todayGoalPct = Math.min(100, Math.round((todaySec / 60 / Math.max(1, dailyGoal)) * 100));

  const weekStart = getWeekStartKey(today);
  const weekSec = getTotalStudySeconds((s) => s.date >= weekStart && s.date <= today);
  const weekGoal = Number(state.settings.weeklyGoalMinutes) || 840;
  const weekGoalPct = Math.min(100, Math.round((weekSec / 60 / Math.max(1, weekGoal)) * 100));

  const todayClasses = [...state.timetable]
    .filter((e) => e.day === todayDayName)
    .sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));

  const upcomingDeadlines = state.assignments
    .filter((a) => getAssignmentEffectiveStatus(a) !== 'Submitted')
    .sort((a, b) => (a.deadline || '9999').localeCompare(b.deadline || '9999'))
    .slice(0, 4);

  const recentNotes = [...state.notes]
    .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))
    .slice(0, 4);

  const recentTasks = [...state.tasks]
    .filter((t) => !t.completed)
    .sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'))
    .slice(0, 4);

  const dailyQuote = getDailyQuote();

  // Build 16-week (112 day) study consistency heatmap from real sessions
  const heatmapCells = [];
  for (let i = 111; i >= 0; i--) {
    const dk = addDays(today, -i);
    const mins = Math.round(getTotalStudySeconds((s) => s.date === dk) / 60);
    const lv = mins === 0 ? '' : mins < 30 ? 'lv-1' : mins < 60 ? 'lv-2' : mins < 120 ? 'lv-3' : 'lv-4';
    heatmapCells.push(`<span class="heatmap-cell ${lv}" title="${dk}: ${mins} min studied"></span>`);
  }

  const motMsg = todaySec > 0
    ? `You have focused for ${formatDuration(todaySec)} today — ${todayGoalPct}% of your daily goal.`
    : 'A fresh page awaits. Choose one focus block or check off a priority task to begin.';

  container.innerHTML = `
    <div class="view-enter">
      <!-- Personal Journal Welcome Spread -->
      <section class="journal-hero">
        <div>
          <div class="journal-date-note">${DOODLE_FLOWER}<span>${formatDateLong(today)}</span></div>
          <h1 class="journal-greeting">${getGreeting()}, ${escapeHtml(state.settings.displayName || 'Student')}</h1>
          <p class="journal-intro">${escapeHtml(motMsg)}</p>
          <div class="journal-quick-actions">
            <button type="button" class="btn btn-primary btn-sm" data-quick="timer">${icon('play', 14)} Start focus timer</button>
            <button type="button" class="btn btn-secondary btn-sm" data-quick="task">${icon('plus', 14)} New task</button>
            <button type="button" class="btn btn-secondary btn-sm" data-quick="note">${icon('plus', 14)} Write note</button>
            <button type="button" class="btn btn-secondary btn-sm" data-quick="assignment">${icon('plus', 14)} Assignment</button>
          </div>
        </div>
        <div class="polaroid-frame">
          <span class="washi-tape washi-peach"></span>
          <div class="polaroid-photo">
            <img src="/src/assets/images/welcome_desk_banner_1798106248448.jpg" alt="Sunlit minimalist student study desk with notebook and matcha" referrerpolicy="no-referrer" />
          </div>
          <div class="polaroid-caption">Your little space to plan, learn &amp; grow.</div>
        </div>
      </section>

      <!-- Study Summary Strip -->
      <section class="ledger-strip" aria-label="Productivity overview">
        <button type="button" class="ledger-cell" data-nav="progress">
          <span class="ledger-label">Total study hours</span>
          <span class="ledger-value">${(totalSec / 3600).toFixed(1)}h</span>
          <span class="ledger-note">${formatDuration(totalSec)} logged</span>
        </button>
        <button type="button" class="ledger-cell" data-nav="planner">
          <span class="ledger-label">Today's study time</span>
          <span class="ledger-value">${formatDuration(todaySec)}</span>
          <span class="ledger-note">${todayGoalPct}% of ${dailyGoal}m goal</span>
        </button>
        <button type="button" class="ledger-cell" data-nav="todos">
          <span class="ledger-label">Tasks completed</span>
          <span class="ledger-value">${completedTasks}</span>
          <span class="ledger-note">${state.tasks.length ? Math.round((completedTasks / state.tasks.length) * 100) : 0}% done</span>
        </button>
        <button type="button" class="ledger-cell" data-nav="todos">
          <span class="ledger-label">Pending tasks</span>
          <span class="ledger-value">${pendingTasks}</span>
          <span class="ledger-note">${state.tasks.filter((t) => !t.completed && t.dueDate && t.dueDate < today).length} overdue</span>
        </button>
        <button type="button" class="ledger-cell ledger-cell-row2" data-nav="assignments">
          <span class="ledger-label">Upcoming assignments</span>
          <span class="ledger-value">${upcomingAssignments}</span>
          <span class="ledger-note">${state.assignments.filter((a) => getAssignmentEffectiveStatus(a) === 'Submitted').length} submitted</span>
        </button>
        <button type="button" class="ledger-cell ledger-cell-row2" data-nav="progress">
          <span class="ledger-label">Current study streak</span>
          <span class="ledger-value">${streaks.currentStreak} days</span>
          <span class="ledger-note">${streaks.weeklyConsistency}% weekly rhythm</span>
        </button>
        <button type="button" class="ledger-cell ledger-cell-row2" data-nav="progress">
          <span class="ledger-label">Longest study streak</span>
          <span class="ledger-value">${streaks.longestStreak} days</span>
          <span class="ledger-note">${streaks.totalStudyDays} total study days</span>
        </button>
        <button type="button" class="ledger-cell ledger-cell-row2" data-nav="progress">
          <span class="ledger-label">Sessions completed</span>
          <span class="ledger-value">${state.studySessions.length}</span>
          <span class="ledger-note">View badges &amp; history</span>
        </button>
      </section>

      <!-- Asymmetric Journal Spread: Analytics + Pinned Quote & Goals -->
      <section class="dash-editorial-grid">
        <div class="paper-sheet">
          <div class="card-header">
            <div>
              <h2 class="card-title">My Study Activity</h2>
              <p class="card-subtitle">Hours studied over the last 7 days</p>
            </div>
            <button type="button" class="text-btn" data-nav="reports">Full report</button>
          </div>
          <div class="chart-box"><canvas id="dash-weekly-chart"></canvas></div>
        </div>

        <div style="display:flex;flex-direction:column;gap:22px;">
          <div class="pinned-note-card pinned-stitched">
            <span class="washi-tape washi-butter"></span>
            <div class="hand-note mb-2 flex-row" style="color:var(--text-muted);">${DOODLE_STAR}<span>Note for today · ${escapeHtml(dailyQuote.category)}</span></div>
            <p class="quote-widget-text">“${escapeHtml(dailyQuote.text)}”</p>
            <div class="flex-between mt-2">
              <span class="meta-text">— ${escapeHtml(dailyQuote.author || 'Anonymous')}</span>
              <button type="button" class="text-btn" data-nav="quotes">More quotes</button>
            </div>
          </div>

          <div class="paper-sheet">
            <div class="card-header">
              <h2 class="card-title">Study goals</h2>
              <button type="button" class="text-btn" data-nav="progress">My Progress</button>
            </div>
            <div class="goal-row">
              <div class="goal-row-head"><span>Daily target</span><span class="mono">${Math.round(todaySec / 60)} / ${dailyGoal}m</span></div>
              <div class="progress-track"><div class="progress-fill ${todayGoalPct >= 100 ? 'progress-fill-sage' : ''}" style="width:${todayGoalPct}%"></div></div>
            </div>
            <div class="goal-row">
              <div class="goal-row-head"><span>Weekly target</span><span class="mono">${Math.round(weekSec / 60)} / ${weekGoal}m</span></div>
              <div class="progress-track"><div class="progress-fill progress-fill-butter" style="width:${weekGoalPct}%"></div></div>
            </div>
          </div>
        </div>
      </section>

      <!-- Charts Row: Monthly & Subject Distribution -->
      <section class="dash-grid-2">
        <div class="paper-sheet">
          <div class="card-header">
            <div>
              <h2 class="card-title">Monthly study activity</h2>
              <p class="card-subtitle">Daily study trend across the past 30 days</p>
            </div>
          </div>
          <div class="chart-box"><canvas id="dash-monthly-chart"></canvas></div>
        </div>
        <div class="paper-sheet">
          <div class="card-header">
            <div>
              <h2 class="card-title">Subject-wise distribution</h2>
              <p class="card-subtitle">Time dedicated to each subject</p>
            </div>
            <button type="button" class="text-btn" data-go-subjects>Manage subjects</button>
          </div>
          <div class="chart-box"><canvas id="dash-subject-chart"></canvas></div>
        </div>
      </section>

      <!-- Consistency Heatmap + Productivity Overview -->
      <section class="dash-grid-2">
        <div class="paper-sheet dot-grid-surface">
          <div class="card-header">
            <div>
              <h2 class="card-title">Study consistency</h2>
              <p class="card-subtitle">16-week focus rhythm · ${streaks.monthlyActiveDays}/30 days this month</p>
            </div>
            <button type="button" class="text-btn" data-nav="progress">Monthly heatmap</button>
          </div>
          <div class="heatmap-wrap">
            <div class="heatmap-grid">${heatmapCells.join('')}</div>
          </div>
          <div class="heatmap-legend">
            <span>Less</span>
            <span class="heatmap-cell"></span>
            <span class="heatmap-cell lv-1"></span>
            <span class="heatmap-cell lv-2"></span>
            <span class="heatmap-cell lv-3"></span>
            <span class="heatmap-cell lv-4"></span>
            <span>More</span>
          </div>
        </div>
        <div class="paper-sheet">
          <div class="card-header">
            <div>
              <h2 class="card-title">Productivity overview</h2>
              <p class="card-subtitle">Tasks and assignments completion status</p>
            </div>
          </div>
          <div class="chart-box"><canvas id="dash-productivity-chart"></canvas></div>
        </div>
      </section>

      <!-- Dashboard Notebook Sheets (varied cozy paper surfaces) -->
      <section class="dash-widgets-grid">
        <div class="memo-sheet memo-blue">
          <div class="card-header">
            <h2 class="card-title">Upcoming Classes</h2>
            <button type="button" class="text-btn" data-nav="timetable">View all</button>
          </div>
          ${todayClasses.length ? `<div class="divider-list">${todayClasses.map((e) => `
            <div class="divider-row">
              <div>
                <div class="flex-row">
                  <span class="subject-dot" style="background:${escapeHtml(e.color || '#A98CD1')}"></span>
                  <strong>${escapeHtml(e.subjectName)}</strong>
                </div>
                <div class="meta-text mt-1">${escapeHtml(formatTimeDisplay(e.startTime))} – ${escapeHtml(formatTimeDisplay(e.endTime))}${e.room ? ' · ' + escapeHtml(e.room) : ''}</div>
              </div>
            </div>
          `).join('')}</div>` : `
            <p class="meta-text mb-2">No classes scheduled for ${todayDayName}.</p>
            <button type="button" class="btn btn-secondary btn-sm" id="dash-add-class">${icon('plus', 14)} Add class</button>
          `}
        </div>

        <div class="memo-sheet memo-rose">
          <div class="card-header">
            <h2 class="card-title">My Assignments</h2>
            <button type="button" class="text-btn" data-nav="assignments">Assignments</button>
          </div>
          ${upcomingDeadlines.length ? `<div class="divider-list">${upcomingDeadlines.map((a) => {
            const st = getAssignmentEffectiveStatus(a);
            return `
              <div class="divider-row">
                <div>
                  <strong>${escapeHtml(a.title)}</strong>
                  <div class="inline-meta mt-1">
                    <span>${escapeHtml(getSubjectName(a.subjectId))}</span>
                    <span class="sep">·</span>
                    <span class="${st === 'Overdue' ? 'state-label-danger' : ''}">${st === 'Overdue' ? 'Overdue · ' : ''}${formatDateShort(a.deadline)}</span>
                  </div>
                </div>
              </div>
            `;
          }).join('')}</div>` : `<p class="meta-text">No pending assignment deadlines.</p>`}
        </div>

        <div class="memo-sheet memo-ruled">
          <span class="washi-tape washi-butter"></span>
          <div class="card-header">
            <h2 class="card-title">Today's Tasks</h2>
            <button type="button" class="text-btn" data-nav="todos">To-do list</button>
          </div>
          ${recentTasks.length ? `<div class="divider-list">${recentTasks.map((t) => `
            <div class="divider-row">
              <div class="flex-row" style="min-width:0;">
                <button type="button" class="task-check" data-dash-check="${escapeHtml(t.id)}" aria-label="Complete task"></button>
                <div style="min-width:0;">
                  <div style="font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(t.title)}</div>
                  <div class="meta-text">${escapeHtml(t.priority)}${t.dueDate ? ' · Due ' + formatDateShort(t.dueDate) : ''}</div>
                </div>
              </div>
            </div>
          `).join('')}</div>` : `<p class="meta-text">All caught up! Add a new task anytime.</p>`}
        </div>
      </section>

      <section class="dash-grid-2">
        <div class="memo-sheet memo-beige">
          <div class="card-header">
            <h2 class="card-title">Recent Notes</h2>
            <button type="button" class="text-btn" data-nav="notes">Open notes</button>
          </div>
          ${recentNotes.length ? `<div class="divider-list">${recentNotes.map((n) => `
            <div class="divider-row">
              <div>
                <strong>${escapeHtml(n.title)}</strong>
                <div class="meta-text mt-1">${escapeHtml(getSubjectName(n.subjectId))} · Updated ${formatDateShort(n.updatedAt)}</div>
              </div>
            </div>
          `).join('')}</div>` : `
            <p class="meta-text mb-2">No notes written yet.</p>
            <button type="button" class="btn btn-secondary btn-sm" id="dash-add-note">${icon('plus', 14)} Write a note</button>
          `}
        </div>

        <div class="pinned-note-card pinned-sage">
          <span class="washi-tape washi-lavender"></span>
          <div class="flex-between">
            <span class="hand-note flex-row" style="font-size:21px;color:var(--text-primary);">${DOODLE_FLOWER}<span>My Study Journey</span></span>
            <button type="button" class="text-btn" data-nav="progress">Open My Progress</button>
          </div>
          <div class="divider-list mt-2">
            <div class="divider-row"><span>Current streak</span><strong class="mono">${streaks.currentStreak} days</strong></div>
            <div class="divider-row"><span>Longest streak</span><strong class="mono">${streaks.longestStreak} days</strong></div>
            <div class="divider-row"><span>Total study days</span><strong class="mono">${streaks.totalStudyDays} days</strong></div>
            <div class="divider-row"><span>Weekly consistency</span><strong class="mono">${streaks.weeklyConsistency}%</strong></div>
          </div>
        </div>
      </section>
    </div>
  `;

  // Wire navigation & quick actions
  container.querySelectorAll('[data-nav]').forEach((el) => {
    el.addEventListener('click', () => navigate(el.dataset.nav));
  });
  container.querySelector('[data-go-subjects]')?.addEventListener('click', () => navigate('planner', { tab: 'subjects' }));
  container.querySelector('[data-go-ach]')?.addEventListener('click', () => navigate('progress'));

  container.querySelectorAll('[data-quick]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const k = btn.dataset.quick;
      if (k === 'timer') navigate('planner', { tab: 'timer' });
      else if (k === 'task') openTaskModal(null, () => renderDashboard(container));
      else if (k === 'note') openNoteModal(null, () => renderDashboard(container));
      else if (k === 'assignment') openAssignmentModal(null, () => renderDashboard(container));
      else if (k === 'diary') openDiaryModal(null, todayKey(), () => renderDashboard(container));
    });
  });

  container.querySelector('#dash-add-class')?.addEventListener('click', () => openTimetableModal(null, () => renderDashboard(container)));
  container.querySelector('#dash-add-note')?.addEventListener('click', () => openNoteModal(null, () => renderDashboard(container)));

  container.querySelectorAll('[data-dash-check]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const t = state.tasks.find((x) => x.id === btn.dataset.dashCheck);
      if (!t) return;
      t.completed = true;
      t.completedAt = new Date().toISOString();
      saveState();
      showToast(`Completed "${t.title}".`, 'success');
      renderDashboard(container);
    });
  });

  // Render Dashboard Charts
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  renderBarChart('dash-weekly-chart', {
    labels: weekDays.map((dk) => parseDateKey(dk).toLocaleDateString(undefined, { weekday: 'short' })),
    values: weekDays.map((dk) => Number((getTotalStudySeconds((s) => s.date === dk) / 3600).toFixed(2)))
  });

  const monthDays = Array.from({ length: 30 }, (_, i) => addDays(today, i - 29));
  renderLineChart('dash-monthly-chart', {
    labels: monthDays.map((dk) => dk.slice(5)),
    values: monthDays.map((dk) => Number((getTotalStudySeconds((s) => s.date === dk) / 3600).toFixed(2)))
  });

  const subjTotals = {};
  state.studySessions.forEach((s) => {
    const k = s.subjectId || '__general';
    subjTotals[k] = (subjTotals[k] || 0) + s.durationSeconds;
  });
  const sEntries = Object.entries(subjTotals);
  renderDoughnutChart('dash-subject-chart', {
    labels: sEntries.map(([k]) => (k === '__general' ? 'General' : getSubjectName(k))),
    values: sEntries.map(([, sec]) => Number((sec / 3600).toFixed(2))),
    colors: sEntries.map(([k]) => (k === '__general' ? '#A98CD1' : getSubjectColor(k))),
    emptyLabel: 'Start studying to populate chart'
  });

  const asgDone = state.assignments.filter((a) => a.status === 'Submitted').length;
  const asgPending = state.assignments.length - asgDone;
  renderDoughnutChart('dash-productivity-chart', {
    labels: ['Tasks Completed', 'Tasks Pending', 'Assignments Submitted', 'Assignments Open'],
    values: [completedTasks, pendingTasks, asgDone, asgPending],
    colors: ['#88AB82', '#E8C5D0', '#7FAFD1', '#DCA27E'],
    emptyLabel: 'Add tasks or assignments to see stats',
    unit: ''
  });
}

/* ==========================================================================
   NOTIFICATION CENTER
   ========================================================================== */
function renderNotificationCenter() {
  const state = getState();
  const unread = state.notifications.filter((n) => !n.read).length;
  const badge = document.getElementById('notif-badge');
  const label = document.getElementById('notif-unread-label');
  const listEl = document.getElementById('notif-list');

  if (badge) {
    badge.hidden = unread === 0;
    badge.textContent = unread > 99 ? '99+' : String(unread);
  }
  if (label) label.textContent = `${unread} unread`;
  if (!listEl) return;

  if (!state.notifications.length) {
    listEl.innerHTML = `<div class="empty-state" style="padding:28px 16px;"><div class="meta-text">No notifications yet. Reminders and milestones will show up here.</div></div>`;
    return;
  }

  listEl.innerHTML = state.notifications.map((n) => `
    <div class="notif-item ${n.read ? '' : 'unread'}">
      <div class="notif-item-body">
        <div class="notif-item-title">${escapeHtml(n.title)}</div>
        <div class="notif-item-msg">${escapeHtml(n.message)}</div>
        <div class="meta-text mt-1">${formatDateShort(n.createdAt)}</div>
      </div>
      <div class="flex-row">
        ${!n.read ? `<button type="button" class="icon-btn" style="width:28px;height:28px;" data-notif-read="${escapeHtml(n.id)}" title="Mark as read">${icon('check', 14)}</button>` : ''}
        <button type="button" class="icon-btn" style="width:28px;height:28px;" data-notif-del="${escapeHtml(n.id)}" title="Delete">${icon('trash', 13)}</button>
      </div>
    </div>
  `).join('');

  listEl.querySelectorAll('[data-notif-read]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const item = state.notifications.find((x) => x.id === btn.dataset.notifRead);
      if (item) { item.read = true; saveState(); }
    });
  });
  listEl.querySelectorAll('[data-notif-del]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      state.notifications = state.notifications.filter((x) => x.id !== btn.dataset.notifDel);
      saveState();
    });
  });
}

/* ==========================================================================
   GLOBAL SEARCH
   ========================================================================== */
function openGlobalSearch() {
  const modal = document.getElementById('search-modal');
  const input = document.getElementById('global-search-input');
  modal.hidden = false;
  input.value = '';
  renderSearchResults('');
  setTimeout(() => input.focus(), 40);
}

function closeGlobalSearch() {
  document.getElementById('search-modal').hidden = true;
}

function renderSearchResults(query) {
  const container = document.getElementById('global-search-results');
  const q = query.trim().toLowerCase();
  const state = getState();

  const matches = (txt) => !q || String(txt || '').toLowerCase().includes(q);
  const groups = [
    {
      label: 'Notes',
      nav: 'notes',
      items: state.notes.filter((n) => matches(`${n.title} ${n.content} ${(n.tags || []).join(' ')}`)).slice(0, 5)
        .map((n) => ({ title: n.title, sub: `${getSubjectName(n.subjectId)} · ${n.category || 'Note'}` }))
    },
    {
      label: 'Tasks',
      nav: 'todos',
      items: state.tasks.filter((t) => matches(`${t.title} ${t.description} ${t.category}`)).slice(0, 5)
        .map((t) => ({ title: t.title, sub: `${t.completed ? 'Completed' : 'Pending'} · ${t.priority}${t.dueDate ? ' · Due ' + formatDateShort(t.dueDate) : ''}` }))
    },
    {
      label: 'Assignments',
      nav: 'assignments',
      items: state.assignments.filter((a) => matches(`${a.title} ${a.description}`)).slice(0, 5)
        .map((a) => ({ title: a.title, sub: `${getSubjectName(a.subjectId)} · ${getAssignmentEffectiveStatus(a)}` }))
    },
    {
      label: 'Important Links',
      nav: 'links',
      items: state.links.filter((l) => matches(`${l.title} ${l.url} ${l.description} ${l.category}`)).slice(0, 5)
        .map((l) => ({ title: l.title, sub: l.category }))
    },
    {
      label: 'Diary Entries',
      nav: 'diary',
      items: state.diary.filter((d) => matches(`${d.title} ${d.content} ${(d.tags || []).join(' ')}`)).slice(0, 5)
        .map((d) => ({ title: `${d.mood || ''} ${d.title}`, sub: formatDateShort(d.date) }))
    }
  ].filter((g) => g.items.length > 0);

  if (!groups.length) {
    container.innerHTML = `<div class="empty-state" style="padding:28px 16px;"><div class="meta-text">${q ? `No results found for "${escapeHtml(query)}".` : 'Start typing to search across notes, tasks, assignments, links, and diary.'}</div></div>`;
    return;
  }

  container.innerHTML = groups.map((g) => `
    <div class="search-group-title">${g.label}</div>
    ${g.items.map((item) => `
      <button type="button" class="search-result-item" data-search-go="${g.nav}">
        <strong style="font-size:14px;">${escapeHtml(item.title)}</strong>
        <span class="meta-text">${escapeHtml(item.sub)}</span>
      </button>
    `).join('')}
  `).join('');

  container.querySelectorAll('[data-search-go]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closeGlobalSearch();
      navigate(btn.dataset.searchGo);
    });
  });
}

/* Mobile Sidebar Drawer */
function openSidebarDrawer() {
  document.getElementById('sidebar').classList.add('open');
  document.getElementById('sidebar-backdrop').hidden = false;
}

function closeSidebarDrawer() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebar-backdrop').hidden = true;
}

/* ==========================================================================
   INITIALIZATION
   ========================================================================== */
function boot() {
  hydrateIcons(document);
  document.getElementById('mobile-menu-btn').innerHTML = icon('menu', 20);
  document.getElementById('sidebar-close-btn').innerHTML = icon('x', 18);
  document.getElementById('search-modal-close').innerHTML = icon('x', 18);

  initDialogHandlers();
  initTimer();
  checkDeadlinesAndNotify();
  subscribe(applyThemeAndChrome);

  // Global navigation links (sidebar, topbar, mobile bottom nav)
  document.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => navigate(btn.dataset.nav));
  });

  // Mobile drawer
  document.getElementById('mobile-menu-btn').addEventListener('click', openSidebarDrawer);
  document.getElementById('sidebar-close-btn').addEventListener('click', closeSidebarDrawer);
  document.getElementById('sidebar-backdrop').addEventListener('click', closeSidebarDrawer);

  // Theme toggle
  document.getElementById('theme-toggle-btn').addEventListener('click', () => {
    const state = getState();
    state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
    saveState();
    if (currentView === 'dashboard' || currentView === 'reports' || currentView === 'planner') {
      navigate(currentView);
    }
  });

  // Notification dropdown toggle
  const bellBtn = document.getElementById('notif-bell-btn');
  const notifPanel = document.getElementById('notif-panel');
  bellBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const opening = notifPanel.hidden;
    notifPanel.hidden = !opening;
    bellBtn.setAttribute('aria-expanded', String(opening));
    if (opening) renderNotificationCenter();
  });
  document.addEventListener('click', (e) => {
    if (!notifPanel.hidden && !notifPanel.contains(e.target) && !bellBtn.contains(e.target)) {
      notifPanel.hidden = true;
      bellBtn.setAttribute('aria-expanded', 'false');
    }
  });
  document.getElementById('notif-mark-all-btn').addEventListener('click', () => {
    const state = getState();
    state.notifications.forEach((n) => { n.read = true; });
    saveState();
  });
  document.getElementById('notif-clear-read-btn').addEventListener('click', () => {
    const state = getState();
    state.notifications = state.notifications.filter((n) => !n.read);
    saveState();
  });

  // Global search
  document.getElementById('global-search-btn').addEventListener('click', openGlobalSearch);
  document.getElementById('search-modal-close').addEventListener('click', closeGlobalSearch);
  document.getElementById('search-modal').addEventListener('click', (e) => {
    if (e.target.id === 'search-modal') closeGlobalSearch();
  });
  document.getElementById('global-search-input').addEventListener('input', (e) => renderSearchResults(e.target.value));
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openGlobalSearch();
    } else if (e.key === 'Escape' && !document.getElementById('search-modal').hidden) {
      closeGlobalSearch();
    }
  });

  // Periodically check deadlines every 5 minutes without creating duplicates
  setInterval(checkDeadlinesAndNotify, 5 * 60 * 1000);

  applyThemeAndChrome();
  navigate('dashboard');
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}

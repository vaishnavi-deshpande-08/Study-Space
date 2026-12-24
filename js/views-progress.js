/* My Progress & Achievements Module */
import {
  getState,
  ACHIEVEMENT_DEFINITIONS,
  getSubjectName,
  getSubjectColor,
  getTotalStudySeconds,
  computeStreaks,
  getAchievementMetrics,
  isValidStudySession,
  logStudySession,
  updateStudySession,
  deleteStudySession,
  getWeekStartKey
} from './storage.js';
import {
  escapeHtml,
  todayKey,
  parseDateKey,
  addDays,
  formatDateShort,
  formatDuration,
  emptyState,
  openModal,
  confirmDialog,
  showToast,
  triggerCelebration
} from './ui.js';
import { icon } from './icons.js';
import { renderBarChart } from './charts.js';

let heatmapCursor = todayKey();
let historySearch = '';
let historySubjectFilter = '';

/* Small custom wax-seal / botanical SVG emblem per badge category */
function badgeIllustration(badge) {
  if (badge.metric === 'longestStreak') {
    return `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>`;
  }
  if (badge.metric === 'hours') {
    return `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 1.5"/><path d="M9 2h6"/></svg>`;
  }
  if (badge.metric === 'bestWeekDays') {
    return `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l2.4 5.2L20 8l-4 3.9.9 5.6-4.9-2.7-4.9 2.7.9-5.6L4 8l5.6-.8L12 2z"/></svg>`;
  }
  return `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="9" r="5.5"/><path d="M8.5 14l-1.5 8 5-2.6 5 2.6-1.5-8"/></svg>`;
}

export function renderProgress(container) {
  const state = getState();
  const today = todayKey();
  const streaks = computeStreaks();
  const metrics = getAchievementMetrics();
  const totalSec = getTotalStudySeconds();
  const todaySec = getTotalStudySeconds((s) => s.date === today);
  const weekStart = getWeekStartKey(today);
  const weekSec = getTotalStudySeconds((s) => s.date >= weekStart && s.date <= today);

  const dailyGoal = Math.max(10, Number(state.settings.dailyGoalMinutes) || 120);
  const weeklyGoal = Math.max(30, Number(state.settings.weeklyGoalMinutes) || 840);
  const dailyMins = Math.round(todaySec / 60);
  const weeklyMins = Math.round(weekSec / 60);
  const dailyPct = Math.min(100, Math.round((dailyMins / dailyGoal) * 100));
  const weeklyPct = Math.min(100, Math.round((weeklyMins / weeklyGoal) * 100));

  const unlockedCount = ACHIEVEMENT_DEFINITIONS.filter((b) => Boolean(state.unlockedAchievements[b.id])).length;

  // Monthly Activity Heatmap
  const hmDate = parseDateKey(heatmapCursor) || new Date();
  const hmYear = hmDate.getFullYear();
  const hmMonth = hmDate.getMonth();
  const hmLabel = hmDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const daysInMonth = new Date(hmYear, hmMonth + 1, 0).getDate();
  const firstOffset = (new Date(hmYear, hmMonth, 1).getDay() + 6) % 7; // Mon start

  const dayTotals = {};
  state.studySessions.filter(isValidStudySession).forEach((s) => {
    dayTotals[s.date] = (dayTotals[s.date] || 0) + s.durationSeconds;
  });

  const hmCells = [];
  for (let p = 0; p < firstOffset; p++) {
    hmCells.push('<div class="mh-cell empty-pad" aria-hidden="true"></div>');
  }
  let monthActiveDays = 0;
  let monthTotalSec = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    const dk = `${hmYear}-${String(hmMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const sec = dayTotals[dk] || 0;
    const mins = Math.round(sec / 60);
    if (mins > 0) { monthActiveDays += 1; monthTotalSec += sec; }
    const lv = mins === 0 ? '' : mins < 30 ? 'lv-1' : mins < 60 ? 'lv-2' : mins < 120 ? 'lv-3' : 'lv-4';
    hmCells.push(`
      <div class="mh-cell ${lv} ${dk === today ? 'is-today' : ''}" title="${dk}: ${mins} min studied">
        <span class="mh-day">${d}</span>
        ${mins > 0 ? `<span class="mh-mins">${mins}m</span>` : ''}
      </div>
    `);
  }

  // Subject-wise progress
  const subjMap = {};
  state.studySessions.filter(isValidStudySession).forEach((s) => {
    const key = s.subjectId || '__general';
    if (!subjMap[key]) subjMap[key] = { sec: 0, count: 0 };
    subjMap[key].sec += s.durationSeconds;
    subjMap[key].count += 1;
  });
  const subjRows = Object.entries(subjMap).sort((a, b) => b[1].sec - a[1].sec);

  // Study history (searchable & filterable, editable & deletable)
  const q = historySearch.toLowerCase();
  const historyRows = [...state.studySessions]
    .filter((s) => !historySubjectFilter || s.subjectId === historySubjectFilter)
    .filter((s) => !q || `${getSubjectName(s.subjectId)} ${s.note || ''} ${s.date} ${s.mode}`.toLowerCase().includes(q))
    .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || ''));

  // Milestone timeline
  const earnedMilestones = ACHIEVEMENT_DEFINITIONS
    .filter((b) => state.unlockedAchievements[b.id])
    .map((b) => ({ ...b, unlockedAt: state.unlockedAchievements[b.id] }))
    .sort((a, b) => (b.unlockedAt || '').localeCompare(a.unlockedAt || ''));

  container.innerHTML = `
    <div class="view-enter">
      <!-- Scrapbook Progress Hero -->
      <section class="progress-hero">
        <img src="/src/assets/images/scrapbook_progress_banner_1798107564676.jpg" alt="Pressed lavender, wax seal, silk ribbons, and open cotton journal" referrerpolicy="no-referrer" />
        <div class="progress-hero-scrim">
          <div>
            <div class="hand-note" style="color:#f6e8b8;font-size:22px;">Habits &amp; milestones</div>
            <h1 class="page-title">My Progress</h1>
            <p class="page-subtitle" style="opacity:0.92;">Every badge, streak, and study day is calculated directly from your saved focus sessions.</p>
          </div>
          <div class="flex-row">
            <button type="button" class="btn btn-secondary btn-sm" id="prog-log-btn" style="background:#fffdf9;color:#2e2924;">${icon('plus', 15)} Log session</button>
          </div>
        </div>
      </section>

      <!-- Study Progress Summary Strip -->
      <section class="ledger-strip" aria-label="Streak and study totals">
        <div class="ledger-cell">
          <span class="ledger-label">Current study streak</span>
          <span class="ledger-value">${streaks.currentStreak} days</span>
          <span class="ledger-note">${streaks.currentStreak > 0 ? 'Keep your rhythm alive' : 'Complete a session to start'}</span>
        </div>
        <div class="ledger-cell">
          <span class="ledger-label">Longest study streak</span>
          <span class="ledger-value">${streaks.longestStreak} days</span>
          <span class="ledger-note">Best consecutive run</span>
        </div>
        <div class="ledger-cell">
          <span class="ledger-label">Total study days</span>
          <span class="ledger-value">${streaks.totalStudyDays}</span>
          <span class="ledger-note">Best week: ${streaks.bestWeekDays} / 7 days</span>
        </div>
        <div class="ledger-cell">
          <span class="ledger-label">Total study hours</span>
          <span class="ledger-value">${(totalSec / 3600).toFixed(1)}h</span>
          <span class="ledger-note">${metrics.sessions} sessions · ${unlockedCount}/${ACHIEVEMENT_DEFINITIONS.length} badges</span>
        </div>
      </section>

      <!-- Goals + Milestone Celebration Card -->
      <section class="dash-grid-2">
        <div class="paper-sheet">
          <span class="washi-tape washi-butter"></span>
          <div class="card-header">
            <div>
              <h2 class="card-title">Daily &amp; weekly study goals</h2>
              <p class="card-subtitle">Break time is never counted toward your study totals</p>
            </div>
          </div>
          <div class="goal-row">
            <div class="goal-row-head">
              <span>Daily goal ${dailyPct >= 100 ? '· Goal reached' : ''}</span>
              <span class="mono">${dailyMins} / ${dailyGoal} min (${dailyPct}%)</span>
            </div>
            <div class="progress-track"><div class="progress-fill ${dailyPct >= 100 ? 'progress-fill-sage' : ''}" style="width:${dailyPct}%"></div></div>
          </div>
          <div class="goal-row">
            <div class="goal-row-head">
              <span>Weekly goal ${weeklyPct >= 100 ? '· Goal reached' : ''}</span>
              <span class="mono">${weeklyMins} / ${weeklyGoal} min (${weeklyPct}%)</span>
            </div>
            <div class="progress-track"><div class="progress-fill progress-fill-butter" style="width:${weeklyPct}%"></div></div>
          </div>
          ${dailyPct >= 100 || weeklyPct >= 100
            ? `<div class="mt-2 flex-between"><span class="hand-note" style="color:var(--state-success);font-size:21px;">Wonderful consistency today.</span><button type="button" class="text-btn" id="celebrate-again-btn">Celebrate</button></div>`
            : `<p class="meta-text mt-2">${Math.max(0, dailyGoal - dailyMins)} minutes left to reach today's target.</p>`
          }
        </div>

        <div class="paper-sheet">
          <span class="washi-tape washi-sage"></span>
          <div class="card-header">
            <div>
              <h2 class="card-title">Weekly consistency chart</h2>
              <p class="card-subtitle">${streaks.weeklyActiveDays} of 7 active days in the past week (${streaks.weeklyConsistency}%)</p>
            </div>
          </div>
          <div class="chart-box" style="height:210px;"><canvas id="prog-weekly-chart"></canvas></div>
        </div>
      </section>

      <!-- Monthly Study Activity Heatmap -->
      <section class="paper-sheet dot-grid-surface mb-3">
        <div class="calendar-toolbar">
          <div>
            <h2 class="card-title">Monthly study activity heatmap</h2>
            <p class="card-subtitle">${monthActiveDays} active ${monthActiveDays === 1 ? 'day' : 'days'} · ${formatDuration(monthTotalSec)} in ${escapeHtml(hmLabel)}</p>
          </div>
          <div class="flex-row">
            <button type="button" class="icon-btn" id="hm-prev" aria-label="Previous month">${icon('chevron-left', 18)}</button>
            <strong style="font-family:var(--font-display);font-size:17px;min-width:130px;text-align:center;">${escapeHtml(hmLabel)}</strong>
            <button type="button" class="icon-btn" id="hm-next" aria-label="Next month">${icon('chevron-right', 18)}</button>
          </div>
        </div>
        <div class="calendar-weekdays">
          ${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((w) => `<div class="calendar-weekday">${w}</div>`).join('')}
        </div>
        <div class="month-heatmap-grid">${hmCells.join('')}</div>
        <div class="heatmap-legend">
          <span>Rest</span>
          <span class="heatmap-cell"></span>
          <span class="heatmap-cell lv-1"></span>
          <span class="heatmap-cell lv-2"></span>
          <span class="heatmap-cell lv-3"></span>
          <span class="heatmap-cell lv-4"></span>
          <span>2h+ focus</span>
        </div>
      </section>

      <!-- Achievement Badges -->
      <section class="mb-3">
        <div class="flex-between mb-2">
          <div>
            <div class="hand-note" style="color:var(--accent);">Wax seal collection</div>
            <h2 class="card-title" style="font-size:24px;">Achievement badges</h2>
          </div>
          <span class="meta-text tabular">${unlockedCount} of ${ACHIEVEMENT_DEFINITIONS.length} unlocked</span>
        </div>
        <div class="badges-grid">
          ${ACHIEVEMENT_DEFINITIONS.map((b) => {
            const currentVal = Number(metrics[b.metric] || 0);
            const pct = Math.min(100, Math.round((currentVal / b.target) * 100));
            const unlockedAt = state.unlockedAchievements[b.id];
            const progressText = b.metric === 'hours'
              ? `${currentVal.toFixed(1)} / ${b.target} h`
              : `${Math.floor(currentVal)} / ${b.target}`;
            return `
              <article class="badge-card ${unlockedAt ? 'unlocked' : ''}">
                <div class="flex-between">
                  <div class="badge-emblem">${badgeIllustration(b)}</div>
                  ${unlockedAt ? `<span class="badge-stamp">Earned</span>` : `<span class="meta-text mono">${pct}%</span>`}
                </div>
                <strong style="font-family:var(--font-display);font-size:17px;">${escapeHtml(b.title)}</strong>
                <p class="meta-text">${escapeHtml(b.desc)}</p>
                <div class="progress-track" style="height:6px;margin-top:auto;">
                  <div class="progress-fill ${unlockedAt ? 'progress-fill-sage' : ''}" style="width:${pct}%"></div>
                </div>
                <div class="flex-between meta-text">
                  <span class="mono">${progressText}</span>
                  <span>${unlockedAt ? formatDateShort(unlockedAt) : 'In progress'}</span>
                </div>
              </article>
            `;
          }).join('')}
        </div>
      </section>

      <!-- Subject-wise Progress + Milestone History -->
      <section class="dash-grid-2">
        <div class="paper-sheet">
          <div class="card-header">
            <div>
              <h2 class="card-title">Subject-wise progress</h2>
              <p class="card-subtitle">Share of total focused hours per subject</p>
            </div>
          </div>
          ${subjRows.length ? subjRows.map(([k, val]) => {
            const pct = totalSec > 0 ? Math.round((val.sec / totalSec) * 100) : 0;
            const color = k === '__general' ? '#A98CD1' : getSubjectColor(k);
            return `
              <div class="goal-row">
                <div class="goal-row-head">
                  <span class="flex-row">
                    <span class="subject-dot" style="background:${escapeHtml(color)}"></span>
                    <strong>${escapeHtml(k === '__general' ? 'General' : getSubjectName(k))}</strong>
                    <span class="meta-text">(${val.count} ${val.count === 1 ? 'session' : 'sessions'})</span>
                  </span>
                  <span class="mono">${formatDuration(val.sec)} · ${pct}%</span>
                </div>
                <div class="progress-track"><div class="progress-fill" style="width:${pct}%;background:${escapeHtml(color)}"></div></div>
              </div>
            `;
          }).join('') : `<p class="meta-text">Log study sessions to track progress across each subject.</p>`}
        </div>

        <div class="paper-sheet">
          <div class="card-header">
            <div>
              <h2 class="card-title">Milestone celebrations</h2>
              <p class="card-subtitle">Timeline of unlocked achievements</p>
            </div>
          </div>
          ${earnedMilestones.length ? `<div class="divider-list">${earnedMilestones.map((m) => `
            <div class="divider-row">
              <div class="flex-row">
                <span class="badge-emblem" style="width:34px;height:34px;">${icon(m.icon, 16)}</span>
                <div>
                  <strong>${escapeHtml(m.title)}</strong>
                  <div class="meta-text">Unlocked ${formatDateShort(m.unlockedAt)}</div>
                </div>
              </div>
              <button type="button" class="text-btn" data-replay-celebrate>Celebrate</button>
            </div>
          `).join('')}</div>` : `<p class="meta-text">Your unlocked achievements and celebration dates will be recorded here as you build momentum.</p>`}
        </div>
      </section>

      <!-- Full Study History Ledger (Add, Edit & Delete -> live recalculation) -->
      <section class="paper-sheet" style="padding:0;overflow:hidden;">
        <div style="padding:20px 24px 14px;border-bottom:1px solid var(--border-subtle);" class="flex-between">
          <div>
            <h2 class="card-title">Study history</h2>
            <p class="card-subtitle">Editing or deleting a session immediately recalculates streaks and achievements.</p>
          </div>
          <div class="flex-row" style="flex-wrap:wrap;">
            <input type="search" id="hist-search" class="input" style="max-width:200px;min-height:36px;" placeholder="Search history..." value="${escapeHtml(historySearch)}" />
            <select id="hist-subj" class="select" style="max-width:170px;min-height:36px;">
              <option value="">All subjects</option>
              ${state.subjects.map((s) => `<option value="${escapeHtml(s.id)}" ${historySubjectFilter === s.id ? 'selected' : ''}>${escapeHtml(s.name)}</option>`).join('')}
            </select>
          </div>
        </div>
        ${historyRows.length ? `
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Subject</th>
                  <th>Mode</th>
                  <th>Time</th>
                  <th>Duration</th>
                  <th>Note</th>
                  <th style="text-align:right;">Actions</th>
                </tr>
              </thead>
              <tbody>
                ${historyRows.map((s) => `
                  <tr>
                    <td class="mono">${formatDateShort(s.date)}</td>
                    <td>
                      <span class="subject-dot" style="background:${escapeHtml(getSubjectColor(s.subjectId))};margin-right:6px;"></span>
                      ${escapeHtml(getSubjectName(s.subjectId))}
                    </td>
                    <td>${escapeHtml(s.mode || 'manual')}</td>
                    <td class="mono">${s.startTime ? escapeHtml(s.startTime) + (s.endTime ? '–' + escapeHtml(s.endTime) : '') : '—'}</td>
                    <td class="mono"><strong>${formatDuration(s.durationSeconds)}</strong></td>
                    <td class="meta-text" style="max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(s.note || '—')}</td>
                    <td style="text-align:right;white-space:nowrap;">
                      <button type="button" class="icon-btn" data-edit-hist="${escapeHtml(s.id)}" aria-label="Edit session">${icon('edit', 15)}</button>
                      <button type="button" class="icon-btn" data-del-hist="${escapeHtml(s.id)}" aria-label="Delete session">${icon('trash', 15)}</button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        ` : emptyState({
          iconName: 'timer',
          title: 'No study sessions recorded yet',
          description: 'Start the focus timer or log a completed study session to begin tracking your streak.'
        })}
      </section>
    </div>
  `;

  // Weekly consistency chart (last 7 days hours)
  const wkDays = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  renderBarChart('prog-weekly-chart', {
    labels: wkDays.map((dk) => parseDateKey(dk).toLocaleDateString(undefined, { weekday: 'short' })),
    values: wkDays.map((dk) => Number((getTotalStudySeconds((s) => s.date === dk) / 3600).toFixed(2)))
  });

  // Wire controls
  container.querySelector('#hm-prev').addEventListener('click', () => {
    heatmapCursor = todayKey(new Date(hmYear, hmMonth - 1, 1));
    renderProgress(container);
  });
  container.querySelector('#hm-next').addEventListener('click', () => {
    heatmapCursor = todayKey(new Date(hmYear, hmMonth + 1, 1));
    renderProgress(container);
  });

  container.querySelector('#prog-log-btn').addEventListener('click', () => openSessionEditorModal(null, () => renderProgress(container)));
  container.querySelector('#celebrate-again-btn')?.addEventListener('click', () => {
    triggerCelebration();
    showToast('Goal reached — keep going!', 'success');
  });
  container.querySelectorAll('[data-replay-celebrate]').forEach((btn) => {
    btn.addEventListener('click', () => triggerCelebration());
  });

  container.querySelector('#hist-subj').addEventListener('change', (e) => {
    historySubjectFilter = e.target.value;
    renderProgress(container);
  });
  container.querySelector('#hist-search').addEventListener('input', (e) => {
    historySearch = e.target.value;
    renderProgress(container);
    const next = container.querySelector('#hist-search');
    if (next) { next.focus(); next.setSelectionRange(historySearch.length, historySearch.length); }
  });

  container.querySelectorAll('[data-edit-hist]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const s = state.studySessions.find((x) => x.id === btn.dataset.editHist);
      if (s) openSessionEditorModal(s, () => renderProgress(container));
    });
  });

  container.querySelectorAll('[data-del-hist]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: 'Delete study session',
        message: 'Deleting this session will immediately recalculate your streaks and unlocked achievements.',
        confirmText: 'Delete'
      });
      if (!ok) return;
      deleteStudySession(btn.dataset.delHist);
      showToast('Session removed and progress recalculated.', 'info');
      renderProgress(container);
    });
  });
}

function openSessionEditorModal(existing, onSaved) {
  const state = getState();
  const defaultMinutes = existing ? Math.max(1, Math.round(existing.durationSeconds / 60)) : 45;
  openModal({
    title: existing ? 'Edit study session' : 'Log study session',
    bodyHtml: `
      <form id="prog-sess-form">
        <div class="form-grid">
          <div class="form-field form-field-full">
            <label class="form-label" for="ps-subject">Subject</label>
            <select id="ps-subject" class="select">
              <option value="">General</option>
              ${state.subjects.map((s) => `<option value="${escapeHtml(s.id)}" ${existing?.subjectId === s.id ? 'selected' : ''}>${escapeHtml(s.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-field">
            <label class="form-label" for="ps-date">Date</label>
            <input type="date" id="ps-date" class="input mono" value="${escapeHtml(existing?.date || todayKey())}" required />
          </div>
          <div class="form-field">
            <label class="form-label" for="ps-mins">Duration (minutes)</label>
            <input type="number" id="ps-mins" class="input mono" min="1" max="720" value="${defaultMinutes}" required />
          </div>
          <div class="form-field">
            <label class="form-label" for="ps-start">Start time</label>
            <input type="time" id="ps-start" class="input mono" value="${escapeHtml(existing?.startTime || '')}" />
          </div>
          <div class="form-field">
            <label class="form-label" for="ps-end">End time</label>
            <input type="time" id="ps-end" class="input mono" value="${escapeHtml(existing?.endTime || '')}" />
          </div>
          <div class="form-field form-field-full">
            <label class="form-label" for="ps-note">Note (optional)</label>
            <input id="ps-note" class="input" value="${escapeHtml(existing?.note || '')}" placeholder="Chapters or topics studied..." />
          </div>
        </div>
        <div id="ps-err" class="form-error mt-1"></div>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" id="ps-cancel">Cancel</button>
          <button type="submit" class="btn btn-primary">${existing ? 'Save & recalculate' : 'Log session'}</button>
        </div>
      </form>
    `,
    onMount: (el, close) => {
      el.querySelector('#ps-cancel').addEventListener('click', close);
      el.querySelector('#prog-sess-form').addEventListener('submit', (ev) => {
        ev.preventDefault();
        const mins = Number(el.querySelector('#ps-mins').value);
        const date = el.querySelector('#ps-date').value || todayKey();
        if (!mins || mins < 1) {
          el.querySelector('#ps-err').textContent = 'Enter a valid duration in minutes.';
          return;
        }
        const patch = {
          subjectId: el.querySelector('#ps-subject').value,
          date,
          startTime: el.querySelector('#ps-start').value,
          endTime: el.querySelector('#ps-end').value,
          durationSeconds: Math.round(mins * 60),
          note: el.querySelector('#ps-note').value.trim()
        };
        const res = existing
          ? updateStudySession(existing.id, patch)
          : logStudySession({ ...patch, mode: 'manual' });
        close();
        showToast(existing ? 'Session updated & streaks recalculated.' : `Logged ${mins} min study session.`, 'success');
        if (res.newlyUnlocked.length) {
          triggerCelebration();
          showToast(`Achievement unlocked: ${res.newlyUnlocked.join(', ')}`, 'success');
        }
        onSaved();
      });
    }
  });
}

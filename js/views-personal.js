/* Personal & Insight Modules: My Diary, Daily Quotes, Reports & Analytics, Settings & Data Management */
import {
  getState,
  saveState,
  replaceAllState,
  resetAllState,
  createId,
  QUOTE_CATEGORIES,
  ACHIEVEMENT_DEFINITIONS,
  getSubjectName,
  getSubjectColor,
  getTotalStudySeconds,
  computeStreaks,
  getDailyQuote,
  getWeekStartKey,
  resetDemoData,
  clearDemoData,
  getDemoRecordCounts
} from './storage.js';
import {
  exportIndexedData,
  importIndexedData,
  clearAllIndexedFiles
} from './db.js';
import {
  escapeHtml,
  todayKey,
  parseDateKey,
  addDays,
  formatDateShort,
  formatDateLong,
  formatDuration,
  emptyState,
  openModal,
  confirmDialog,
  showToast
} from './ui.js';
import { icon } from './icons.js';
import {
  renderBarChart,
  renderLineChart,
  renderDoughnutChart,
  renderComparisonBarChart
} from './charts.js';
import { syncPomodoroDefaultsIfIdle } from './timer.js';

const DIARY_MOODS = ['😊', '😌', '🎯', '🥰', '😴', '😔', '😤', '✨'];
const DIARY_TAGS = ['Personal', 'College', 'Goals', 'Memories'];

const ACCENT_PRESETS = [
  { id: 'lavender', name: 'Lavender', color: '#A98CD1' },
  { id: 'pink', name: 'Dusty Pink', color: '#D494A8' },
  { id: 'blue', name: 'Pastel Blue', color: '#7FAFD1' },
  { id: 'sage', name: 'Sage Green', color: '#88AB82' },
  { id: 'peach', name: 'Soft Peach', color: '#DCA27E' }
];

let diarySearch = '';
let diaryTagFilter = '';
let diaryDateFilter = '';
let diaryCalCursor = todayKey();

let quoteCategoryFilter = 'All';
let quoteFavoritesOnly = false;
let activeQuoteIndex = 0;

let reportPeriod = 'weekly'; // 'daily' | 'weekly' | 'monthly' | 'yearly'

/* ==========================================================================
   MY DIARY — Warm Personal Journal
   ========================================================================== */
export function renderDiary(container) {
  const state = getState();
  const q = diarySearch.toLowerCase();
  const entries = [...state.diary]
    .filter((d) => !diaryTagFilter || (d.tags || []).includes(diaryTagFilter))
    .filter((d) => !diaryDateFilter || d.date === diaryDateFilter)
    .filter((d) => !q || `${d.title} ${d.content} ${(d.tags || []).join(' ')}`.toLowerCase().includes(q))
    .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || ''));

  const diaryDates = new Set(state.diary.map((d) => d.date));
  const curDt = parseDateKey(diaryCalCursor) || new Date();
  const yr = curDt.getFullYear();
  const mo = curDt.getMonth();
  const first = new Date(yr, mo, 1);
  const startOffset = (first.getDay() + 6) % 7;
  const gridStart = new Date(yr, mo, 1 - startOffset);

  const calCells = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
    const dk = todayKey(d);
    const hasEntry = diaryDates.has(dk);
    const inMonth = d.getMonth() === mo;
    const active = diaryDateFilter === dk;
    calCells.push(`
      <button type="button" class="cal-cell ${inMonth ? '' : 'is-other-month'} ${active ? 'is-selected' : ''} ${hasEntry ? 'is-today' : ''}"
        style="min-height:38px;padding:4px;align-items:center;justify-content:center;"
        data-diary-date="${dk}" title="${hasEntry ? 'Has diary entry' : dk}">
        <span class="cal-day-num" style="font-size:11.5px;">${d.getDate()}</span>
      </button>
    `);
  }

  container.innerHTML = `
    <div class="view-enter">
      <div class="diary-hero">
        <img src="/src/assets/images/diary_cover_banner_1798106251917.jpg" alt="Open linen journal in soft sunlight" referrerpolicy="no-referrer" />
        <div class="diary-hero-scrim">
          <div>
            <div class="hand-note" style="color:#f6e8b8;font-size:22px;">Personal scrapbook</div>
            <h1 class="page-title">My Diary</h1>
            <p class="page-subtitle" style="opacity:0.9;">A quiet space for reflections, college memories, daily moods, and personal goals.</p>
          </div>
          <button type="button" class="btn btn-primary" id="diary-add-btn" style="background:#fffaf4;color:#2d2a26;">${icon('plus', 16)} Write entry</button>
        </div>
      </div>

      <div class="diary-layout">
        <div>
          <div class="toolbar-row">
            <div class="toolbar-filters" style="flex:1;">
              <input type="search" id="diary-search" class="input" style="max-width:250px;" placeholder="Search diary entries..." value="${escapeHtml(diarySearch)}" />
              <select id="diary-tag-filter" class="select" style="max-width:150px;">
                <option value="">All tags</option>
                ${DIARY_TAGS.map((t) => `<option value="${t}" ${diaryTagFilter === t ? 'selected' : ''}>${t}</option>`).join('')}
              </select>
              ${diaryDateFilter ? `<button type="button" class="btn btn-secondary btn-sm" id="diary-clear-date">${formatDateShort(diaryDateFilter)} ${icon('x', 13)}</button>` : ''}
            </div>
            <span class="meta-text tabular">${entries.length} ${entries.length === 1 ? 'entry' : 'entries'}</span>
          </div>

          ${entries.length ? entries.map((d, idx) => `
            <article class="diary-entry-card">
              <span class="washi-tape ${['washi-peach', 'washi-sage', 'washi-lavender', 'washi-butter'][idx % 4]}"></span>
              <div class="flex-between">
                <div class="inline-meta">
                  <span style="font-size:18px;margin-right:6px;">${escapeHtml(d.mood || '😌')}</span>
                  <strong class="hand-note" style="font-size:21px;color:var(--text-primary);">${formatDateLong(d.date)}</strong>
                  ${(d.tags && d.tags.length) ? `<span class="sep">·</span><span>${d.tags.map(escapeHtml).join(', ')}</span>` : ''}
                </div>
                <div class="flex-row">
                  <button type="button" class="icon-btn" data-edit-diary="${escapeHtml(d.id)}" aria-label="Edit entry">${icon('edit', 15)}</button>
                  <button type="button" class="icon-btn" data-del-diary="${escapeHtml(d.id)}" aria-label="Delete entry">${icon('trash', 15)}</button>
                </div>
              </div>
              <h3 class="card-title mt-2" style="font-size:21px;">${escapeHtml(d.title)}</h3>
              <p class="diary-entry-content">${escapeHtml(d.content)}</p>
            </article>
          `).join('') : `<div class="diary-entry-card">${emptyState({
            iconName: 'book-open',
            title: 'Your journal is waiting',
            description: 'Capture a thought from today, a small win, or a goal you want to remember.',
            actionHtml: `<button type="button" class="btn btn-primary" id="diary-empty-add">${icon('plus', 16)} Write first entry</button>`
          })}</div>`}
        </div>

        <aside class="card" style="background:var(--diary-surface);border-color:var(--diary-border);">
          <div class="flex-between mb-2">
            <button type="button" class="icon-btn" id="dcal-prev" aria-label="Previous month">${icon('chevron-left', 16)}</button>
            <strong style="font-family:var(--font-display);font-size:16px;">${curDt.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</strong>
            <button type="button" class="icon-btn" id="dcal-next" aria-label="Next month">${icon('chevron-right', 16)}</button>
          </div>
          <div class="calendar-weekdays">
            ${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((w) => `<div class="calendar-weekday" style="font-size:11px;">${w}</div>`).join('')}
          </div>
          <div class="calendar-grid" style="gap:4px;">${calCells.join('')}</div>
          <div class="meta-text mt-2">Highlighted dates have saved entries. Click a date to filter.</div>
        </aside>
      </div>
    </div>
  `;

  const openCreate = () => openDiaryModal(null, diaryDateFilter || todayKey(), () => renderDiary(container));
  container.querySelector('#diary-add-btn')?.addEventListener('click', openCreate);
  container.querySelector('#diary-empty-add')?.addEventListener('click', openCreate);
  container.querySelector('#diary-clear-date')?.addEventListener('click', () => { diaryDateFilter = ''; renderDiary(container); });

  container.querySelector('#diary-search').addEventListener('input', (e) => {
    diarySearch = e.target.value;
    renderDiary(container);
    const next = container.querySelector('#diary-search');
    if (next) { next.focus(); next.setSelectionRange(diarySearch.length, diarySearch.length); }
  });
  container.querySelector('#diary-tag-filter').addEventListener('change', (e) => { diaryTagFilter = e.target.value; renderDiary(container); });

  container.querySelector('#dcal-prev').addEventListener('click', () => {
    diaryCalCursor = todayKey(new Date(yr, mo - 1, 1));
    renderDiary(container);
  });
  container.querySelector('#dcal-next').addEventListener('click', () => {
    diaryCalCursor = todayKey(new Date(yr, mo + 1, 1));
    renderDiary(container);
  });
  container.querySelectorAll('[data-diary-date]').forEach((btn) => {
    btn.addEventListener('click', () => {
      diaryDateFilter = diaryDateFilter === btn.dataset.diaryDate ? '' : btn.dataset.diaryDate;
      renderDiary(container);
    });
  });

  container.querySelectorAll('[data-edit-diary]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const entry = state.diary.find((x) => x.id === btn.dataset.editDiary);
      if (entry) openDiaryModal(entry, entry.date, () => renderDiary(container));
    });
  });
  container.querySelectorAll('[data-del-diary]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ok = await confirmDialog({ title: 'Delete diary entry', message: 'Permanently delete this entry?', confirmText: 'Delete' });
      if (!ok) return;
      state.diary = state.diary.filter((x) => x.id !== btn.dataset.delDiary);
      saveState();
      showToast('Diary entry deleted.', 'info');
      renderDiary(container);
    });
  });
}

export function openDiaryModal(existing, defaultDate, onSaved) {
  const state = getState();
  let mood = existing?.mood || '😌';
  const selectedTags = new Set(existing?.tags || ['Personal']);

  openModal({
    title: existing ? 'Edit diary entry' : 'New diary entry',
    large: true,
    bodyHtml: `
      <form id="diary-form">
        <div class="form-grid">
          <div class="form-field">
            <label class="form-label" for="dy-title">Entry title</label>
            <input id="dy-title" class="input" value="${escapeHtml(existing?.title || '')}" placeholder="Give today a heading..." required />
          </div>
          <div class="form-field">
            <label class="form-label" for="dy-date">Date</label>
            <input type="date" id="dy-date" class="input mono" value="${escapeHtml(existing?.date || defaultDate || todayKey())}" required />
          </div>
          <div class="form-field form-field-full">
            <label class="form-label">Mood</label>
            <div class="mood-picker">
              ${DIARY_MOODS.map((m) => `<button type="button" class="mood-btn ${m === mood ? 'selected' : ''}" data-mood="${m}">${m}</button>`).join('')}
            </div>
          </div>
          <div class="form-field form-field-full">
            <label class="form-label">Tags</label>
            <div class="flex-row" style="flex-wrap:wrap;">
              ${DIARY_TAGS.map((t) => `<button type="button" class="segmented-btn ${selectedTags.has(t) ? 'active' : ''}" style="border:1px solid var(--border-subtle);" data-dy-tag="${t}">${t}</button>`).join('')}
            </div>
          </div>
          <div class="form-field form-field-full">
            <label class="form-label" for="dy-content">Write freely</label>
            <textarea id="dy-content" class="textarea" style="min-height:220px;" placeholder="How was your day? What are you grateful for?" required>${escapeHtml(existing?.content || '')}</textarea>
          </div>
        </div>
        <div id="dy-err" class="form-error mt-1"></div>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" id="dy-cancel">Cancel</button>
          <button type="submit" class="btn btn-primary">${existing ? 'Save entry' : 'Save to diary'}</button>
        </div>
      </form>
    `,
    onMount: (el, close) => {
      el.querySelectorAll('[data-mood]').forEach((btn) => {
        btn.addEventListener('click', () => {
          mood = btn.dataset.mood;
          el.querySelectorAll('[data-mood]').forEach((x) => x.classList.toggle('selected', x === btn));
        });
      });
      el.querySelectorAll('[data-dy-tag]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const t = btn.dataset.dyTag;
          if (selectedTags.has(t)) selectedTags.delete(t);
          else selectedTags.add(t);
          btn.classList.toggle('active', selectedTags.has(t));
        });
      });
      el.querySelector('#dy-cancel').addEventListener('click', close);
      el.querySelector('#diary-form').addEventListener('submit', (ev) => {
        ev.preventDefault();
        const title = el.querySelector('#dy-title').value.trim();
        const content = el.querySelector('#dy-content').value.trim();
        const date = el.querySelector('#dy-date').value || todayKey();
        if (!title || !content) {
          el.querySelector('#dy-err').textContent = 'Please add both a title and your reflection.';
          return;
        }
        const tags = Array.from(selectedTags);
        if (existing) {
          Object.assign(existing, { title, content, date, mood, tags, updatedAt: new Date().toISOString() });
          showToast('Diary entry updated.', 'success');
        } else {
          state.diary.unshift({
            id: createId('diary'),
            title,
            content,
            date,
            mood,
            tags,
            createdAt: new Date().toISOString()
          });
          showToast('Entry saved to your diary.', 'success');
        }
        saveState();
        close();
        onSaved();
      });
    }
  });
}

/* ==========================================================================
   DAILY QUOTES
   ========================================================================== */
export function renderQuotes(container) {
  const state = getState();
  const filtered = state.quotes
    .filter((q) => quoteCategoryFilter === 'All' || q.category === quoteCategoryFilter)
    .filter((q) => !quoteFavoritesOnly || q.favorite);

  if (activeQuoteIndex >= state.quotes.length) activeQuoteIndex = 0;
  const featured = state.quotes[activeQuoteIndex] || getDailyQuote();

  container.innerHTML = `
    <div class="view-enter">
      <div class="page-header">
        <div>
          <div class="page-kicker">Inspiration board</div>
          <h1 class="page-title">Daily Quotes</h1>
          <p class="page-subtitle">Curated words on consistency, learning, and calm focus — plus your own favorites.</p>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-primary btn-sm" id="quote-add-btn">${icon('plus', 15)} Add personal quote</button>
        </div>
      </div>

      <section class="quote-featured">
        <img src="/src/assets/images/quote_backdrop_1798106252677.jpg" alt="Soft botanical shadow on textured cotton paper" referrerpolicy="no-referrer" />
        <div class="quote-featured-overlay">
          <div class="meta-text">${escapeHtml(featured.category)}</div>
          <blockquote class="quote-featured-text" style="margin:0;">“${escapeHtml(featured.text)}”</blockquote>
          <div class="meta-text" style="font-size:14px;">— ${escapeHtml(featured.author || 'Anonymous')}</div>
          <div class="flex-row" style="justify-content:center;flex-wrap:wrap;">
            <button type="button" class="btn btn-secondary btn-sm" id="q-prev">${icon('chevron-left', 15)} Prev</button>
            <button type="button" class="btn btn-secondary btn-sm" id="q-random">${icon('shuffle', 14)} Shuffle</button>
            <button type="button" class="btn btn-secondary btn-sm" id="q-next">Next ${icon('chevron-right', 15)}</button>
            <button type="button" class="btn btn-soft btn-sm" id="q-copy">${icon('copy', 14)} Copy</button>
            <button type="button" class="btn ${featured.favorite ? 'btn-primary' : 'btn-secondary'} btn-sm" data-fav-quote="${escapeHtml(featured.id)}">${icon('heart', 14, featured.favorite ? 'filled' : '')} ${featured.favorite ? 'Favorited' : 'Favorite'}</button>
          </div>
        </div>
      </section>

      <div class="toolbar-row">
        <div class="segmented">
          <button type="button" class="segmented-btn ${quoteCategoryFilter === 'All' ? 'active' : ''}" data-q-cat="All">All</button>
          ${QUOTE_CATEGORIES.map((c) => `<button type="button" class="segmented-btn ${quoteCategoryFilter === c ? 'active' : ''}" data-q-cat="${c}">${c}</button>`).join('')}
        </div>
        <button type="button" class="btn btn-sm ${quoteFavoritesOnly ? 'btn-primary' : 'btn-secondary'}" id="q-fav-filter">
          ${icon('heart', 14, quoteFavoritesOnly ? 'filled' : '')} Favorites only
        </button>
      </div>

      ${filtered.length ? `
        <div class="quotes-masonry">
          ${filtered.map((q, idx) => `
            <article class="quote-card">
              <span class="washi-tape ${['washi-butter', 'washi-lavender', 'washi-sage', 'washi-blue'][idx % 4]}"></span>
              <div>
                <div class="hand-note" style="font-size:18px;color:var(--text-muted);">${escapeHtml(q.category)}${q.custom ? ' · Personal' : ''}</div>
                <p class="quote-card-text mt-1">“${escapeHtml(q.text)}”</p>
                <div class="meta-text mt-2">— ${escapeHtml(q.author || 'Anonymous')}</div>
              </div>
              <div class="flex-between" style="padding-top:10px;border-top:1px solid var(--border-subtle);">
                <div class="flex-row">
                  <button type="button" class="icon-btn" data-fav-quote="${escapeHtml(q.id)}" style="color:${q.favorite ? 'var(--accent)' : 'var(--text-muted)'};" aria-label="Toggle favorite">${icon('heart', 16, q.favorite ? 'filled' : '')}</button>
                  <button type="button" class="icon-btn" data-copy-quote="${escapeHtml(q.id)}" aria-label="Copy quote">${icon('copy', 15)}</button>
                </div>
                ${q.custom ? `<button type="button" class="icon-btn" data-del-quote="${escapeHtml(q.id)}" aria-label="Delete quote">${icon('trash', 15)}</button>` : ''}
              </div>
            </article>
          `).join('')}
        </div>
      ` : `<div class="card">${emptyState({
        iconName: 'quote',
        title: 'No quotes match this filter',
        description: 'Try another category or favorite a few quotes to see them collected here.'
      })}</div>`}
    </div>
  `;

  container.querySelector('#q-prev').addEventListener('click', () => {
    activeQuoteIndex = (activeQuoteIndex - 1 + state.quotes.length) % state.quotes.length;
    renderQuotes(container);
  });
  container.querySelector('#q-next').addEventListener('click', () => {
    activeQuoteIndex = (activeQuoteIndex + 1) % state.quotes.length;
    renderQuotes(container);
  });
  container.querySelector('#q-random').addEventListener('click', () => {
    activeQuoteIndex = Math.floor(Math.random() * state.quotes.length);
    renderQuotes(container);
  });
  const copyText = (q) => {
    const str = `"${q.text}" — ${q.author || 'Anonymous'}`;
    navigator.clipboard?.writeText(str).then(
      () => showToast('Quote copied to clipboard.', 'success'),
      () => showToast('Could not copy automatically.', 'info')
    );
  };
  container.querySelector('#q-copy').addEventListener('click', () => copyText(featured));
  container.querySelectorAll('[data-copy-quote]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const q = state.quotes.find((x) => x.id === btn.dataset.copyQuote);
      if (q) copyText(q);
    });
  });

  container.querySelectorAll('[data-fav-quote]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const q = state.quotes.find((x) => x.id === btn.dataset.favQuote);
      if (!q) return;
      q.favorite = !q.favorite;
      saveState();
      renderQuotes(container);
    });
  });

  container.querySelectorAll('[data-q-cat]').forEach((btn) => {
    btn.addEventListener('click', () => { quoteCategoryFilter = btn.dataset.qCat; renderQuotes(container); });
  });
  container.querySelector('#q-fav-filter').addEventListener('click', () => { quoteFavoritesOnly = !quoteFavoritesOnly; renderQuotes(container); });

  container.querySelector('#quote-add-btn').addEventListener('click', () => {
    openModal({
      title: 'Add personal quote',
      bodyHtml: `
        <form id="quote-form">
          <div class="form-field mb-2">
            <label class="form-label" for="qt-text">Quote</label>
            <textarea id="qt-text" class="textarea" placeholder="Write a quote that motivates you..." required></textarea>
          </div>
          <div class="form-grid">
            <div class="form-field">
              <label class="form-label" for="qt-author">Author (optional)</label>
              <input id="qt-author" class="input" placeholder="e.g., Maya Angelou" />
            </div>
            <div class="form-field">
              <label class="form-label" for="qt-cat">Category</label>
              <select id="qt-cat" class="select">
                ${QUOTE_CATEGORIES.map((c) => `<option value="${c}">${c}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="modal-actions">
            <button type="button" class="btn btn-secondary" id="qt-cancel">Cancel</button>
            <button type="submit" class="btn btn-primary">Save quote</button>
          </div>
        </form>
      `,
      onMount: (el, close) => {
        el.querySelector('#qt-cancel').addEventListener('click', close);
        el.querySelector('#quote-form').addEventListener('submit', (ev) => {
          ev.preventDefault();
          const text = el.querySelector('#qt-text').value.trim();
          if (!text) return;
          state.quotes.unshift({
            id: createId('q'),
            text,
            author: el.querySelector('#qt-author').value.trim() || 'Personal',
            category: el.querySelector('#qt-cat').value,
            favorite: true,
            custom: true
          });
          activeQuoteIndex = 0;
          saveState();
          close();
          showToast('Personal quote added.', 'success');
          renderQuotes(container);
        });
      }
    });
  });

  container.querySelectorAll('[data-del-quote]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ok = await confirmDialog({ title: 'Delete quote', message: 'Remove this personal quote?', confirmText: 'Delete' });
      if (!ok) return;
      state.quotes = state.quotes.filter((x) => x.id !== btn.dataset.delQuote);
      activeQuoteIndex = 0;
      saveState();
      renderQuotes(container);
    });
  });
}

/* ==========================================================================
   REPORTS & PRODUCTIVITY ANALYTICS (Daily / Weekly / Monthly / Yearly)
   ========================================================================== */
export function renderReports(container) {
  const state = getState();
  const today = todayKey();
  const streaks = computeStreaks();
  const dailyGoal = Number(state.settings.dailyGoalMinutes) || 120;
  const weeklyGoal = Number(state.settings.weeklyGoalMinutes) || 840;

  let sessions = [];
  let periodTitle = '';
  let daysCount = 1;

  if (reportPeriod === 'daily') {
    sessions = state.studySessions.filter((s) => s.date === today);
    periodTitle = `Daily report · ${formatDateShort(today)}`;
    daysCount = 1;
  } else if (reportPeriod === 'weekly') {
    const start = getWeekStartKey(today);
    sessions = state.studySessions.filter((s) => s.date >= start && s.date <= today);
    periodTitle = `Weekly report · Week of ${formatDateShort(start)}`;
    daysCount = 7;
  } else if (reportPeriod === 'monthly') {
    const prefix = today.slice(0, 7);
    sessions = state.studySessions.filter((s) => (s.date || '').startsWith(prefix));
    periodTitle = `Monthly report · ${new Date().toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}`;
    daysCount = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();
  } else {
    const yr = String(new Date().getFullYear());
    sessions = state.studySessions.filter((s) => (s.date || '').startsWith(yr));
    periodTitle = `Yearly report · ${yr}`;
    daysCount = Math.max(1, Math.ceil((new Date() - new Date(new Date().getFullYear(), 0, 1)) / 86400000));
  }

  const totalSec = sessions.reduce((a, s) => a + s.durationSeconds, 0);
  const studyDaysSet = new Set(sessions.map((s) => s.date));
  const bySubj = {};
  sessions.forEach((s) => {
    const k = s.subjectId || '__general';
    bySubj[k] = (bySubj[k] || 0) + s.durationSeconds;
  });
  const topSubj = Object.entries(bySubj).sort((a, b) => b[1] - a[1])[0];

  const tasksDone = state.tasks.filter((t) => t.completed).length;
  const tasksPending = state.tasks.length - tasksDone;
  const taskRate = state.tasks.length ? Math.round((tasksDone / state.tasks.length) * 100) : 0;
  const goalPct = reportPeriod === 'daily'
    ? Math.min(100, Math.round((totalSec / 60 / Math.max(1, dailyGoal)) * 100))
    : reportPeriod === 'weekly'
      ? Math.min(100, Math.round((totalSec / 60 / Math.max(1, weeklyGoal)) * 100))
      : streaks.monthlyConsistency;

  const unlockedAch = ACHIEVEMENT_DEFINITIONS.filter((a) => Boolean(state.unlockedAchievements[a.id]));

  container.innerHTML = `
    <div class="view-enter">
      <div class="page-header">
        <div>
          <div class="page-kicker">Study reflections</div>
          <h1 class="page-title">Reports &amp; Analytics</h1>
          <p class="page-subtitle">${escapeHtml(periodTitle)} — calculated entirely from your saved activity.</p>
        </div>
        <div class="page-actions">
          <div class="segmented">
            ${['daily', 'weekly', 'monthly', 'yearly'].map((p) => `
              <button type="button" class="segmented-btn ${reportPeriod === p ? 'active' : ''}" data-rep-period="${p}">${p[0].toUpperCase() + p.slice(1)}</button>
            `).join('')}
          </div>
        </div>
      </div>

      <div class="stats-grid-4">
        <div class="stat-card">
          <span class="stat-label">Total study time</span>
          <span class="stat-value">${formatDuration(totalSec)}</span>
          <span class="stat-hint">${sessions.length} completed sessions</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">${reportPeriod === 'daily' ? 'Daily goal progress' : reportPeriod === 'weekly' ? 'Weekly goal progress' : 'Active study days'}</span>
          <span class="stat-value">${reportPeriod === 'daily' || reportPeriod === 'weekly' ? `${goalPct}%` : studyDaysSet.size}</span>
          <span class="stat-hint">${reportPeriod === 'daily' ? `Goal: ${dailyGoal}m` : reportPeriod === 'weekly' ? `Goal: ${weeklyGoal}m` : `Avg ${formatDuration(totalSec / daysCount)} / day`}</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">Most studied subject</span>
          <span class="stat-value" style="font-size:21px;">${topSubj ? escapeHtml(topSubj[0] === '__general' ? 'General' : getSubjectName(topSubj[0])) : '—'}</span>
          <span class="stat-hint">${topSubj ? formatDuration(topSubj[1]) : 'Log sessions to see trends'}</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">Task completion rate</span>
          <span class="stat-value">${taskRate}%</span>
          <span class="stat-hint">${tasksDone} done · ${tasksPending} pending</span>
        </div>
      </div>

      <div class="dash-grid-2">
        <div class="card">
          <div class="card-header"><h3 class="card-title">Study breakdown (${reportPeriod})</h3></div>
          <div class="chart-box chart-box-lg"><canvas id="rep-main-chart"></canvas></div>
        </div>
        <div class="card">
          <div class="card-header"><h3 class="card-title">Subject distribution</h3></div>
          <div class="chart-box chart-box-lg"><canvas id="rep-subj-chart"></canvas></div>
        </div>
      </div>

      <div class="dash-grid-2">
        <div class="card">
          <div class="card-header"><h3 class="card-title">${reportPeriod === 'weekly' ? 'This week vs last week (hours)' : 'Tasks & assignments overview'}</h3></div>
          <div class="chart-box"><canvas id="rep-compare-chart"></canvas></div>
        </div>
        <div class="card">
          <div class="card-header"><h3 class="card-title">Highlights &amp; milestones</h3></div>
          <div class="divider-list">
            <div class="divider-row"><span>Current study streak</span><strong class="mono">${streaks.currentStreak} days</strong></div>
            <div class="divider-row"><span>Longest study streak</span><strong class="mono">${streaks.longestStreak} days</strong></div>
            <div class="divider-row"><span>Weekly consistency</span><strong class="mono">${streaks.weeklyConsistency}% (${streaks.weeklyActiveDays}/7)</strong></div>
            <div class="divider-row"><span>Monthly consistency</span><strong class="mono">${streaks.monthlyConsistency}% (${streaks.monthlyActiveDays}/30)</strong></div>
            <div class="divider-row"><span>Achievements unlocked</span><strong class="mono">${unlockedAch.length} / ${ACHIEVEMENT_DEFINITIONS.length}</strong></div>
          </div>
        </div>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-rep-period]').forEach((btn) => {
    btn.addEventListener('click', () => { reportPeriod = btn.dataset.repPeriod; renderReports(container); });
  });

  // Main chart
  if (reportPeriod === 'daily') {
    const labels = ['Morning', 'Afternoon', 'Evening', 'Night'];
    const vals = [0, 0, 0, 0];
    sessions.forEach((s) => {
      const hr = s.startTime ? Number(s.startTime.split(':')[0]) : 12;
      vals[hr < 12 ? 0 : hr < 17 ? 1 : hr < 21 ? 2 : 3] += s.durationSeconds / 3600;
    });
    renderBarChart('rep-main-chart', { labels, values: vals.map((v) => Number(v.toFixed(2))) });
  } else if (reportPeriod === 'weekly') {
    const start = getWeekStartKey(today);
    const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
    renderBarChart('rep-main-chart', {
      labels: days.map((dk) => parseDateKey(dk).toLocaleDateString(undefined, { weekday: 'short' })),
      values: days.map((dk) => Number((getTotalStudySeconds((s) => s.date === dk) / 3600).toFixed(2)))
    });
  } else if (reportPeriod === 'monthly') {
    const now = new Date();
    const yr = now.getFullYear();
    const mo = now.getMonth();
    const numDays = new Date(yr, mo + 1, 0).getDate();
    const labels = [];
    const values = [];
    for (let d = 1; d <= numDays; d++) {
      const dk = `${yr}-${String(mo + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      labels.push(String(d));
      values.push(Number((getTotalStudySeconds((s) => s.date === dk) / 3600).toFixed(2)));
    }
    renderLineChart('rep-main-chart', { labels, values });
  } else {
    const yr = new Date().getFullYear();
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    renderBarChart('rep-main-chart', {
      labels: months,
      values: months.map((_, m) => Number((getTotalStudySeconds((s) => (s.date || '').startsWith(`${yr}-${String(m + 1).padStart(2, '0')}`)) / 3600).toFixed(2)))
    });
  }

  const subjEntries = Object.entries(bySubj);
  renderDoughnutChart('rep-subj-chart', {
    labels: subjEntries.map(([k]) => (k === '__general' ? 'General' : getSubjectName(k))),
    values: subjEntries.map(([, sec]) => Number((sec / 3600).toFixed(2))),
    colors: subjEntries.map(([k]) => (k === '__general' ? '#A98CD1' : getSubjectColor(k))),
    emptyLabel: 'No study sessions in this period'
  });

  if (reportPeriod === 'weekly') {
    const thisStart = getWeekStartKey(today);
    const prevStart = addDays(thisStart, -7);
    const dayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    renderComparisonBarChart('rep-compare-chart', {
      labels: dayLabels,
      datasets: [
        {
          label: 'Last week',
          data: dayLabels.map((_, i) => Number((getTotalStudySeconds((s) => s.date === addDays(prevStart, i)) / 3600).toFixed(2))),
          backgroundColor: '#C9DCEB',
          borderRadius: 6
        },
        {
          label: 'This week',
          data: dayLabels.map((_, i) => Number((getTotalStudySeconds((s) => s.date === addDays(thisStart, i)) / 3600).toFixed(2))),
          backgroundColor: '#A98CD1',
          borderRadius: 6
        }
      ]
    });
  } else {
    const asgSubmitted = state.assignments.filter((a) => a.status === 'Submitted').length;
    const asgOpen = state.assignments.length - asgSubmitted;
    renderComparisonBarChart('rep-compare-chart', {
      labels: ['Tasks', 'Assignments'],
      datasets: [
        { label: 'Completed / Submitted', data: [tasksDone, asgSubmitted], backgroundColor: '#88AB82', borderRadius: 6 },
        { label: 'Pending / Open', data: [tasksPending, asgOpen], backgroundColor: '#E8C5D0', borderRadius: 6 }
      ]
    });
  }
}

/* ==========================================================================
   SETTINGS & PERSONALIZATION
   ========================================================================== */
export function renderSettings(container, applyThemeAndChrome) {
  const state = getState();
  const s = state.settings;
  const n = s.notifications;
  const browserPermission = 'Notification' in window ? Notification.permission : 'unsupported';

  container.innerHTML = `
    <div class="view-enter">
      <div class="page-header">
        <div>
          <div class="page-kicker">Preferences &amp; backup</div>
          <h1 class="page-title">Settings</h1>
          <p class="page-subtitle">Personalize your theme, accent palette, Pomodoro timings, goals, notifications, and local backups.</p>
        </div>
      </div>

      <div class="settings-grid">
        <section class="card">
          <h3 class="card-title mb-2">Profile &amp; Appearance</h3>
          <div class="form-field mb-2">
            <label class="form-label" for="set-name">Display name</label>
            <input id="set-name" class="input" value="${escapeHtml(s.displayName)}" placeholder="Your name" />
          </div>
          <div class="form-field mb-2">
            <label class="form-label">Theme</label>
            <div class="segmented">
              <button type="button" class="segmented-btn ${s.theme === 'light' ? 'active' : ''}" data-set-theme="light">Light mode</button>
              <button type="button" class="segmented-btn ${s.theme === 'dark' ? 'active' : ''}" data-set-theme="dark">Dark mode</button>
            </div>
          </div>
          <div class="form-field">
            <label class="form-label">Accent color</label>
            <div class="accent-grid">
              ${ACCENT_PRESETS.map((a) => `
                <button type="button" class="accent-option ${s.accent === a.id ? 'active' : ''}" data-set-accent="${a.id}">
                  <span class="accent-swatch-dot" style="background:${a.color}"></span>
                  <span>${a.name}</span>
                </button>
              `).join('')}
            </div>
          </div>
        </section>

        <section class="card">
          <h3 class="card-title mb-2">Study timer &amp; goals</h3>
          <div class="form-grid">
            <div class="form-field">
              <label class="form-label" for="set-focus">Pomodoro focus (min)</label>
              <input id="set-focus" type="number" min="5" max="180" class="input mono" value="${s.pomodoroFocus}" />
            </div>
            <div class="form-field">
              <label class="form-label" for="set-short">Short break (min)</label>
              <input id="set-short" type="number" min="1" max="60" class="input mono" value="${s.pomodoroShortBreak}" />
            </div>
            <div class="form-field">
              <label class="form-label" for="set-long">Long break (min)</label>
              <input id="set-long" type="number" min="5" max="90" class="input mono" value="${s.pomodoroLongBreak}" />
            </div>
            <div class="form-field">
              <label class="form-label" for="set-daily">Daily goal (min)</label>
              <input id="set-daily" type="number" min="10" max="960" class="input mono" value="${s.dailyGoalMinutes}" />
            </div>
            <div class="form-field form-field-full">
              <label class="form-label" for="set-weekly">Weekly goal (min)</label>
              <input id="set-weekly" type="number" min="30" max="6000" class="input mono" value="${s.weeklyGoalMinutes}" />
            </div>
          </div>
          <div class="mt-2">
            <button type="button" class="btn btn-primary btn-sm" id="set-save-study">Save study preferences</button>
          </div>
        </section>

        <section class="card">
          <h3 class="card-title mb-2">Notification preferences</h3>
          <div class="toggle-row">
            <div><strong>Deadlines &amp; reminders</strong><div class="meta-text">Upcoming and overdue assignments and tasks</div></div>
            <label class="switch"><input type="checkbox" data-notif-key="deadlines" ${n.deadlines ? 'checked' : ''} /><span class="switch-slider"></span></label>
          </div>
          <div class="toggle-row">
            <div><strong>Completed study sessions</strong><div class="meta-text">In-app log confirmation after finishing timers</div></div>
            <label class="switch"><input type="checkbox" data-notif-key="sessions" ${n.sessions ? 'checked' : ''} /><span class="switch-slider"></span></label>
          </div>
          <div class="toggle-row">
            <div><strong>Achievements &amp; streaks</strong><div class="meta-text">Milestone unlocks and consecutive day streaks</div></div>
            <label class="switch"><input type="checkbox" data-notif-key="achievements" ${n.achievements ? 'checked' : ''} /><span class="switch-slider"></span></label>
          </div>
          <div class="toggle-row">
            <div><strong>Daily goal completion</strong><div class="meta-text">Alert when you reach your daily study target</div></div>
            <label class="switch"><input type="checkbox" data-notif-key="goals" ${n.goals ? 'checked' : ''} /><span class="switch-slider"></span></label>
          </div>
          <div class="toggle-row">
            <div>
              <strong>Browser notifications</strong>
              <div class="meta-text">Permission status: ${browserPermission}</div>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" id="set-browser-notif">
              ${n.browserEnabled && browserPermission === 'granted' ? 'Disable' : 'Enable'}
            </button>
          </div>
        </section>

        <section class="card">
          <h3 class="card-title mb-2">Data management &amp; backup</h3>
          <p class="meta-text mb-2">All data stays in your browser (LocalStorage + IndexedDB). Export a full JSON backup including uploaded files.</p>
          <div style="display:flex;flex-direction:column;gap:10px;">
            <button type="button" class="btn btn-primary btn-sm" id="btn-export-json">${icon('download', 15)} Export backup (JSON + files)</button>
            <input type="file" id="import-json-input" accept="application/json,.json" hidden />
            <button type="button" class="btn btn-secondary btn-sm" id="btn-import-json">${icon('upload', 15)} Import JSON backup</button>
            <div style="border-top:1px solid var(--border-subtle);margin:6px 0;"></div>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-clear-data" style="color:var(--state-danger);">${icon('trash', 15)} Clear all planner data</button>
            <button type="button" class="btn btn-danger btn-sm" id="btn-reset-app">Reset entire application</button>
          </div>
        </section>

        <section class="card">
          <h3 class="card-title mb-2">Starter workspace</h3>
          <p class="meta-text mb-2">Restore the default student schedule and subjects, or clear starter entries to start fresh. Your personal records are never overwritten.</p>
          ${(() => {
            const dc = getDemoRecordCounts();
            return `
              <div style="display:flex;flex-direction:column;gap:10px;margin-top:14px;">
                <button type="button" class="btn btn-secondary btn-sm" id="btn-reset-demo">${icon('rotate-ccw', 15)} Restore Starter Workspace</button>
                <button type="button" class="btn btn-secondary btn-sm" id="btn-clear-demo" ${dc.demoCount === 0 ? 'disabled' : ''}>${icon('trash', 15)} Start with a Clean Workspace</button>
              </div>
            `;
          })()}
        </section>
      </div>
    </div>
  `;

  container.querySelector('#set-name').addEventListener('change', (e) => {
    const val = e.target.value.trim() || 'Student';
    s.displayName = val;
    saveState();
    applyThemeAndChrome();
    showToast('Display name saved.', 'success');
  });

  container.querySelectorAll('[data-set-theme]').forEach((btn) => {
    btn.addEventListener('click', () => {
      s.theme = btn.dataset.setTheme;
      saveState();
      applyThemeAndChrome();
      renderSettings(container, applyThemeAndChrome);
    });
  });

  container.querySelectorAll('[data-set-accent]').forEach((btn) => {
    btn.addEventListener('click', () => {
      s.accent = btn.dataset.setAccent;
      saveState();
      applyThemeAndChrome();
      renderSettings(container, applyThemeAndChrome);
    });
  });

  container.querySelector('#set-save-study').addEventListener('click', () => {
    s.pomodoroFocus = Math.min(180, Math.max(5, Number(container.querySelector('#set-focus').value) || 25));
    s.pomodoroShortBreak = Math.min(60, Math.max(1, Number(container.querySelector('#set-short').value) || 5));
    s.pomodoroLongBreak = Math.min(90, Math.max(5, Number(container.querySelector('#set-long').value) || 15));
    s.dailyGoalMinutes = Math.min(960, Math.max(10, Number(container.querySelector('#set-daily').value) || 120));
    s.weeklyGoalMinutes = Math.min(6000, Math.max(30, Number(container.querySelector('#set-weekly').value) || 840));
    saveState();
    syncPomodoroDefaultsIfIdle();
    showToast('Study timer and goal preferences saved.', 'success');
  });

  container.querySelectorAll('[data-notif-key]').forEach((chk) => {
    chk.addEventListener('change', () => {
      const k = chk.dataset.notifKey;
      n[k] = chk.checked;
      if (k === 'achievements') n.streaks = chk.checked;
      saveState();
    });
  });

  container.querySelector('#set-browser-notif').addEventListener('click', async () => {
    if (!('Notification' in window)) {
      showToast('This browser does not support desktop notifications.', 'info');
      return;
    }
    if (n.browserEnabled && Notification.permission === 'granted') {
      n.browserEnabled = false;
      saveState();
      renderSettings(container, applyThemeAndChrome);
      return;
    }
    const perm = await Notification.requestPermission();
    n.browserEnabled = perm === 'granted';
    saveState();
    showToast(perm === 'granted' ? 'Browser notifications enabled.' : 'Permission was not granted; in-app notifications still work.', perm === 'granted' ? 'success' : 'info');
    renderSettings(container, applyThemeAndChrome);
  });

  container.querySelector('#btn-export-json').addEventListener('click', async () => {
    try {
      const filesBackup = await exportIndexedData();
      const payload = { exportedAt: new Date().toISOString(), app: 'Study Space', data: state, files: filesBackup };
      const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `study-space-backup-${todayKey()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast('Backup exported successfully.', 'success');
    } catch (err) {
      showToast(err.message || 'Export failed.', 'error');
    }
  });

  const importInput = container.querySelector('#import-json-input');
  container.querySelector('#btn-import-json').addEventListener('click', () => importInput.click());
  importInput.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const incoming = parsed.data && typeof parsed.data === 'object' ? parsed.data : parsed;
      if (!incoming || typeof incoming !== 'object' || (!('settings' in incoming) && !('tasks' in incoming) && !('notes' in incoming))) {
        throw new Error('This JSON file does not look like a valid planner backup.');
      }
      const ok = await confirmDialog({
        title: 'Restore backup',
        message: 'Importing this backup will replace your current planner data. Continue?',
        confirmText: 'Restore',
        danger: false
      });
      if (!ok) { importInput.value = ''; return; }
      replaceAllState(incoming);
      if (parsed.files) await importIndexedData(parsed.files);
      applyThemeAndChrome();
      showToast('Backup restored successfully.', 'success');
      renderSettings(container, applyThemeAndChrome);
    } catch (err) {
      showToast(err.message || 'Invalid backup file.', 'error');
    } finally {
      importInput.value = '';
    }
  });

  container.querySelector('#btn-clear-data').addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: 'Clear all data',
      message: 'This removes all subjects, timetable entries, sessions, notes, PDFs, tasks, assignments, links, and diary entries.',
      confirmText: 'Clear data'
    });
    if (!ok) return;
    const keepSettings = { ...state.settings };
    resetAllState();
    getState().settings = keepSettings;
    saveState();
    await clearAllIndexedFiles();
    showToast('Planner data cleared.', 'info');
    applyThemeAndChrome();
    renderSettings(container, applyThemeAndChrome);
  });

  container.querySelector('#btn-reset-app').addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: 'Reset entire application',
      message: 'This deletes all saved records, uploaded files, and resets settings back to defaults.',
      confirmText: 'Reset app'
    });
    if (!ok) return;
    resetAllState();
    await clearAllIndexedFiles();
    localStorage.removeItem('student_productivity_timer_v1');
    applyThemeAndChrome();
    showToast('Application reset to defaults.', 'info');
    renderSettings(container, applyThemeAndChrome);
  });

  container.querySelector('#btn-reset-demo')?.addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: 'Restore Starter Workspace',
      message: 'This restores the starter timetable, subjects, sessions, notes, tasks, assignments, links, and diary entries. Any personal records you created will remain untouched.',
      confirmText: 'Restore workspace',
      danger: false
    });
    if (!ok) return;
    resetDemoData();
    applyThemeAndChrome();
    showToast('Starter workspace restored. Your personal records are untouched.', 'success');
    renderSettings(container, applyThemeAndChrome);
  });

  container.querySelector('#btn-clear-demo')?.addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: 'Start with a Clean Workspace',
      message: 'This removes the starter entries from every section while keeping all records you created yourself.',
      confirmText: 'Clean workspace'
    });
    if (!ok) return;
    clearDemoData();
    applyThemeAndChrome();
    showToast('Starter entries removed. Your workspace is ready for personal use.', 'info');
    renderSettings(container, applyThemeAndChrome);
  });
}

/* Academic Modules: Timetable (Custom + Uploaded Image) & Study Planner (Timer, Calendar, Subjects, Analytics, Achievements) */
import {
  getState,
  saveState,
  createId,
  PASTEL_SUBJECT_COLORS,
  WEEKDAYS,
  ACHIEVEMENT_DEFINITIONS,
  getSubjectById,
  getSubjectName,
  getSubjectColor,
  getTotalStudySeconds,
  computeStreaks,
  logStudySession,
  deleteStudySession,
  getAssignmentEffectiveStatus,
  getWeekStartKey
} from './storage.js';
import {
  saveTimetableImage,
  getTimetableImage,
  deleteTimetableImage
} from './db.js';
import {
  escapeHtml,
  todayKey,
  parseDateKey,
  addDays,
  formatDateShort,
  formatDateLong,
  formatTimeDisplay,
  formatDuration,
  formatClock,
  formatBytes,
  emptyState,
  openModal,
  closeModal,
  confirmDialog,
  openMediaLightbox,
  showToast,
  triggerCelebration
} from './ui.js';
import { icon } from './icons.js';
import { renderBarChart, renderLineChart, renderDoughnutChart } from './charts.js';
import {
  getTimerState,
  getDisplaySeconds,
  getTimerProgressRatio,
  setTimerMode,
  setPomodoroPhase,
  setTimerSubject,
  setCustomCountdownMinutes,
  startTimer,
  pauseTimer,
  resetTimer,
  finishAndSaveSession,
  subscribeTimer
} from './timer.js';

let timetableViewMode = 'week'; // 'week' | 'day'
let timetableSelectedDay = WEEKDAYS[(new Date().getDay() + 6) % 7];
let currentTimetableImgUrl = null;

let plannerTab = 'timer'; // 'timer' | 'calendar' | 'subjects' | 'analytics' | 'achievements'
let calendarViewMode = 'month'; // 'month' | 'week' | 'day'
let calendarCursor = todayKey();
let analyticsRange = 'weekly'; // 'daily' | 'weekly' | 'monthly' | 'yearly'
let timerUnsub = null;

export function cleanupAcademicView() {
  if (timerUnsub) {
    timerUnsub();
    timerUnsub = null;
  }
  if (currentTimetableImgUrl) {
    URL.revokeObjectURL(currentTimetableImgUrl);
    currentTimetableImgUrl = null;
  }
}

/* ==========================================================================
   TIMETABLE SECTION (Option A: Customize | Option B: Upload Image)
   ========================================================================== */
export async function renderTimetable(container, navigate) {
  cleanupAcademicView();
  const state = getState();
  const mode = state.settings.timetableMode || 'custom';
  const uploaded = mode === 'image' ? await getTimetableImage() : null;

  container.innerHTML = `
    <div class="view-enter">
      <div class="page-header">
        <div>
          <div class="page-kicker">Weekly planner</div>
          <h1 class="page-title">Timetable</h1>
          <p class="page-subtitle">Build your weekly schedule with pastel subject blocks or upload an existing timetable image.</p>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-secondary btn-sm" id="tt-back-dash">${icon('arrow-left', 15)} Back to Dashboard</button>
          <div class="segmented" role="tablist" aria-label="Timetable mode">
            <button type="button" class="segmented-btn ${mode === 'custom' ? 'active' : ''}" data-tt-mode="custom">Customize Timetable</button>
            <button type="button" class="segmented-btn ${mode === 'image' ? 'active' : ''}" data-tt-mode="image">Upload Image</button>
          </div>
        </div>
      </div>

      ${mode === 'custom' ? renderCustomTimetableBody(state) : renderUploadedTimetableBody(uploaded)}
    </div>
  `;

  container.querySelector('#tt-back-dash').addEventListener('click', () => navigate('dashboard'));

  container.querySelectorAll('[data-tt-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.settings.timetableMode = btn.dataset.ttMode;
      saveState();
      renderTimetable(container, navigate);
    });
  });

  if (mode === 'custom') {
    wireCustomTimetable(container, navigate);
  } else {
    wireUploadedTimetable(container, navigate, uploaded);
  }
}

function renderCustomTimetableBody(state) {
  const todayName = WEEKDAYS[(new Date().getDay() + 6) % 7];
  const sortedEntries = [...state.timetable].sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));

  const renderBlock = (e) => `
    <button type="button" class="tt-block" data-tt-edit="${escapeHtml(e.id)}">
      <span class="tt-block-time">${escapeHtml(formatTimeDisplay(e.startTime))} – ${escapeHtml(formatTimeDisplay(e.endTime))}</span>
      <span class="tt-block-subject">
        <span class="subject-dot" style="background:${escapeHtml(e.color || '#A98CD1')}"></span>
        <span>${escapeHtml(e.subjectName)}</span>
      </span>
      ${(e.room || e.teacher) ? `<span class="tt-block-meta">${[e.room, e.teacher].filter(Boolean).map(escapeHtml).join(' · ')}</span>` : ''}
    </button>
  `;

  const weekHtml = `
    <div class="timetable-grid-wrap">
      <div class="timetable-week">
        ${WEEKDAYS.map((day) => {
          const items = sortedEntries.filter((e) => e.day === day);
          return `
            <div class="tt-day-col ${day === todayName ? 'is-today' : ''}">
              <div class="tt-day-header">
                <span class="tt-day-name">${day.slice(0, 3)}</span>
                <span class="meta-text tabular">${items.length}</span>
              </div>
              ${items.length ? items.map(renderBlock).join('') : '<div class="meta-text" style="padding:8px 0;">No classes</div>'}
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;

  const dayItems = sortedEntries.filter((e) => e.day === timetableSelectedDay);
  const dayHtml = `
    <div>
      <div class="segmented mb-2">
        ${WEEKDAYS.map((d) => `<button type="button" class="segmented-btn ${d === timetableSelectedDay ? 'active' : ''}" data-tt-day="${d}">${d.slice(0, 3)}</button>`).join('')}
      </div>
      ${dayItems.length
        ? `<div class="divider-list">${dayItems.map((e) => `
            <div class="divider-row">
              <div>
                <div class="flex-row">
                  <span class="subject-dot" style="background:${escapeHtml(e.color || '#A98CD1')}"></span>
                  <strong>${escapeHtml(e.subjectName)}</strong>
                </div>
                <div class="inline-meta mt-1">
                  <span class="mono">${escapeHtml(formatTimeDisplay(e.startTime))} – ${escapeHtml(formatTimeDisplay(e.endTime))}</span>
                  ${e.room ? `<span class="sep">·</span><span>${escapeHtml(e.room)}</span>` : ''}
                  ${e.teacher ? `<span class="sep">·</span><span>${escapeHtml(e.teacher)}</span>` : ''}
                </div>
              </div>
              <div class="flex-row">
                <button type="button" class="btn btn-secondary btn-sm" data-tt-edit="${escapeHtml(e.id)}">Edit</button>
                <button type="button" class="btn btn-ghost btn-sm" data-tt-del="${escapeHtml(e.id)}" aria-label="Delete class">${icon('trash', 15)}</button>
              </div>
            </div>
          `).join('')}</div>`
        : emptyState({
            iconName: 'calendar-clock',
            title: `No classes on ${timetableSelectedDay}`,
            description: 'Add a class block to build your daily timetable.'
          })
      }
    </div>
  `;

  return `
    <div class="card">
      <div class="toolbar-row">
        <div class="segmented">
          <button type="button" class="segmented-btn ${timetableViewMode === 'week' ? 'active' : ''}" data-tt-view="week">Week view</button>
          <button type="button" class="segmented-btn ${timetableViewMode === 'day' ? 'active' : ''}" data-tt-view="day">Day view</button>
        </div>
        <div class="flex-row">
          ${state.timetable.length ? `<button type="button" class="btn btn-secondary btn-sm" id="tt-clear-btn">${icon('trash', 15)} Clear timetable</button>` : ''}
          <button type="button" class="btn btn-primary btn-sm" id="tt-add-btn">${icon('plus', 15)} Add class</button>
        </div>
      </div>
      ${state.timetable.length === 0
        ? emptyState({
            iconName: 'calendar-clock',
            title: 'Your timetable is empty',
            description: 'Add your weekly lectures, labs, or self-study blocks with times, rooms, and colors.',
            actionHtml: `<button type="button" class="btn btn-primary" id="tt-empty-add">${icon('plus', 16)} Add first class</button>`
          })
        : (timetableViewMode === 'week' ? weekHtml : dayHtml)
      }
    </div>
  `;
}

function wireCustomTimetable(container, navigate) {
  const openAdd = () => openTimetableModal(null, () => renderTimetable(container, navigate));
  container.querySelector('#tt-add-btn')?.addEventListener('click', openAdd);
  container.querySelector('#tt-empty-add')?.addEventListener('click', openAdd);

  container.querySelectorAll('[data-tt-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      timetableViewMode = btn.dataset.ttView;
      renderTimetable(container, navigate);
    });
  });

  container.querySelectorAll('[data-tt-day]').forEach((btn) => {
    btn.addEventListener('click', () => {
      timetableSelectedDay = btn.dataset.ttDay;
      renderTimetable(container, navigate);
    });
  });

  container.querySelectorAll('[data-tt-edit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const entry = getState().timetable.find((e) => e.id === btn.dataset.ttEdit);
      if (entry) openTimetableModal(entry, () => renderTimetable(container, navigate));
    });
  });

  container.querySelectorAll('[data-tt-del]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: 'Delete class entry',
        message: 'Remove this class from your timetable?',
        confirmText: 'Delete'
      });
      if (!ok) return;
      const state = getState();
      state.timetable = state.timetable.filter((e) => e.id !== btn.dataset.ttDel);
      saveState();
      showToast('Class removed.', 'info');
      renderTimetable(container, navigate);
    });
  });

  container.querySelector('#tt-clear-btn')?.addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: 'Clear timetable',
      message: 'This will remove all custom timetable entries. Your uploaded image (if any) will stay safe.',
      confirmText: 'Clear all'
    });
    if (!ok) return;
    getState().timetable = [];
    saveState();
    showToast('Timetable cleared.', 'info');
    renderTimetable(container, navigate);
  });
}

export function openTimetableModal(existing, onSaved) {
  const state = getState();
  let selectedColor = existing?.color || PASTEL_SUBJECT_COLORS[0].hex;

  openModal({
    title: existing ? 'Edit class entry' : 'Add class to timetable',
    bodyHtml: `
      <form id="tt-form" novalidate>
        <div class="form-grid">
          <div class="form-field form-field-full">
            <label class="form-label" for="tt-subject">Subject name</label>
            <input id="tt-subject" class="input" list="tt-subject-list" value="${escapeHtml(existing?.subjectName || '')}" placeholder="e.g., Linear Algebra" required />
            <datalist id="tt-subject-list">
              ${state.subjects.map((s) => `<option value="${escapeHtml(s.name)}"></option>`).join('')}
            </datalist>
          </div>
          <div class="form-field">
            <label class="form-label" for="tt-day">Weekday</label>
            <select id="tt-day" class="select">
              ${WEEKDAYS.map((d) => `<option value="${d}" ${(existing?.day || timetableSelectedDay) === d ? 'selected' : ''}>${d}</option>`).join('')}
            </select>
          </div>
          <div class="form-field">
            <label class="form-label" for="tt-room">Classroom / Location</label>
            <input id="tt-room" class="input" value="${escapeHtml(existing?.room || '')}" placeholder="e.g., Room 204" />
          </div>
          <div class="form-field">
            <label class="form-label" for="tt-start">Start time</label>
            <input id="tt-start" type="time" class="input mono" value="${escapeHtml(existing?.startTime || '09:00')}" required />
          </div>
          <div class="form-field">
            <label class="form-label" for="tt-end">End time</label>
            <input id="tt-end" type="time" class="input mono" value="${escapeHtml(existing?.endTime || '10:00')}" required />
          </div>
          <div class="form-field form-field-full">
            <label class="form-label" for="tt-teacher">Teacher / Professor</label>
            <input id="tt-teacher" class="input" value="${escapeHtml(existing?.teacher || '')}" placeholder="e.g., Dr. Sharma" />
          </div>
          <div class="form-field form-field-full">
            <label class="form-label">Subject color</label>
            <div class="color-swatches">
              ${PASTEL_SUBJECT_COLORS.map((c) => `
                <button type="button" class="color-swatch ${c.hex === selectedColor ? 'selected' : ''}" data-color="${c.hex}" style="background:${c.hex}" title="${c.name}" aria-label="${c.name}"></button>
              `).join('')}
            </div>
          </div>
        </div>
        <div id="tt-form-error" class="form-error mt-1"></div>
        <div class="modal-actions">
          ${existing ? `<button type="button" class="btn btn-ghost" id="tt-modal-delete" style="margin-right:auto;color:var(--state-danger);">Delete</button>` : ''}
          <button type="button" class="btn btn-secondary" id="tt-modal-cancel">Cancel</button>
          <button type="submit" class="btn btn-primary">Save class</button>
        </div>
      </form>
    `,
    onMount: (body, close) => {
      body.querySelectorAll('.color-swatch').forEach((sw) => {
        sw.addEventListener('click', () => {
          selectedColor = sw.dataset.color;
          body.querySelectorAll('.color-swatch').forEach((el) => el.classList.toggle('selected', el === sw));
        });
      });

      body.querySelector('#tt-modal-cancel').addEventListener('click', close);

      body.querySelector('#tt-modal-delete')?.addEventListener('click', async () => {
        const ok = await confirmDialog({
          title: 'Delete class entry',
          message: `Remove "${existing.subjectName}" from ${existing.day}?`,
          confirmText: 'Delete'
        });
        if (!ok) return;
        state.timetable = state.timetable.filter((e) => e.id !== existing.id);
        saveState();
        close();
        showToast('Class deleted.', 'info');
        onSaved();
      });

      body.querySelector('#tt-form').addEventListener('submit', (ev) => {
        ev.preventDefault();
        const errEl = body.querySelector('#tt-form-error');
        const subjectName = body.querySelector('#tt-subject').value.trim();
        const day = body.querySelector('#tt-day').value;
        const startTime = body.querySelector('#tt-start').value;
        const endTime = body.querySelector('#tt-end').value;
        const room = body.querySelector('#tt-room').value.trim();
        const teacher = body.querySelector('#tt-teacher').value.trim();

        if (!subjectName) {
          errEl.textContent = 'Please enter a subject name.';
          return;
        }
        if (!startTime || !endTime || endTime <= startTime) {
          errEl.textContent = 'End time must be after start time.';
          return;
        }

        // Prevent duplicate / overlapping entries on same weekday
        const overlap = state.timetable.find((e) => {
          if (existing && e.id === existing.id) return false;
          if (e.day !== day) return false;
          return startTime < e.endTime && endTime > e.startTime;
        });
        if (overlap) {
          errEl.textContent = `Time overlaps with "${overlap.subjectName}" (${formatTimeDisplay(overlap.startTime)} – ${formatTimeDisplay(overlap.endTime)}).`;
          return;
        }

        if (existing) {
          Object.assign(existing, { subjectName, day, startTime, endTime, room, teacher, color: selectedColor });
          showToast('Timetable entry updated.', 'success');
        } else {
          state.timetable.push({
            id: createId('tt'),
            subjectName,
            day,
            startTime,
            endTime,
            room,
            teacher,
            color: selectedColor
          });
          showToast('Class added to timetable.', 'success');
        }
        saveState();
        close();
        onSaved();
      });
    }
  });
}

function renderUploadedTimetableBody(uploaded) {
  if (!uploaded || !uploaded.blob) {
    return `
      <div class="card">
        <div class="tt-upload-zone" id="tt-drop-zone">
          <div class="empty-state-icon">${icon('image', 24)}</div>
          <h3 class="card-title">Upload your existing timetable</h3>
          <p class="empty-state-desc">Supports JPG, JPEG, PNG, and WEBP. Stored safely in your browser so it stays available after refreshing.</p>
          <input type="file" id="tt-file-input" accept="image/jpeg,image/png,image/webp" hidden />
          <button type="button" class="btn btn-primary" id="tt-upload-btn">${icon('upload', 16)} Choose timetable image</button>
        </div>
      </div>
    `;
  }

  currentTimetableImgUrl = URL.createObjectURL(uploaded.blob);
  return `
    <div class="card">
      <div class="flex-between mb-2">
        <div>
          <div class="card-title">${escapeHtml(uploaded.name)}</div>
          <div class="meta-text">${formatBytes(uploaded.size)}<span class="sep">·</span>Uploaded ${formatDateShort(uploaded.uploadedAt)}</div>
        </div>
        <div class="flex-row">
          <input type="file" id="tt-file-input" accept="image/jpeg,image/png,image/webp" hidden />
          <button type="button" class="btn btn-secondary btn-sm" id="tt-zoom-btn">${icon('eye', 15)} Open larger view</button>
          <button type="button" class="btn btn-secondary btn-sm" id="tt-replace-btn">${icon('upload', 15)} Replace</button>
          <button type="button" class="btn btn-ghost btn-sm" id="tt-delete-img-btn" style="color:var(--state-danger);">${icon('trash', 15)} Delete</button>
        </div>
      </div>
      <div class="tt-image-frame" id="tt-image-frame" title="Click to zoom">
        <img src="${currentTimetableImgUrl}" alt="Uploaded timetable image" />
      </div>
    </div>
  `;
}

function wireUploadedTimetable(container, navigate, uploaded) {
  const allowed = ['image/jpeg', 'image/png', 'image/webp'];
  const fileInput = container.querySelector('#tt-file-input');

  const handleFile = async (file) => {
    if (!file) return;
    if (!allowed.includes(file.type)) {
      showToast('Please upload a JPG, JPEG, PNG, or WEBP image.', 'error');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      showToast('Image must be smaller than 15 MB.', 'error');
      return;
    }
    try {
      await saveTimetableImage(file);
      showToast('Timetable image saved locally.', 'success');
      renderTimetable(container, navigate);
    } catch (err) {
      showToast(err.message || 'Could not save timetable image.', 'error');
    }
  };

  container.querySelector('#tt-upload-btn')?.addEventListener('click', () => fileInput?.click());
  container.querySelector('#tt-replace-btn')?.addEventListener('click', () => fileInput?.click());
  fileInput?.addEventListener('change', (e) => handleFile(e.target.files?.[0]));

  const dropZone = container.querySelector('#tt-drop-zone');
  if (dropZone) {
    dropZone.addEventListener('dragover', (e) => { e.preventDefault(); dropZone.classList.add('dragover'); });
    dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
    dropZone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropZone.classList.remove('dragover');
      handleFile(e.dataTransfer?.files?.[0]);
    });
  }

  const openZoom = () => {
    if (!uploaded?.blob) return;
    openMediaLightbox({ title: uploaded.name, mimeType: uploaded.mimeType, blobOrUrl: uploaded.blob });
  };
  container.querySelector('#tt-zoom-btn')?.addEventListener('click', openZoom);
  container.querySelector('#tt-image-frame')?.addEventListener('click', openZoom);

  container.querySelector('#tt-delete-img-btn')?.addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: 'Delete timetable image',
      message: 'Remove the uploaded timetable image from local storage?',
      confirmText: 'Delete'
    });
    if (!ok) return;
    await deleteTimetableImage();
    showToast('Timetable image removed.', 'info');
    renderTimetable(container, navigate);
  });
}

/* ==========================================================================
   STUDY PLANNER (Timer, Calendar, Subjects, Analytics, Achievements)
   ========================================================================== */
export function renderStudyPlanner(container, navigate, options = {}) {
  cleanupAcademicView();
  if (options.tab) plannerTab = options.tab;

  container.innerHTML = `
    <div class="view-enter">
      <div class="page-header">
        <div>
          <div class="page-kicker">Focus &amp; rhythm</div>
          <h1 class="page-title">Study Planner</h1>
          <p class="page-subtitle">Stay focused with persistent timers, an interactive calendar, subject tracking, and study streaks.</p>
        </div>
        <div class="page-actions">
          <div class="segmented" role="tablist" aria-label="Study planner sections">
            <button type="button" class="segmented-btn ${plannerTab === 'timer' ? 'active' : ''}" data-pl-tab="timer">Timer</button>
            <button type="button" class="segmented-btn ${plannerTab === 'calendar' ? 'active' : ''}" data-pl-tab="calendar">Calendar</button>
            <button type="button" class="segmented-btn ${plannerTab === 'subjects' ? 'active' : ''}" data-pl-tab="subjects">Subjects</button>
            <button type="button" class="segmented-btn ${plannerTab === 'analytics' ? 'active' : ''}" data-pl-tab="analytics">Analytics</button>
            <button type="button" class="segmented-btn ${plannerTab === 'achievements' ? 'active' : ''}" data-pl-tab="achievements">Achievements</button>
          </div>
        </div>
      </div>
      <div id="planner-body"></div>
    </div>
  `;

  container.querySelectorAll('[data-pl-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      plannerTab = btn.dataset.plTab;
      renderStudyPlanner(container, navigate);
    });
  });

  const body = container.querySelector('#planner-body');
  if (plannerTab === 'timer') renderTimerTab(body, container, navigate);
  else if (plannerTab === 'calendar') renderCalendarTab(body, container, navigate);
  else if (plannerTab === 'subjects') renderSubjectsTab(body, container, navigate);
  else if (plannerTab === 'analytics') renderAnalyticsTab(body);
  else if (plannerTab === 'achievements') renderAchievementsTab(body);
}

/* --- A. Study Timer --- */
function renderTimerTab(body, container, navigate) {
  const state = getState();
  const ts = getTimerState();
  const radius = 108;
  const circumference = 2 * Math.PI * radius;

  const recentSessions = state.studySessions.slice(0, 6);
  const phaseLabel = ts.mode === 'pomodoro'
    ? (ts.phase === 'focus' ? 'Focus session' : ts.phase === 'shortBreak' ? 'Short break (not counted)' : 'Long break (not counted)')
    : ts.mode === 'countdown' ? 'Custom countdown' : 'Open stopwatch';

  body.innerHTML = `
    <div class="planner-timer-grid">
      <div class="card timer-stage">
        <div class="segmented" aria-label="Timer mode">
          <button type="button" class="segmented-btn ${ts.mode === 'pomodoro' ? 'active' : ''}" data-t-mode="pomodoro">Pomodoro</button>
          <button type="button" class="segmented-btn ${ts.mode === 'stopwatch' ? 'active' : ''}" data-t-mode="stopwatch">Stopwatch</button>
          <button type="button" class="segmented-btn ${ts.mode === 'countdown' ? 'active' : ''}" data-t-mode="countdown">Custom</button>
        </div>

        ${ts.mode === 'pomodoro' ? `
          <div class="flex-row" style="justify-content:center;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm ${ts.phase === 'focus' ? 'btn-soft' : 'btn-ghost'}" data-t-phase="focus">Focus (${state.settings.pomodoroFocus}m)</button>
            <button type="button" class="btn btn-sm ${ts.phase === 'shortBreak' ? 'btn-soft' : 'btn-ghost'}" data-t-phase="shortBreak">Short break (${state.settings.pomodoroShortBreak}m)</button>
            <button type="button" class="btn btn-sm ${ts.phase === 'longBreak' ? 'btn-soft' : 'btn-ghost'}" data-t-phase="longBreak">Long break (${state.settings.pomodoroLongBreak}m)</button>
          </div>
        ` : ''}

        ${ts.mode === 'countdown' ? `
          <div class="flex-row" style="justify-content:center;">
            <label class="meta-text" for="custom-min-input">Duration (minutes)</label>
            <input type="number" id="custom-min-input" class="input mono" style="width:96px;text-align:center;" min="1" max="360" value="${ts.customMinutes}" ${ts.status !== 'idle' ? 'disabled' : ''} />
          </div>
        ` : ''}

        <div class="timer-ring-wrap">
          <svg class="timer-ring-svg" viewBox="0 0 240 240">
            <circle class="timer-ring-bg" cx="120" cy="120" r="${radius}"></circle>
            <circle id="timer-ring-fg" class="timer-ring-fg" cx="120" cy="120" r="${radius}"
              stroke-dasharray="${circumference}"
              stroke-dashoffset="${circumference * (1 - getTimerProgressRatio())}"></circle>
          </svg>
          <div class="timer-center">
            <div id="timer-display" class="timer-digits">${formatClock(getDisplaySeconds())}</div>
            <div id="timer-phase-label" class="timer-phase-label">${phaseLabel}</div>
          </div>
        </div>

        <div style="width:100%;max-width:340px;text-align:left;">
          <label class="form-label" for="timer-subject-select">Subject</label>
          <div class="flex-row mt-1">
            <select id="timer-subject-select" class="select" ${ts.status === 'running' ? 'disabled' : ''}>
              <option value="">Select a subject...</option>
              ${state.subjects.map((s) => `<option value="${escapeHtml(s.id)}" ${ts.subjectId === s.id ? 'selected' : ''}>${escapeHtml(s.name)}</option>`).join('')}
            </select>
            <button type="button" class="btn btn-secondary btn-sm" id="timer-add-subject-btn" title="Add new subject">${icon('plus', 15)}</button>
          </div>
          ${!state.subjects.length ? `<div class="meta-text mt-1">Create a subject first to log your study sessions.</div>` : ''}
        </div>

        <div class="timer-controls">
          ${ts.status === 'running'
            ? `<button type="button" class="btn btn-secondary" id="timer-pause-btn">${icon('pause', 16)} Pause</button>`
            : `<button type="button" class="btn btn-primary" id="timer-start-btn">${icon('play', 16)} ${ts.status === 'paused' ? 'Resume' : 'Start'}</button>`
          }
          <button type="button" class="btn btn-secondary" id="timer-reset-btn">${icon('rotate-ccw', 16)} Reset</button>
          ${(ts.status !== 'idle' && !(ts.mode === 'pomodoro' && ts.phase !== 'focus'))
            ? `<button type="button" class="btn btn-soft" id="timer-save-btn">${icon('check', 16)} Finish &amp; Save</button>`
            : ''
          }
        </div>

        <div class="meta-text">Pomodoros completed this session: <strong class="mono">${ts.completedPomodoros || 0}</strong><span class="sep">·</span>Break time is excluded from study totals</div>
      </div>

      <div style="display:flex;flex-direction:column;gap:18px;">
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Log session manually</h3>
              <p class="card-subtitle">Add an offline or past study session</p>
            </div>
          </div>
          <button type="button" class="btn btn-secondary" id="manual-session-btn" style="width:100%;">${icon('plus', 16)} Add manual study session</button>
        </div>

        <div class="card">
          <div class="card-header">
            <h3 class="card-title">Recent sessions</h3>
            <span class="meta-text tabular">${state.studySessions.length} total</span>
          </div>
          ${recentSessions.length
            ? `<div class="divider-list">${recentSessions.map((s) => `
                <div class="divider-row">
                  <div>
                    <div class="flex-row">
                      <span class="subject-dot" style="background:${escapeHtml(getSubjectColor(s.subjectId))}"></span>
                      <strong>${escapeHtml(getSubjectName(s.subjectId))}</strong>
                    </div>
                    <div class="inline-meta mt-1">
                      <span>${formatDateShort(s.date)}</span>
                      <span class="sep">·</span>
                      <span>${escapeHtml(s.mode)}</span>
                      ${s.startTime ? `<span class="sep">·</span><span class="mono">${escapeHtml(s.startTime)}${s.endTime ? '–' + escapeHtml(s.endTime) : ''}</span>` : ''}
                    </div>
                  </div>
                  <div class="flex-row">
                    <span class="mono" style="font-weight:600;">${formatDuration(s.durationSeconds)}</span>
                    <button type="button" class="icon-btn" data-del-session="${escapeHtml(s.id)}" aria-label="Delete session">${icon('trash', 14)}</button>
                  </div>
                </div>
              `).join('')}</div>`
            : `<p class="meta-text">Completed sessions appear here and automatically update your streaks and charts.</p>`
          }
        </div>
      </div>
    </div>
  `;

  // Subscribe live updates without destroying DOM focus
  timerUnsub = subscribeTimer(() => {
    const disp = body.querySelector('#timer-display');
    const ring = body.querySelector('#timer-ring-fg');
    if (disp && ring) {
      disp.textContent = formatClock(getDisplaySeconds());
      ring.setAttribute('stroke-dashoffset', String(circumference * (1 - getTimerProgressRatio())));
    }
    const cur = getTimerState();
    const hasRunBtn = Boolean(body.querySelector('#timer-pause-btn'));
    if ((cur.status === 'running') !== hasRunBtn) {
      renderTimerTab(body, container, navigate);
    }
  });

  body.querySelectorAll('[data-t-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (setTimerMode(btn.dataset.tMode)) renderTimerTab(body, container, navigate);
    });
  });

  body.querySelectorAll('[data-t-phase]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setPomodoroPhase(btn.dataset.tPhase);
      renderTimerTab(body, container, navigate);
    });
  });

  body.querySelector('#custom-min-input')?.addEventListener('change', (e) => {
    setCustomCountdownMinutes(e.target.value);
    renderTimerTab(body, container, navigate);
  });

  body.querySelector('#timer-subject-select')?.addEventListener('change', (e) => {
    setTimerSubject(e.target.value);
  });

  body.querySelector('#timer-add-subject-btn')?.addEventListener('click', () => {
    openSubjectModal(null, (created) => {
      if (created) setTimerSubject(created.id);
      renderTimerTab(body, container, navigate);
    });
  });

  body.querySelector('#timer-start-btn')?.addEventListener('click', () => {
    if (startTimer()) renderTimerTab(body, container, navigate);
  });
  body.querySelector('#timer-pause-btn')?.addEventListener('click', () => {
    pauseTimer();
    renderTimerTab(body, container, navigate);
  });
  body.querySelector('#timer-reset-btn')?.addEventListener('click', () => {
    resetTimer();
    renderTimerTab(body, container, navigate);
  });
  body.querySelector('#timer-save-btn')?.addEventListener('click', () => {
    finishAndSaveSession();
    renderTimerTab(body, container, navigate);
  });

  body.querySelector('#manual-session-btn')?.addEventListener('click', () => {
    openManualSessionModal(todayKey(), () => renderTimerTab(body, container, navigate));
  });

  body.querySelectorAll('[data-del-session]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: 'Delete study session',
        message: 'Remove this logged study session? Statistics, streaks, and achievements will recalculate.',
        confirmText: 'Delete'
      });
      if (!ok) return;
      deleteStudySession(btn.dataset.delSession);
      showToast('Session deleted.', 'info');
      renderTimerTab(body, container, navigate);
    });
  });
}

function openManualSessionModal(defaultDate, onSaved) {
  const state = getState();
  openModal({
    title: 'Log study session',
    bodyHtml: `
      <form id="manual-sess-form">
        <div class="form-grid">
          <div class="form-field form-field-full">
            <label class="form-label" for="ms-subject">Subject</label>
            <select id="ms-subject" class="select" required>
              <option value="">Select a subject...</option>
              ${state.subjects.map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)}</option>`).join('')}
            </select>
            ${!state.subjects.length ? `<span class="meta-text">Tip: Add a subject in the Subjects tab first, or leave General if needed.</span>` : ''}
          </div>
          <div class="form-field">
            <label class="form-label" for="ms-date">Date</label>
            <input type="date" id="ms-date" class="input mono" value="${escapeHtml(defaultDate || todayKey())}" required />
          </div>
          <div class="form-field">
            <label class="form-label" for="ms-minutes">Duration (minutes)</label>
            <input type="number" id="ms-minutes" class="input mono" min="1" max="720" value="45" required />
          </div>
          <div class="form-field">
            <label class="form-label" for="ms-start">Start time (optional)</label>
            <input type="time" id="ms-start" class="input mono" />
          </div>
          <div class="form-field">
            <label class="form-label" for="ms-end">End time (optional)</label>
            <input type="time" id="ms-end" class="input mono" />
          </div>
          <div class="form-field form-field-full">
            <label class="form-label" for="ms-note">Session note (optional)</label>
            <input id="ms-note" class="input" placeholder="What did you focus on?" />
          </div>
        </div>
        <div id="ms-error" class="form-error mt-1"></div>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" id="ms-cancel">Cancel</button>
          <button type="submit" class="btn btn-primary">Save session</button>
        </div>
      </form>
    `,
    onMount: (el, close) => {
      el.querySelector('#ms-cancel').addEventListener('click', close);
      el.querySelector('#manual-sess-form').addEventListener('submit', (ev) => {
        ev.preventDefault();
        const subjectId = el.querySelector('#ms-subject').value;
        const date = el.querySelector('#ms-date').value || todayKey();
        const minutes = Number(el.querySelector('#ms-minutes').value);
        if (!subjectId && state.subjects.length > 0) {
          el.querySelector('#ms-error').textContent = 'Please select a subject.';
          return;
        }
        if (!minutes || minutes < 1) {
          el.querySelector('#ms-error').textContent = 'Please enter a valid duration in minutes.';
          return;
        }
        const res = logStudySession({
          subjectId,
          date,
          startTime: el.querySelector('#ms-start').value,
          endTime: el.querySelector('#ms-end').value,
          durationSeconds: Math.round(minutes * 60),
          mode: 'manual',
          note: el.querySelector('#ms-note').value.trim()
        });
        close();
        showToast(`Logged ${minutes} min study session.`, 'success');
        if (res.newlyUnlocked.length) {
          triggerCelebration();
          showToast(`Achievement unlocked: ${res.newlyUnlocked.join(', ')}`, 'success');
        }
        onSaved();
      });
    }
  });
}

/* --- B. Interactive Study Calendar (Month / Week / Day) --- */
function renderCalendarTab(body, container, navigate) {
  const state = getState();
  const today = todayKey();
  const cursorDate = parseDateKey(calendarCursor) || new Date();
  const year = cursorDate.getFullYear();
  const month = cursorDate.getMonth();

  const getDayData = (dk) => ({
    sessions: state.studySessions.filter((s) => s.date === dk),
    tasks: state.tasks.filter((t) => t.dueDate === dk),
    assignments: state.assignments.filter((a) => a.deadline === dk),
    diary: state.diary.filter((d) => d.date === dk)
  });

  let calendarHtml = '';
  let headingLabel = '';

  if (calendarViewMode === 'month') {
    headingLabel = cursorDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    const firstOfMonth = new Date(year, month, 1);
    const startOffset = (firstOfMonth.getDay() + 6) % 7; // Monday first
    const gridStart = new Date(year, month, 1 - startOffset);

    const cells = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
      const dk = todayKey(d);
      const inMonth = d.getMonth() === month;
      const info = getDayData(dk);
      const totalMins = Math.round(info.sessions.reduce((a, s) => a + s.durationSeconds, 0) / 60);
      const uniqueColors = Array.from(new Set(info.sessions.map((s) => getSubjectColor(s.subjectId)))).slice(0, 4);

      cells.push(`
        <button type="button" class="cal-cell ${inMonth ? '' : 'is-other-month'} ${dk === today ? 'is-today' : ''} ${dk === calendarCursor ? 'is-selected' : ''}" data-cal-select="${dk}">
          <div class="flex-between" style="width:100%;">
            <span class="cal-day-num">${d.getDate()}</span>
            ${totalMins > 0 ? `<span class="meta-text mono" style="font-size:10.5px;">${totalMins}m</span>` : ''}
          </div>
          <div class="cal-indicators">
            ${uniqueColors.map((c) => `<span class="cal-ind-study" style="background:${escapeHtml(c)}" title="Study session"></span>`).join('')}
            ${(info.tasks.length || info.assignments.length) ? `<span class="cal-ind-deadline" title="Task/assignment deadline"></span>` : ''}
            ${info.diary.length ? `<span class="cal-ind-diary" title="Diary entry"></span>` : ''}
          </div>
        </button>
      `);
    }

    calendarHtml = `
      <div class="calendar-weekdays">
        ${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((w) => `<div class="calendar-weekday">${w}</div>`).join('')}
      </div>
      <div class="calendar-grid">${cells.join('')}</div>
    `;
  } else if (calendarViewMode === 'week') {
    const wkStart = getWeekStartKey(calendarCursor);
    const wkEnd = addDays(wkStart, 6);
    headingLabel = `${formatDateShort(wkStart)} – ${formatDateShort(wkEnd)}`;
    const days = Array.from({ length: 7 }, (_, i) => addDays(wkStart, i));
    calendarHtml = `
      <div class="divider-list">
        ${days.map((dk) => {
          const info = getDayData(dk);
          const mins = Math.round(info.sessions.reduce((a, s) => a + s.durationSeconds, 0) / 60);
          return `
            <button type="button" class="divider-row" style="width:100%;text-align:left;" data-cal-select="${dk}">
              <div>
                <strong>${formatDateLong(dk)}</strong>
                <div class="inline-meta mt-1">
                  <span>${info.sessions.length} sessions (${mins}m)</span>
                  <span class="sep">·</span>
                  <span>${info.tasks.length} tasks</span>
                  <span class="sep">·</span>
                  <span>${info.assignments.length} assignments</span>
                  ${info.diary.length ? `<span class="sep">·</span><span>${info.diary.length} diary</span>` : ''}
                </div>
              </div>
              <span class="meta-text">${dk === today ? 'Today' : ''}</span>
            </button>
          `;
        }).join('')}
      </div>
    `;
  } else {
    headingLabel = formatDateLong(calendarCursor);
    const info = getDayData(calendarCursor);
    const totalSec = info.sessions.reduce((a, s) => a + s.durationSeconds, 0);
    calendarHtml = `
      <div class="stat-value mb-2">${formatDuration(totalSec)} <span class="meta-text" style="font-family:var(--font-body);">studied</span></div>
      ${info.sessions.length ? info.sessions.map((s) => `
        <div class="divider-row">
          <div class="flex-row">
            <span class="subject-dot" style="background:${escapeHtml(getSubjectColor(s.subjectId))}"></span>
            <span><strong>${escapeHtml(getSubjectName(s.subjectId))}</strong>${s.note ? ` · ${escapeHtml(s.note)}` : ''}</span>
          </div>
          <span class="mono">${formatDuration(s.durationSeconds)}</span>
        </div>
      `).join('') : '<p class="meta-text">No study sessions logged on this day.</p>'}
    `;
  }

  const sel = getDayData(calendarCursor);
  body.innerHTML = `
    <div class="calendar-layout">
      <div class="card">
        <div class="calendar-toolbar">
          <div class="flex-row">
            <button type="button" class="icon-btn" id="cal-prev" aria-label="Previous">${icon('chevron-left', 18)}</button>
            <h2 class="calendar-month-title">${escapeHtml(headingLabel)}</h2>
            <button type="button" class="icon-btn" id="cal-next" aria-label="Next">${icon('chevron-right', 18)}</button>
          </div>
          <div class="flex-row" style="flex-wrap:wrap;">
            <button type="button" class="btn btn-secondary btn-sm" id="cal-today-btn">Today</button>
            <div class="segmented">
              <button type="button" class="segmented-btn ${calendarViewMode === 'month' ? 'active' : ''}" data-cal-view="month">Month</button>
              <button type="button" class="segmented-btn ${calendarViewMode === 'week' ? 'active' : ''}" data-cal-view="week">Week</button>
              <button type="button" class="segmented-btn ${calendarViewMode === 'day' ? 'active' : ''}" data-cal-view="day">Day</button>
            </div>
          </div>
        </div>
        ${calendarHtml}
        <div class="cal-legend">
          <span class="cal-legend-item"><span class="cal-ind-study" style="background:var(--accent)"></span> Study session (subject color)</span>
          <span class="cal-legend-item"><span class="cal-ind-deadline"></span> Task / Assignment deadline</span>
          <span class="cal-legend-item"><span class="cal-ind-diary"></span> Diary entry</span>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">${escapeHtml(formatDateShort(calendarCursor))}</h3>
            <p class="card-subtitle">${calendarCursor === today ? 'Today' : formatDateLong(calendarCursor).split(',')[0]}</p>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="cal-add-session">${icon('plus', 15)} Add session</button>
        </div>

        <div class="mb-2">
          <div class="form-label mb-2">Study sessions (${sel.sessions.length})</div>
          ${sel.sessions.length ? sel.sessions.map((s) => `
            <div class="divider-row">
              <div>
                <div class="flex-row">
                  <span class="subject-dot" style="background:${escapeHtml(getSubjectColor(s.subjectId))}"></span>
                  <strong>${escapeHtml(getSubjectName(s.subjectId))}</strong>
                </div>
                ${s.note ? `<div class="meta-text mt-1">${escapeHtml(s.note)}</div>` : ''}
              </div>
              <span class="mono">${formatDuration(s.durationSeconds)}</span>
            </div>
          `).join('') : '<p class="meta-text">No study sessions on this date.</p>'}
        </div>

        <div class="mt-3">
          <div class="form-label mb-2">Deadlines (${sel.tasks.length + sel.assignments.length})</div>
          ${(sel.tasks.length + sel.assignments.length)
            ? `
              ${sel.assignments.map((a) => `
                <div class="divider-row">
                  <div>
                    <strong>${escapeHtml(a.title)}</strong>
                    <div class="meta-text">Assignment · ${escapeHtml(getAssignmentEffectiveStatus(a))}</div>
                  </div>
                </div>
              `).join('')}
              ${sel.tasks.map((t) => `
                <div class="divider-row">
                  <div>
                    <strong style="${t.completed ? 'text-decoration:line-through;color:var(--text-muted);' : ''}">${escapeHtml(t.title)}</strong>
                    <div class="meta-text">Task · ${t.completed ? 'Completed' : t.priority + ' priority'}</div>
                  </div>
                </div>
              `).join('')}
            `
            : '<p class="meta-text">No deadlines due on this date.</p>'
          }
        </div>

        <div class="mt-3">
          <div class="form-label mb-2">Diary entries (${sel.diary.length})</div>
          ${sel.diary.length ? sel.diary.map((d) => `
            <div class="divider-row">
              <div><strong>${escapeHtml(d.mood || '')} ${escapeHtml(d.title)}</strong></div>
              <button type="button" class="text-btn" data-go-diary>Open</button>
            </div>
          `).join('') : '<p class="meta-text">No diary entry written on this date.</p>'}
        </div>
      </div>
    </div>
  `;

  body.querySelectorAll('[data-cal-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      calendarViewMode = btn.dataset.calView;
      renderCalendarTab(body, container, navigate);
    });
  });

  body.querySelector('#cal-prev').addEventListener('click', () => {
    if (calendarViewMode === 'month') {
      const d = new Date(year, month - 1, 1);
      calendarCursor = todayKey(d);
    } else if (calendarViewMode === 'week') {
      calendarCursor = addDays(calendarCursor, -7);
    } else {
      calendarCursor = addDays(calendarCursor, -1);
    }
    renderCalendarTab(body, container, navigate);
  });

  body.querySelector('#cal-next').addEventListener('click', () => {
    if (calendarViewMode === 'month') {
      const d = new Date(year, month + 1, 1);
      calendarCursor = todayKey(d);
    } else if (calendarViewMode === 'week') {
      calendarCursor = addDays(calendarCursor, 7);
    } else {
      calendarCursor = addDays(calendarCursor, 1);
    }
    renderCalendarTab(body, container, navigate);
  });

  body.querySelector('#cal-today-btn').addEventListener('click', () => {
    calendarCursor = todayKey();
    renderCalendarTab(body, container, navigate);
  });

  body.querySelectorAll('[data-cal-select]').forEach((btn) => {
    btn.addEventListener('click', () => {
      calendarCursor = btn.dataset.calSelect;
      renderCalendarTab(body, container, navigate);
    });
  });

  body.querySelector('#cal-add-session').addEventListener('click', () => {
    openManualSessionModal(calendarCursor, () => renderCalendarTab(body, container, navigate));
  });

  body.querySelectorAll('[data-go-diary]').forEach((btn) => {
    btn.addEventListener('click', () => navigate('diary'));
  });
}

/* --- C. Subject Management --- */
function renderSubjectsTab(body, container, navigate) {
  const state = getState();
  body.innerHTML = `
    <div class="card">
      <div class="flex-between mb-3">
        <div>
          <h3 class="card-title">Your subjects</h3>
          <p class="card-subtitle">Subject colors stay consistent across calendars, notes, assignments, and charts.</p>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="add-subject-btn">${icon('plus', 15)} Add subject</button>
      </div>
      ${state.subjects.length ? `
        <div class="subjects-grid">
          ${state.subjects.map((s) => {
            const sec = getTotalStudySeconds((x) => x.subjectId === s.id);
            const sessCount = state.studySessions.filter((x) => x.subjectId === s.id).length;
            return `
              <div class="subject-card">
                <div class="flex-between">
                  <div class="flex-row">
                    <span class="subject-dot" style="width:12px;height:12px;background:${escapeHtml(s.color)}"></span>
                    <strong style="font-size:15.5px;">${escapeHtml(s.name)}</strong>
                  </div>
                  <div class="flex-row">
                    <button type="button" class="icon-btn" data-edit-subj="${escapeHtml(s.id)}" aria-label="Edit subject">${icon('edit', 15)}</button>
                    <button type="button" class="icon-btn" data-del-subj="${escapeHtml(s.id)}" aria-label="Delete subject">${icon('trash', 15)}</button>
                  </div>
                </div>
                <div>
                  <div class="stat-value">${formatDuration(sec)}</div>
                  <div class="meta-text mt-1">${sessCount} completed ${sessCount === 1 ? 'session' : 'sessions'}</div>
                </div>
                <button type="button" class="btn btn-soft btn-sm" data-study-subj="${escapeHtml(s.id)}">${icon('play', 14)} Study now</button>
              </div>
            `;
          }).join('')}
        </div>
      ` : emptyState({
        iconName: 'book-open',
        title: 'No subjects yet',
        description: 'Add your courses or exam topics to organize timers, notes, assignments, and study analytics.',
        actionHtml: `<button type="button" class="btn btn-primary" id="empty-add-subj">${icon('plus', 16)} Add first subject</button>`
      })}
    </div>
  `;

  const openAdd = () => openSubjectModal(null, () => renderSubjectsTab(body, container, navigate));
  body.querySelector('#add-subject-btn')?.addEventListener('click', openAdd);
  body.querySelector('#empty-add-subj')?.addEventListener('click', openAdd);

  body.querySelectorAll('[data-edit-subj]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const s = getSubjectById(btn.dataset.editSubj);
      if (s) openSubjectModal(s, () => renderSubjectsTab(body, container, navigate));
    });
  });

  body.querySelectorAll('[data-study-subj]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setTimerSubject(btn.dataset.studySubj);
      plannerTab = 'timer';
      renderStudyPlanner(container, navigate);
    });
  });

  body.querySelectorAll('[data-del-subj]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const s = getSubjectById(btn.dataset.delSubj);
      if (!s) return;
      const ok = await confirmDialog({
        title: 'Delete subject',
        message: `Delete "${s.name}"? Existing sessions and notes will remain labeled General.`,
        confirmText: 'Delete'
      });
      if (!ok) return;
      state.subjects = state.subjects.filter((x) => x.id !== s.id);
      saveState();
      showToast('Subject deleted.', 'info');
      renderSubjectsTab(body, container, navigate);
    });
  });
}

export function openSubjectModal(existing, onSaved) {
  const state = getState();
  let selectedColor = existing?.color || PASTEL_SUBJECT_COLORS[state.subjects.length % PASTEL_SUBJECT_COLORS.length].hex;

  openModal({
    title: existing ? 'Edit subject' : 'Add subject',
    bodyHtml: `
      <form id="subject-form">
        <div class="form-field mb-2">
          <label class="form-label" for="subj-name">Subject name</label>
          <input id="subj-name" class="input" value="${escapeHtml(existing?.name || '')}" placeholder="e.g., Organic Chemistry" required />
        </div>
        <div class="form-field">
          <label class="form-label">Subject color</label>
          <div class="color-swatches">
            ${PASTEL_SUBJECT_COLORS.map((c) => `
              <button type="button" class="color-swatch ${c.hex === selectedColor ? 'selected' : ''}" data-color="${c.hex}" style="background:${c.hex}" aria-label="${c.name}"></button>
            `).join('')}
          </div>
        </div>
        <div id="subj-err" class="form-error mt-1"></div>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" id="subj-cancel">Cancel</button>
          <button type="submit" class="btn btn-primary">${existing ? 'Update subject' : 'Create subject'}</button>
        </div>
      </form>
    `,
    onMount: (el, close) => {
      el.querySelectorAll('.color-swatch').forEach((sw) => {
        sw.addEventListener('click', () => {
          selectedColor = sw.dataset.color;
          el.querySelectorAll('.color-swatch').forEach((x) => x.classList.toggle('selected', x === sw));
        });
      });
      el.querySelector('#subj-cancel').addEventListener('click', close);
      el.querySelector('#subject-form').addEventListener('submit', (ev) => {
        ev.preventDefault();
        const name = el.querySelector('#subj-name').value.trim();
        if (!name) {
          el.querySelector('#subj-err').textContent = 'Please enter a subject name.';
          return;
        }
        const dup = state.subjects.find((s) => s.name.toLowerCase() === name.toLowerCase() && (!existing || s.id !== existing.id));
        if (dup) {
          el.querySelector('#subj-err').textContent = 'That subject already exists.';
          return;
        }
        let saved = existing;
        if (existing) {
          existing.name = name;
          existing.color = selectedColor;
          showToast('Subject updated.', 'success');
        } else {
          saved = { id: createId('subj'), name, color: selectedColor, createdAt: new Date().toISOString() };
          state.subjects.push(saved);
          showToast('Subject added.', 'success');
        }
        saveState();
        close();
        onSaved(saved);
      });
    }
  });
}

/* --- D. Study Analytics --- */
function renderAnalyticsTab(body) {
  const state = getState();
  const today = todayKey();
  const streaks = computeStreaks();
  const rangeFn = (s) => {
    if (analyticsRange === 'daily') return s.date === today;
    if (analyticsRange === 'weekly') return s.date >= addDays(today, -6) && s.date <= today;
    if (analyticsRange === 'monthly') return s.date >= addDays(today, -29) && s.date <= today;
    return s.date >= `${new Date().getFullYear()}-01-01`;
  };
  const filtered = state.studySessions.filter(rangeFn);
  const totalSec = filtered.reduce((a, s) => a + s.durationSeconds, 0);
  const denomDays = analyticsRange === 'daily' ? 1 : analyticsRange === 'weekly' ? 7 : analyticsRange === 'monthly' ? 30 : Math.max(1, Math.ceil((new Date() - new Date(new Date().getFullYear(), 0, 1)) / 86400000));

  const bySubject = {};
  for (const s of filtered) {
    const k = s.subjectId || '__general';
    bySubject[k] = (bySubject[k] || 0) + s.durationSeconds;
  }
  const topSubjEntry = Object.entries(bySubject).sort((a, b) => b[1] - a[1])[0];
  const topSubjName = topSubjEntry ? (topSubjEntry[0] === '__general' ? 'General' : getSubjectName(topSubjEntry[0])) : '—';

  body.innerHTML = `
    <div class="toolbar-row">
      <div class="segmented">
        <button type="button" class="segmented-btn ${analyticsRange === 'daily' ? 'active' : ''}" data-an-range="daily">Daily</button>
        <button type="button" class="segmented-btn ${analyticsRange === 'weekly' ? 'active' : ''}" data-an-range="weekly">Weekly</button>
        <button type="button" class="segmented-btn ${analyticsRange === 'monthly' ? 'active' : ''}" data-an-range="monthly">Monthly</button>
        <button type="button" class="segmented-btn ${analyticsRange === 'yearly' ? 'active' : ''}" data-an-range="yearly">Yearly</button>
      </div>
      <div class="meta-text">All metrics computed live from your saved study sessions.</div>
    </div>

    <div class="stats-grid-4">
      <div class="stat-card">
        <span class="stat-label">Study time (${analyticsRange})</span>
        <span class="stat-value">${formatDuration(totalSec)}</span>
        <span class="stat-hint">${filtered.length} completed sessions</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Average daily study</span>
        <span class="stat-value">${formatDuration(totalSec / denomDays)}</span>
        <span class="stat-hint">Over ${denomDays} ${denomDays === 1 ? 'day' : 'days'}</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Most studied subject</span>
        <span class="stat-value" style="font-size:21px;">${escapeHtml(topSubjName)}</span>
        <span class="stat-hint">${topSubjEntry ? formatDuration(topSubjEntry[1]) : 'No sessions yet'}</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Consistency (30 days)</span>
        <span class="stat-value">${streaks.monthlyConsistency}%</span>
        <span class="stat-hint">${streaks.monthlyActiveDays} active days</span>
      </div>
    </div>

    <div class="dash-grid-2">
      <div class="card">
        <div class="card-header"><h3 class="card-title">Study trend (${analyticsRange})</h3></div>
        <div class="chart-box"><canvas id="planner-trend-chart"></canvas></div>
      </div>
      <div class="card">
        <div class="card-header"><h3 class="card-title">Subject distribution</h3></div>
        <div class="chart-box"><canvas id="planner-subject-chart"></canvas></div>
      </div>
    </div>
  `;

  body.querySelectorAll('[data-an-range]').forEach((btn) => {
    btn.addEventListener('click', () => {
      analyticsRange = btn.dataset.anRange;
      renderAnalyticsTab(body);
    });
  });

  // Render Trend Chart
  if (analyticsRange === 'daily') {
    const labels = ['Morning', 'Afternoon', 'Evening', 'Night'];
    const vals = [0, 0, 0, 0];
    filtered.forEach((s) => {
      const hr = s.startTime ? Number(s.startTime.split(':')[0]) : 12;
      const bucket = hr < 12 ? 0 : hr < 17 ? 1 : hr < 21 ? 2 : 3;
      vals[bucket] += s.durationSeconds / 3600;
    });
    renderBarChart('planner-trend-chart', { labels, values: vals.map((v) => Number(v.toFixed(2))) });
  } else if (analyticsRange === 'weekly') {
    const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
    renderBarChart('planner-trend-chart', {
      labels: days.map((dk) => parseDateKey(dk).toLocaleDateString(undefined, { weekday: 'short' })),
      values: days.map((dk) => Number((getTotalStudySeconds((s) => s.date === dk) / 3600).toFixed(2)))
    });
  } else if (analyticsRange === 'monthly') {
    const days = Array.from({ length: 30 }, (_, i) => addDays(today, i - 29));
    renderLineChart('planner-trend-chart', {
      labels: days.map((dk) => dk.slice(5)),
      values: days.map((dk) => Number((getTotalStudySeconds((s) => s.date === dk) / 3600).toFixed(2)))
    });
  } else {
    const yr = new Date().getFullYear();
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const vals = months.map((_, m) => {
      const prefix = `${yr}-${String(m + 1).padStart(2, '0')}`;
      return Number((getTotalStudySeconds((s) => (s.date || '').startsWith(prefix)) / 3600).toFixed(2));
    });
    renderBarChart('planner-trend-chart', { labels: months, values: vals });
  }

  // Subject Doughnut
  const entries = Object.entries(bySubject);
  renderDoughnutChart('planner-subject-chart', {
    labels: entries.map(([k]) => (k === '__general' ? 'General' : getSubjectName(k))),
    values: entries.map(([, sec]) => Number((sec / 3600).toFixed(2))),
    colors: entries.map(([k]) => (k === '__general' ? '#A98CD1' : getSubjectColor(k))),
    emptyLabel: 'No study sessions in this range'
  });
}

/* --- E. Gamification: Streaks, Goals & Achievements --- */
function renderAchievementsTab(body) {
  const state = getState();
  const streaks = computeStreaks();
  const today = todayKey();
  const weekStart = getWeekStartKey(today);
  const todayMins = Math.round(getTotalStudySeconds((s) => s.date === today) / 60);
  const weekMins = Math.round(getTotalStudySeconds((s) => s.date >= weekStart && s.date <= today) / 60);
  const dailyGoal = Number(state.settings.dailyGoalMinutes) || 120;
  const weeklyGoal = Number(state.settings.weeklyGoalMinutes) || 840;
  const unlockedCount = ACHIEVEMENT_DEFINITIONS.filter((a) => Boolean(state.unlockedAchievements[a.id])).length;

  body.innerHTML = `
    <div class="stats-grid-4">
      <div class="stat-card">
        <span class="stat-label">Current streak</span>
        <span class="stat-value">${streaks.currentStreak} days</span>
        <span class="stat-hint">Consecutive days studied</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Longest streak</span>
        <span class="stat-value">${streaks.longestStreak} days</span>
        <span class="stat-hint">Personal record</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Total study days</span>
        <span class="stat-value">${streaks.totalStudyDays}</span>
        <span class="stat-hint">Weekly consistency: ${streaks.weeklyConsistency}%</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Badges unlocked</span>
        <span class="stat-value">${unlockedCount} / ${ACHIEVEMENT_DEFINITIONS.length}</span>
        <span class="stat-hint">Earned from real activity</span>
      </div>
    </div>

    <div class="card mb-3">
      <h3 class="card-title mb-2">Study goals</h3>
      <div class="goal-row">
        <div class="goal-row-head">
          <span>Daily goal</span>
          <span class="mono">${todayMins} / ${dailyGoal} min (${Math.min(100, Math.round((todayMins / Math.max(1, dailyGoal)) * 100))}%)</span>
        </div>
        <div class="progress-track"><div class="progress-fill" style="width:${Math.min(100, (todayMins / Math.max(1, dailyGoal)) * 100)}%"></div></div>
      </div>
      <div class="goal-row">
        <div class="goal-row-head">
          <span>Weekly goal</span>
          <span class="mono">${weekMins} / ${weeklyGoal} min (${Math.min(100, Math.round((weekMins / Math.max(1, weeklyGoal)) * 100))}%)</span>
        </div>
        <div class="progress-track"><div class="progress-fill" style="width:${Math.min(100, (weekMins / Math.max(1, weeklyGoal)) * 100)}%"></div></div>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">Achievement badges</h3>
          <p class="card-subtitle">Badges unlock automatically when you reach genuine study milestones.</p>
        </div>
      </div>
      <div class="badges-grid">
        ${ACHIEVEMENT_DEFINITIONS.map((b) => {
          const unlockedAt = state.unlockedAchievements[b.id];
          return `
            <div class="badge-card ${unlockedAt ? 'unlocked' : ''}">
              <div class="badge-icon">${icon(b.icon, 20)}</div>
              <strong style="font-size:15px;">${escapeHtml(b.title)}</strong>
              <p class="meta-text">${escapeHtml(b.desc)}</p>
              <span class="meta-text">${unlockedAt ? `Unlocked ${formatDateShort(unlockedAt)}` : 'Locked'}</span>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

/* Persistent Study Timer Engine (Stopwatch, Pomodoro, Custom Countdown)
   - Uses real Date.now() deltas so navigating between pages never resets or drifts.
   - Break time is strictly excluded from logged study time.
   - Persists active state in LocalStorage. */
import { getState, logStudySession } from './storage.js';
import { todayKey, showToast, formatClock, triggerCelebration } from './ui.js';

const TIMER_KEY = 'student_productivity_timer_v1';

const defaultTimer = () => ({
  mode: 'pomodoro', // 'stopwatch' | 'pomodoro' | 'countdown'
  phase: 'focus',   // 'focus' | 'shortBreak' | 'longBreak'
  subjectId: '',
  status: 'idle',   // 'idle' | 'running' | 'paused'
  startedAt: null,  // ms timestamp of current running segment
  sessionStartClock: '', // HH:MM of initial start
  accumulatedMs: 0, // elapsed ms from paused segments
  targetSeconds: 25 * 60,
  customMinutes: 30,
  completedPomodoros: 0
});

let timerState = loadTimer();
let tickInterval = null;
const listeners = new Set();

function loadTimer() {
  try {
    const raw = localStorage.getItem(TIMER_KEY);
    if (!raw) return defaultTimer();
    return { ...defaultTimer(), ...JSON.parse(raw) };
  } catch {
    return defaultTimer();
  }
}

function persistTimer() {
  try {
    localStorage.setItem(TIMER_KEY, JSON.stringify(timerState));
  } catch {
    /* ignore */
  }
}

function hhmmNow() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function getTimerState() {
  return timerState;
}

export function getElapsedSeconds() {
  let ms = timerState.accumulatedMs || 0;
  if (timerState.status === 'running' && timerState.startedAt) {
    ms += Math.max(0, Date.now() - timerState.startedAt);
  }
  return Math.floor(ms / 1000);
}

export function getDisplaySeconds() {
  const elapsed = getElapsedSeconds();
  if (timerState.mode === 'stopwatch') return elapsed;
  return Math.max(0, timerState.targetSeconds - elapsed);
}

export function getTimerProgressRatio() {
  if (timerState.mode === 'stopwatch') {
    return (getElapsedSeconds() % 3600) / 3600;
  }
  if (!timerState.targetSeconds) return 0;
  return Math.min(1, getElapsedSeconds() / timerState.targetSeconds);
}

export function subscribeTimer(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emit() {
  updateGlobalTimerIndicators();
  listeners.forEach((fn) => {
    try { fn(timerState); } catch (e) { console.error(e); }
  });
}

export function updateGlobalTimerIndicators() {
  const isActive = timerState.status === 'running' || timerState.status === 'paused';
  const sidebarW = document.getElementById('sidebar-timer-widget');
  const sidebarDisp = document.getElementById('sidebar-timer-display');
  const headerChip = document.getElementById('header-timer-btn');
  const headerText = document.getElementById('header-timer-text');
  const clock = formatClock(getDisplaySeconds());

  if (sidebarW && sidebarDisp) {
    sidebarW.hidden = !isActive;
    sidebarDisp.textContent = clock;
  }
  if (headerChip && headerText) {
    headerChip.hidden = !isActive;
    headerText.textContent = clock;
  }
}

function getPhaseDurationSeconds(phase) {
  const s = getState().settings;
  if (phase === 'shortBreak') return Math.max(1, Number(s.pomodoroShortBreak) || 5) * 60;
  if (phase === 'longBreak') return Math.max(1, Number(s.pomodoroLongBreak) || 15) * 60;
  return Math.max(1, Number(s.pomodoroFocus) || 25) * 60;
}

export function syncPomodoroDefaultsIfIdle() {
  if (timerState.status === 'idle' && timerState.mode === 'pomodoro') {
    timerState.targetSeconds = getPhaseDurationSeconds(timerState.phase);
    persistTimer();
    emit();
  }
}

export function setTimerMode(mode) {
  if (timerState.status === 'running') {
    showToast('Pause or finish your active timer before switching modes.', 'info');
    return false;
  }
  timerState.mode = mode;
  timerState.phase = 'focus';
  timerState.status = 'idle';
  timerState.accumulatedMs = 0;
  timerState.startedAt = null;
  if (mode === 'pomodoro') {
    timerState.targetSeconds = getPhaseDurationSeconds('focus');
  } else if (mode === 'countdown') {
    timerState.targetSeconds = Math.max(1, Number(timerState.customMinutes) || 30) * 60;
  } else {
    timerState.targetSeconds = 0;
  }
  persistTimer();
  emit();
  return true;
}

export function setPomodoroPhase(phase) {
  if (timerState.status === 'running') {
    showToast('Pause or reset before switching phases.', 'info');
    return;
  }
  timerState.phase = phase;
  timerState.status = 'idle';
  timerState.accumulatedMs = 0;
  timerState.startedAt = null;
  timerState.targetSeconds = getPhaseDurationSeconds(phase);
  persistTimer();
  emit();
}

export function setTimerSubject(subjectId) {
  timerState.subjectId = subjectId;
  persistTimer();
  emit();
}

export function setCustomCountdownMinutes(minutes) {
  const safe = Math.min(360, Math.max(1, Math.round(Number(minutes) || 30)));
  timerState.customMinutes = safe;
  if (timerState.mode === 'countdown' && timerState.status === 'idle') {
    timerState.targetSeconds = safe * 60;
  }
  persistTimer();
  emit();
}

export function startTimer() {
  if (timerState.phase === 'focus' && !timerState.subjectId) {
    showToast('Please select a subject before starting a study session.', 'error');
    return false;
  }
  if (timerState.status === 'running') return true;
  if (timerState.status === 'idle') {
    timerState.sessionStartClock = hhmmNow();
  }
  timerState.status = 'running';
  timerState.startedAt = Date.now();
  persistTimer();
  ensureTicking();
  emit();
  return true;
}

export function pauseTimer() {
  if (timerState.status !== 'running') return;
  timerState.accumulatedMs += Math.max(0, Date.now() - (timerState.startedAt || Date.now()));
  timerState.startedAt = null;
  timerState.status = 'paused';
  persistTimer();
  stopTicking();
  emit();
}

export function resetTimer() {
  timerState.status = 'idle';
  timerState.startedAt = null;
  timerState.accumulatedMs = 0;
  timerState.sessionStartClock = '';
  if (timerState.mode === 'pomodoro') {
    timerState.targetSeconds = getPhaseDurationSeconds(timerState.phase);
  } else if (timerState.mode === 'countdown') {
    timerState.targetSeconds = Math.max(1, timerState.customMinutes) * 60;
  }
  persistTimer();
  stopTicking();
  emit();
}

export function finishAndSaveSession() {
  const isBreak = timerState.mode === 'pomodoro' && timerState.phase !== 'focus';
  const elapsed = getElapsedSeconds();
  if (isBreak) {
    resetTimer();
    showToast('Break finished. Ready for your next focus session.', 'info');
    return null;
  }
  if (elapsed < 10) {
    showToast('Study for at least 10 seconds to save a session.', 'info');
    return null;
  }
  const result = logStudySession({
    subjectId: timerState.subjectId,
    date: todayKey(),
    startTime: timerState.sessionStartClock || hhmmNow(),
    endTime: hhmmNow(),
    durationSeconds: elapsed,
    mode: timerState.mode,
    pomodoroCount: timerState.mode === 'pomodoro' ? 1 : 0
  });
  resetTimer();
  showToast(`Saved ${Math.max(1, Math.round(elapsed / 60))} min study session.`, 'success');
  if (result.newlyUnlocked.length) {
    triggerCelebration();
    showToast(`Achievement unlocked: ${result.newlyUnlocked.join(', ')}`, 'success');
  }
  return result;
}

function handleCountdownComplete() {
  stopTicking();
  if (timerState.mode === 'pomodoro') {
    if (timerState.phase === 'focus') {
      const duration = timerState.targetSeconds;
      timerState.completedPomodoros = (timerState.completedPomodoros || 0) + 1;
      const result = logStudySession({
        subjectId: timerState.subjectId,
        date: todayKey(),
        startTime: timerState.sessionStartClock || hhmmNow(),
        endTime: hhmmNow(),
        durationSeconds: duration,
        mode: 'pomodoro',
        pomodoroCount: 1
      });
      // Advance automatically to break (break time NOT counted as study time)
      const nextPhase = timerState.completedPomodoros % 4 === 0 ? 'longBreak' : 'shortBreak';
      timerState.phase = nextPhase;
      timerState.status = 'idle';
      timerState.startedAt = null;
      timerState.accumulatedMs = 0;
      timerState.targetSeconds = getPhaseDurationSeconds(nextPhase);
      persistTimer();
      emit();
      showToast('Pomodoro completed and logged! Take a break.', 'success');
      if (result.newlyUnlocked.length) {
        triggerCelebration();
        showToast(`Achievement unlocked: ${result.newlyUnlocked.join(', ')}`, 'success');
      }
    } else {
      // Break completed — do not log break time
      timerState.phase = 'focus';
      timerState.status = 'idle';
      timerState.startedAt = null;
      timerState.accumulatedMs = 0;
      timerState.targetSeconds = getPhaseDurationSeconds('focus');
      persistTimer();
      emit();
      showToast('Break complete. Ready for another focus block!', 'info');
    }
  } else if (timerState.mode === 'countdown') {
    const duration = timerState.targetSeconds;
    const result = logStudySession({
      subjectId: timerState.subjectId,
      date: todayKey(),
      startTime: timerState.sessionStartClock || hhmmNow(),
      endTime: hhmmNow(),
      durationSeconds: duration,
      mode: 'countdown'
    });
    resetTimer();
    showToast('Countdown complete! Study session saved.', 'success');
    if (result.newlyUnlocked.length) {
      triggerCelebration();
      showToast(`Achievement unlocked: ${result.newlyUnlocked.join(', ')}`, 'success');
    }
  }
}

function tick() {
  if (timerState.status !== 'running') {
    stopTicking();
    return;
  }
  if (timerState.mode !== 'stopwatch' && getDisplaySeconds() <= 0) {
    handleCountdownComplete();
    return;
  }
  emit();
}

function ensureTicking() {
  if (tickInterval) return;
  tickInterval = setInterval(tick, 500);
}

function stopTicking() {
  if (tickInterval) {
    clearInterval(tickInterval);
    tickInterval = null;
  }
}

export function initTimer() {
  if (timerState.status === 'running') {
    if (timerState.mode !== 'stopwatch' && getDisplaySeconds() <= 0) {
      handleCountdownComplete();
    } else {
      ensureTicking();
    }
  }
  updateGlobalTimerIndicators();
}

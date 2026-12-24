/* Centralized LocalStorage Layer, Streak Engine, Achievements & Notifications */
import { todayKey, addDays, parseDateKey } from './ui.js';
import { buildDemoDataset } from './demo-data.js';

const STORAGE_KEY = 'student_productivity_organizer_v1';

export const PASTEL_SUBJECT_COLORS = [
  { name: 'Lavender', hex: '#A98CD1' },
  { name: 'Dusty Pink', hex: '#D494A8' },
  { name: 'Pastel Blue', hex: '#7FAFD1' },
  { name: 'Sage Green', hex: '#88AB82' },
  { name: 'Soft Peach', hex: '#DCA27E' },
  { name: 'Butter Cream', hex: '#D4B86A' },
  { name: 'Periwinkle', hex: '#8C9AD6' },
  { name: 'Clay Rose', hex: '#B88989' }
];

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export const QUOTE_CATEGORIES = [
  'Consistency',
  'Discipline',
  'Learning',
  'Growth',
  'Confidence',
  'Productivity',
  'Success'
];

export const PREDEFINED_QUOTES = [
  { id: 'q-1', text: 'Small daily improvements over time lead to remarkable results.', author: 'Anonymous', category: 'Consistency', favorite: false, custom: false },
  { id: 'q-2', text: 'Discipline is choosing between what you want now and what you want most.', author: 'Abraham Lincoln', category: 'Discipline', favorite: false, custom: false },
  { id: 'q-3', text: 'Tell me and I forget. Teach me and I remember. Involve me and I learn.', author: 'Benjamin Franklin', category: 'Learning', favorite: false, custom: false },
  { id: 'q-4', text: 'It does not matter how slowly you go as long as you do not stop.', author: 'Confucius', category: 'Consistency', favorite: false, custom: false },
  { id: 'q-5', text: 'The expert in anything was once a beginner.', author: 'Helen Hayes', category: 'Growth', favorite: false, custom: false },
  { id: 'q-6', text: 'Focus on being productive instead of busy.', author: 'Tim Ferriss', category: 'Productivity', favorite: false, custom: false },
  { id: 'q-7', text: 'Believe you can and you are halfway there.', author: 'Theodore Roosevelt', category: 'Confidence', favorite: false, custom: false },
  { id: 'q-8', text: 'Success is the sum of small efforts, repeated day in and day out.', author: 'Robert Collier', category: 'Success', favorite: false, custom: false },
  { id: 'q-9', text: 'Action is the foundational key to all success.', author: 'Pablo Picasso', category: 'Discipline', favorite: false, custom: false },
  { id: 'q-10', text: 'Education is not the filling of a pail, but the lighting of a fire.', author: 'William Butler Yeats', category: 'Learning', favorite: false, custom: false },
  { id: 'q-11', text: 'You do not have to be great to start, but you have to start to be great.', author: 'Zig Ziglar', category: 'Confidence', favorite: false, custom: false },
  { id: 'q-12', text: 'A year from now you will wish you had started today.', author: 'Karen Lamb', category: 'Growth', favorite: false, custom: false },
  { id: 'q-13', text: 'Clarity precedes mastery. Plan your hours before they plan you.', author: 'Anonymous', category: 'Productivity', favorite: false, custom: false },
  { id: 'q-14', text: 'Consistency compounds quietly until the outcome looks effortless.', author: 'Anonymous', category: 'Consistency', favorite: false, custom: false }
];

export const ACHIEVEMENT_DEFINITIONS = [
  { id: 'first-session', title: 'First Study Session', desc: 'Complete your first valid study session.', icon: 'play', metric: 'sessions', target: 1 },
  { id: 'streak-3', title: '3-Day Streak', desc: 'Study on 3 consecutive calendar days.', icon: 'flame', metric: 'longestStreak', target: 3 },
  { id: 'streak-7', title: '7-Day Streak', desc: 'Study on 7 consecutive calendar days.', icon: 'flame', metric: 'longestStreak', target: 7 },
  { id: 'streak-14', title: '14-Day Streak', desc: 'Study on 14 consecutive calendar days.', icon: 'flame', metric: 'longestStreak', target: 14 },
  { id: 'streak-30', title: '30-Day Streak', desc: 'Study on 30 consecutive calendar days.', icon: 'award', metric: 'longestStreak', target: 30 },
  { id: 'hours-50', title: '50 Study Hours', desc: 'Log 50 total hours of focused study.', icon: 'timer', metric: 'hours', target: 50 },
  { id: 'hours-100', title: '100 Study Hours', desc: 'Log 100 total hours of focused study.', icon: 'award', metric: 'hours', target: 100 },
  { id: 'sessions-10', title: '10 Completed Sessions', desc: 'Finish 10 valid study sessions.', icon: 'check-square', metric: 'sessions', target: 10 },
  { id: 'sessions-50', title: '50 Completed Sessions', desc: 'Finish 50 valid study sessions.', icon: 'check-square', metric: 'sessions', target: 50 },
  { id: 'consistency-champ', title: 'Consistency Champion', desc: 'Study on at least 5 days within a single week.', icon: 'award', metric: 'bestWeekDays', target: 5 }
];

export function createId(prefix = 'id') {
  if (crypto && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function getDefaultState() {
  return {
    version: 1,
    settings: {
      displayName: 'Student',
      theme: 'light',
      accent: 'lavender',
      pomodoroFocus: 25,
      pomodoroShortBreak: 5,
      pomodoroLongBreak: 15,
      dailyGoalMinutes: 120,
      weeklyGoalMinutes: 840,
      timetableMode: 'custom',
      notifications: {
        deadlines: true,
        sessions: true,
        achievements: true,
        goals: true,
        streaks: true,
        browserEnabled: false
      }
    },
    subjects: [],
    timetable: [],
    studySessions: [],
    notes: [],
    tasks: [],
    assignments: [],
    links: [],
    diary: [],
    quotes: PREDEFINED_QUOTES.map((q) => ({ ...q })),
    notifications: [],
    unlockedAchievements: {},
    notifiedKeys: [],
    onboardingCompleted: true,
    demoMode: false
  };
}

const DEMO_COLLECTIONS = ['subjects', 'timetable', 'studySessions', 'notes', 'tasks', 'assignments', 'links', 'diary'];

function hasAnyContent(s) {
  return (
    (s.subjects?.length || 0) +
    (s.timetable?.length || 0) +
    (s.studySessions?.length || 0) +
    (s.notes?.length || 0) +
    (s.tasks?.length || 0) +
    (s.assignments?.length || 0) +
    (s.links?.length || 0) +
    (s.diary?.length || 0)
  ) > 0;
}

function normalizeState(raw) {
  const def = getDefaultState();
  if (!raw || typeof raw !== 'object') return def;
  const settings = {
    ...def.settings,
    ...(raw.settings || {}),
    notifications: {
      ...def.settings.notifications,
      ...(raw.settings?.notifications || {})
    }
  };
  const normalized = {
    version: 1,
    settings,
    subjects: Array.isArray(raw.subjects) ? raw.subjects : [],
    timetable: Array.isArray(raw.timetable) ? raw.timetable : [],
    studySessions: Array.isArray(raw.studySessions) ? raw.studySessions : [],
    notes: Array.isArray(raw.notes) ? raw.notes : [],
    tasks: Array.isArray(raw.tasks) ? raw.tasks : [],
    assignments: Array.isArray(raw.assignments) ? raw.assignments : [],
    links: Array.isArray(raw.links) ? raw.links : [],
    diary: Array.isArray(raw.diary) ? raw.diary : [],
    quotes: Array.isArray(raw.quotes) && raw.quotes.length ? raw.quotes : def.quotes,
    notifications: Array.isArray(raw.notifications) ? raw.notifications : [],
    unlockedAchievements: raw.unlockedAchievements && typeof raw.unlockedAchievements === 'object' ? raw.unlockedAchievements : {},
    notifiedKeys: Array.isArray(raw.notifiedKeys) ? raw.notifiedKeys.slice(-400) : [],
    onboardingCompleted: Boolean(raw.onboardingCompleted),
    demoMode: Boolean(raw.demoMode)
  };
  // Mark previously saved workspaces with content as initialized
  if (!normalized.onboardingCompleted && hasAnyContent(normalized)) {
    normalized.onboardingCompleted = true;
  }
  return normalized;
}

let state = null;
let needsInitialPersist = false;
const listeners = new Set();

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const def = getDefaultState();
      const starter = buildDemoDataset();
      for (const key of DEMO_COLLECTIONS) {
        def[key] = starter[key];
      }
      def.demoMode = true;
      def.onboardingCompleted = true;
      needsInitialPersist = true;
      return def;
    }
    return normalizeState(JSON.parse(raw));
  } catch {
    return getDefaultState();
  }
}

state = loadState();
if (needsInitialPersist) {
  evaluateAchievementsAndGoals({ notify: false });
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* ignore storage quota errors during initial seed */
  }
}

export function getState() {
  return state;
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function notifyListeners() {
  listeners.forEach((fn) => {
    try { fn(state); } catch (err) { console.error(err); }
  });
}

export function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.error('LocalStorage save failed:', err);
    throw new Error('Browser storage is full. Consider exporting a backup or clearing old data.');
  }
  notifyListeners();
}

export function replaceAllState(newRaw) {
  state = normalizeState(newRaw);
  saveState();
}

export function resetAllState() {
  state = getDefaultState();
  saveState();
}

/* Non-destructive starter workspace management */

export function getDemoRecordCounts() {
  let demoCount = 0;
  let realCount = 0;
  let demoSessions = 0;
  let realSessions = 0;
  for (const key of DEMO_COLLECTIONS) {
    const arr = Array.isArray(state[key]) ? state[key] : [];
    for (const item of arr) {
      if (item && item.isDemo) {
        demoCount += 1;
        if (key === 'studySessions') demoSessions += 1;
      } else {
        realCount += 1;
        if (key === 'studySessions') realSessions += 1;
      }
    }
  }
  return { demoCount, realCount, demoSessions, realSessions };
}

export function resetDemoData() {
  const demo = buildDemoDataset();
  for (const key of DEMO_COLLECTIONS) {
    const personal = (state[key] || []).filter((item) => !item.isDemo);
    state[key] = [...demo[key], ...personal];
  }
  state.onboardingCompleted = true;
  state.demoMode = true;
  evaluateAchievementsAndGoals({ notify: false });
  saveState();
}

export function clearDemoData() {
  for (const key of DEMO_COLLECTIONS) {
    state[key] = (state[key] || []).filter((item) => !item.isDemo);
  }
  state.demoMode = false;
  state.onboardingCompleted = true;
  evaluateAchievementsAndGoals({ notify: false });
  saveState();
}

export function getSubjectById(id) {
  return state.subjects.find((s) => s.id === id) || null;
}

export function getSubjectName(id) {
  const s = getSubjectById(id);
  return s ? s.name : 'General';
}

export function getSubjectColor(id) {
  const s = getSubjectById(id);
  return s ? s.color : '#A98CD1';
}

/* Effective assignment status (automatically flags overdue when not Submitted) */
export function getAssignmentEffectiveStatus(a) {
  if (a.status === 'Submitted') return 'Submitted';
  const today = todayKey();
  if (a.deadline && a.deadline < today) return 'Overdue';
  return a.status || 'Not Started';
}

/* Notifications with deduplication + optional browser Notification API */
export function pushNotification({ dedupeKey, category = 'sessions', title, message, silentBrowser = false }) {
  if (state.settings.notifications[category] === false) return false;
  if (dedupeKey && state.notifiedKeys.includes(dedupeKey)) return false;

  const entry = {
    id: createId('notif'),
    category,
    title,
    message,
    read: false,
    createdAt: new Date().toISOString()
  };
  state.notifications.unshift(entry);
  if (state.notifications.length > 100) state.notifications = state.notifications.slice(0, 100);
  if (dedupeKey) state.notifiedKeys.push(dedupeKey);

  if (
    !silentBrowser &&
    state.settings.notifications.browserEnabled &&
    'Notification' in window &&
    Notification.permission === 'granted'
  ) {
    try {
      new Notification(title, { body: message });
    } catch {
      /* ignore browser notification errors */
    }
  }
  return true;
}

/* Compute streaks strictly from valid non-break study sessions using local calendar dates */
export function isValidStudySession(s) {
  return Boolean(s && (Number(s.durationSeconds) || 0) > 0 && s.date && s.mode !== 'break');
}

export function computeStreaks() {
  const sessions = state.studySessions.filter(isValidStudySession);
  const uniqueDates = Array.from(new Set(sessions.map((s) => s.date))).sort();

  const totalStudyDays = uniqueDates.length;
  let longest = 0;
  let run = 0;
  let prev = null;

  for (const dk of uniqueDates) {
    if (prev && addDays(prev, 1) === dk) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longest) longest = run;
    prev = dk;
  }

  let current = 0;
  const today = todayKey();
  const dateSet = new Set(uniqueDates);
  let cursor = dateSet.has(today) ? today : dateSet.has(addDays(today, -1)) ? addDays(today, -1) : null;
  while (cursor && dateSet.has(cursor)) {
    current += 1;
    cursor = addDays(cursor, -1);
  }

  // Weekly consistency (last 7 days)
  let weekDays = 0;
  for (let i = 0; i < 7; i++) {
    if (dateSet.has(addDays(today, -i))) weekDays += 1;
  }

  // Best calendar week (Mon-Sun) across entire history for Consistency Champion
  const weekBuckets = {};
  for (const dk of uniqueDates) {
    const wk = getWeekStartKey(dk);
    weekBuckets[wk] = (weekBuckets[wk] || 0) + 1;
  }
  const bestWeekDays = Object.values(weekBuckets).reduce((m, v) => Math.max(m, v), 0);

  // Monthly consistency (last 30 days)
  let monthDays = 0;
  for (let i = 0; i < 30; i++) {
    if (dateSet.has(addDays(today, -i))) monthDays += 1;
  }

  return {
    currentStreak: current,
    longestStreak: longest,
    totalStudyDays,
    weeklyActiveDays: weekDays,
    weeklyConsistency: Math.round((weekDays / 7) * 100),
    bestWeekDays,
    monthlyActiveDays: monthDays,
    monthlyConsistency: Math.round((monthDays / 30) * 100)
  };
}

export function getAchievementMetrics() {
  const valid = state.studySessions.filter(isValidStudySession);
  const streaks = computeStreaks();
  return {
    sessions: valid.length,
    hours: getTotalStudySeconds() / 3600,
    longestStreak: streaks.longestStreak,
    currentStreak: streaks.currentStreak,
    bestWeekDays: streaks.bestWeekDays,
    totalStudyDays: streaks.totalStudyDays
  };
}

export function getTotalStudySeconds(filterFn = null) {
  return state.studySessions.reduce((acc, s) => {
    if (!isValidStudySession(s)) return acc;
    if (filterFn && !filterFn(s)) return acc;
    return acc + (Number(s.durationSeconds) || 0);
  }, 0);
}

/* Evaluate, unlock, and reconcile achievements from saved study sessions */
export function evaluateAchievementsAndGoals({ notify = true } = {}) {
  const m = getAchievementMetrics();
  const today = todayKey();
  const todayMinutes = getTotalStudySeconds((s) => s.date === today) / 60;
  const unlocked = state.unlockedAchievements;
  const newly = [];

  for (const def of ACHIEVEMENT_DEFINITIONS) {
    const val = Number(m[def.metric] || 0);
    const qualified = val >= def.target;
    if (qualified && !unlocked[def.id]) {
      unlocked[def.id] = new Date().toISOString();
      newly.push(def.title);
      if (notify) {
        pushNotification({
          dedupeKey: `ach:${def.id}`,
          category: 'achievements',
          title: 'Achievement unlocked',
          message: `You earned "${def.title}".`
        });
      }
    } else if (!qualified && unlocked[def.id]) {
      // Reconcile if sessions were deleted or edited below threshold
      delete unlocked[def.id];
    }
  }

  if (notify) {
    if ([3, 7, 14, 30].includes(m.currentStreak)) {
      pushNotification({
        dedupeKey: `streak-milestone:${m.currentStreak}:${today}`,
        category: 'streaks',
        title: `${m.currentStreak}-day study streak`,
        message: `You have studied for ${m.currentStreak} consecutive days.`
      });
    }
    const dailyGoal = Number(state.settings.dailyGoalMinutes) || 0;
    if (dailyGoal > 0 && todayMinutes >= dailyGoal) {
      pushNotification({
        dedupeKey: `daily-goal:${today}`,
        category: 'goals',
        title: 'Daily study goal reached',
        message: `You hit your ${dailyGoal}-minute study goal today.`
      });
    }
  }

  return newly;
}

/* Record a completed study session */
export function logStudySession({ subjectId, date, startTime, endTime, durationSeconds, mode = 'manual', pomodoroCount = 0, note = '' }) {
  const safeDuration = Math.max(1, Math.round(Number(durationSeconds) || 0));
  const session = {
    id: createId('sess'),
    subjectId: subjectId || '',
    date: date || todayKey(),
    startTime: startTime || '',
    endTime: endTime || '',
    durationSeconds: safeDuration,
    mode,
    pomodoroCount,
    note: note || '',
    createdAt: new Date().toISOString()
  };
  state.studySessions.unshift(session);

  pushNotification({
    dedupeKey: `session:${session.id}`,
    category: 'sessions',
    title: mode === 'pomodoro' ? 'Pomodoro session completed' : 'Study session saved',
    message: `${getSubjectName(subjectId)} · ${Math.max(1, Math.round(safeDuration / 60))} min logged.`
  });

  const newlyUnlocked = evaluateAchievementsAndGoals({ notify: true });
  saveState();
  return { session, newlyUnlocked };
}

/* Edit an existing study session & recalculate streaks and achievements */
export function updateStudySession(id, patch) {
  const session = state.studySessions.find((s) => s.id === id);
  if (!session) return { session: null, newlyUnlocked: [] };
  Object.assign(session, {
    subjectId: patch.subjectId !== undefined ? patch.subjectId : session.subjectId,
    date: patch.date || session.date,
    startTime: patch.startTime !== undefined ? patch.startTime : session.startTime,
    endTime: patch.endTime !== undefined ? patch.endTime : session.endTime,
    durationSeconds: Math.max(1, Math.round(Number(patch.durationSeconds) || session.durationSeconds)),
    note: patch.note !== undefined ? patch.note : session.note
  });
  const newlyUnlocked = evaluateAchievementsAndGoals({ notify: true });
  saveState();
  return { session, newlyUnlocked };
}

/* Delete a study session & recalculate streaks and achievements */
export function deleteStudySession(id) {
  state.studySessions = state.studySessions.filter((s) => s.id !== id);
  evaluateAchievementsAndGoals({ notify: false });
  saveState();
}

/* Deduplicated deadline reminder checker */
export function checkDeadlinesAndNotify() {
  const today = todayKey();
  const soon = addDays(today, 2);
  let changed = false;

  for (const a of state.assignments) {
    if (a.status === 'Submitted' || !a.deadline) continue;
    if (a.deadline < today) {
      if (pushNotification({
        dedupeKey: `asg-overdue:${a.id}:${today}`,
        category: 'deadlines',
        title: 'Assignment overdue',
        message: `"${a.title}" was due ${a.deadline}.`
      })) changed = true;
    } else if (a.deadline <= soon) {
      if (pushNotification({
        dedupeKey: `asg-soon:${a.id}:${today}`,
        category: 'deadlines',
        title: a.deadline === today ? 'Assignment due today' : 'Upcoming assignment deadline',
        message: `"${a.title}" is due ${a.deadline === today ? 'today' : `on ${a.deadline}`}.`
      })) changed = true;
    }
  }

  for (const t of state.tasks) {
    if (t.completed || !t.dueDate) continue;
    if (t.dueDate === today) {
      if (pushNotification({
        dedupeKey: `task-today:${t.id}:${today}`,
        category: 'deadlines',
        title: 'Task due today',
        message: `"${t.title}" is scheduled for today.`
      })) changed = true;
    } else if (t.dueDate < today) {
      if (pushNotification({
        dedupeKey: `task-overdue:${t.id}:${today}`,
        category: 'deadlines',
        title: 'Task overdue',
        message: `"${t.title}" was due ${t.dueDate}.`
      })) changed = true;
    }
  }

  if (changed) saveState();
}

export function getDailyQuote() {
  const quotes = state.quotes;
  if (!quotes.length) return PREDEFINED_QUOTES[0];
  const dt = parseDateKey(todayKey());
  const start = new Date(dt.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((dt - start) / 86400000);
  return quotes[dayOfYear % quotes.length];
}

export function getWeekStartKey(dateKey = todayKey()) {
  const dt = parseDateKey(dateKey) || new Date();
  const day = dt.getDay(); // 0 Sun..6 Sat
  const diff = day === 0 ? -6 : 1 - day; // Monday start
  dt.setDate(dt.getDate() + diff);
  return todayKey(dt);
}

# Study Space ♡

> *Your little space to plan, learn & grow.*

Study Space is a personal student productivity companion designed to help students organize their academic life, manage tasks and assignments, track study sessions, build consistent habits, and stay motivated.

Recommended repository name: `student-space`

## Features

- **Dashboard**: A warm journal-style home view featuring your study summary strip, **My Study Activity** chart, pinned daily quote, daily and weekly study goals, 16-week consistency heatmap, **Upcoming Classes**, **My Assignments**, **Today's Tasks**, **Recent Notes**, and **My Study Journey**.
- **Timetable**: Build a custom weekly class schedule with overlap checking, or upload and zoom into a timetable image stored offline in IndexedDB.
- **Study Planner**: Focus with a persistent Stopwatch, Pomodoro, or Custom Countdown timer (break time is excluded from study totals), manage subjects, browse the Month/Week/Day study calendar, and view session analytics.
- **Notes & Documents**: Write structured study notes on paper-ruled surfaces with subject tags, plus an offline PDF and image library backed by IndexedDB.
- **To-do List**: Track daily tasks with priorities, due dates, categories, search, sorting, and interactive completion checkboxes.
- **Assignment Tracker**: Organize academic deadlines with automatic overdue detection, status updates, and subject filtering.
- **Important Links**: Bookmark useful courses, documentation, GitHub repositories, and college portals with category filters.
- **My Diary**: A calm personal journal with mood tracking, tags, search, and calendar browsing.
- **Daily Quotes**: Browse, filter, favorite, and add custom motivational quotes.
- **My Progress**: Track current and longest study streaks, total study days and hours, a navigable monthly activity heatmap, weekly consistency chart, 10 achievement badges, subject-wise breakdowns, milestone timeline, and an editable study history ledger (edits and deletions recalculate streaks and badges immediately).
- **Reports**: Daily, weekly, monthly, and yearly visual productivity reports rendered with Chart.js.
- **Settings**: Customize light or dark theme, 5 soft pastel accents, timer and goal targets, notification preferences, full JSON + file backup/restore, and **Starter workspace** controls (**Restore Starter Workspace** and **Start with a Clean Workspace** without overwriting your personal records).
- **Global Search & Notifications**: Search across notes, tasks, assignments, links, and diary entries (`Ctrl/Cmd+K`), with deduplicated in-app and optional browser notifications.

## Visual Aesthetic

Study Space keeps a soft, personal notebook aesthetic built with cream, ivory, dusty rose, lavender, sage, powder blue, and warm beige surfaces, subtle paper textures, ruled and dot-grid memo sheets, delicate handwritten accents, and small stationery doodles—with both light and evening dark modes.

## Tech Stack

- **HTML5, CSS3 & Vanilla JavaScript** (ES modules)
- **Chart.js** for readable, theme-aware charts
- **LocalStorage** for application state, preferences, and timer persistence
- **IndexedDB** for uploaded timetable images, PDFs, and reference files
- No backend server or external database required—everything stays stored locally in your browser.

## Getting Started

1. Clone the repository:
   ```bash
   git clone https://github.com/<your-username>/student-space.git
   cd student-space
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the development server:
   ```bash
   npm run dev
   ```
4. Build for production:
   ```bash
   npm run build
   ```

## License

See individual file headers for licensing notices where included.

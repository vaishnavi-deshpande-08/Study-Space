/* Default Starter Workspace Data — Computer Engineering Student Schedule
   Dashboard totals, calendar entries, streaks, heatmap, achievements, and reports
   all derive from these records. Starter records are tagged with `isDemo: true`. */
import { todayKey, addDays } from './ui.js';

export function buildDemoDataset() {
  const today = todayKey();
  const d = (offset) => addDays(today, offset);
  const nowIso = new Date().toISOString();

  const subjects = [
    { id: 'demo-subj-math', name: 'Mathematics', color: '#A98CD1', createdAt: nowIso, isDemo: true },
    { id: 'demo-subj-ds', name: 'Data Structures', color: '#7FAFD1', createdAt: nowIso, isDemo: true },
    { id: 'demo-subj-cn', name: 'Computer Networks', color: '#88AB82', createdAt: nowIso, isDemo: true },
    { id: 'demo-subj-os', name: 'Operating Systems', color: '#DCA27E', createdAt: nowIso, isDemo: true },
    { id: 'demo-subj-prog', name: 'Programming', color: '#D494A8', createdAt: nowIso, isDemo: true }
  ];

  const timetable = [
    { id: 'demo-tt-1', subjectName: 'Mathematics', day: 'Monday', startTime: '09:00', endTime: '10:00', room: 'Hall 102', teacher: 'Prof. Mehta', color: '#A98CD1', isDemo: true },
    { id: 'demo-tt-2', subjectName: 'Data Structures', day: 'Monday', startTime: '10:30', endTime: '11:30', room: 'Room 204', teacher: 'Dr. Kulkarni', color: '#7FAFD1', isDemo: true },
    { id: 'demo-tt-3', subjectName: 'Programming', day: 'Monday', startTime: '14:00', endTime: '15:30', room: 'Lab 3B', teacher: 'Prof. Nair', color: '#D494A8', isDemo: true },

    { id: 'demo-tt-4', subjectName: 'Operating Systems', day: 'Tuesday', startTime: '09:30', endTime: '10:30', room: 'Room 305', teacher: 'Dr. Rao', color: '#DCA27E', isDemo: true },
    { id: 'demo-tt-5', subjectName: 'Computer Networks', day: 'Tuesday', startTime: '11:00', endTime: '12:00', room: 'Room 210', teacher: 'Prof. Desai', color: '#88AB82', isDemo: true },

    { id: 'demo-tt-6', subjectName: 'Mathematics', day: 'Wednesday', startTime: '09:00', endTime: '10:00', room: 'Hall 102', teacher: 'Prof. Mehta', color: '#A98CD1', isDemo: true },
    { id: 'demo-tt-7', subjectName: 'Data Structures', day: 'Wednesday', startTime: '10:30', endTime: '12:00', room: 'Lab 2A', teacher: 'Dr. Kulkarni', color: '#7FAFD1', isDemo: true },
    { id: 'demo-tt-8', subjectName: 'Computer Networks', day: 'Wednesday', startTime: '14:30', endTime: '15:30', room: 'Room 210', teacher: 'Prof. Desai', color: '#88AB82', isDemo: true },

    { id: 'demo-tt-9', subjectName: 'Operating Systems', day: 'Thursday', startTime: '10:00', endTime: '11:30', room: 'Lab 1C', teacher: 'Dr. Rao', color: '#DCA27E', isDemo: true },
    { id: 'demo-tt-10', subjectName: 'Programming', day: 'Thursday', startTime: '13:30', endTime: '14:30', room: 'Room 204', teacher: 'Prof. Nair', color: '#D494A8', isDemo: true },

    { id: 'demo-tt-11', subjectName: 'Data Structures', day: 'Friday', startTime: '09:00', endTime: '10:00', room: 'Room 204', teacher: 'Dr. Kulkarni', color: '#7FAFD1', isDemo: true },
    { id: 'demo-tt-12', subjectName: 'Mathematics', day: 'Friday', startTime: '11:00', endTime: '12:00', room: 'Hall 102', teacher: 'Prof. Mehta', color: '#A98CD1', isDemo: true }
  ];

  // Realistic study sessions across recent days (1.5–3 hrs on active days, varied 25/40/50/60 min)
  // Creates a genuine 3-day current streak (today, -1, -2) and 4-day longest streak (-6..-9)
  const studySessions = [
    { id: 'demo-sess-1', subjectId: 'demo-subj-ds', date: d(0), startTime: '09:15', endTime: '10:05', durationSeconds: 50 * 60, mode: 'pomodoro', pomodoroCount: 2, note: 'Binary search tree insertion & deletion', createdAt: nowIso, isDemo: true },
    { id: 'demo-sess-2', subjectId: 'demo-subj-os', date: d(0), startTime: '14:00', endTime: '14:40', durationSeconds: 40 * 60, mode: 'countdown', pomodoroCount: 0, note: 'CPU scheduling comparisons', createdAt: nowIso, isDemo: true },
    { id: 'demo-sess-3', subjectId: 'demo-subj-math', date: d(0), startTime: '18:30', endTime: '18:55', durationSeconds: 25 * 60, mode: 'pomodoro', pomodoroCount: 1, note: 'Quick eigenvalue practice problems', createdAt: nowIso, isDemo: true },

    { id: 'demo-sess-4', subjectId: 'demo-subj-cn', date: d(-1), startTime: '16:00', endTime: '17:00', durationSeconds: 60 * 60, mode: 'countdown', pomodoroCount: 0, note: 'OSI layers & TCP handshake notes', createdAt: nowIso, isDemo: true },
    { id: 'demo-sess-5', subjectId: 'demo-subj-prog', date: d(-1), startTime: '19:00', endTime: '19:50', durationSeconds: 50 * 60, mode: 'pomodoro', pomodoroCount: 2, note: 'Pointers and dynamic memory exercises', createdAt: nowIso, isDemo: true },

    { id: 'demo-sess-6', subjectId: 'demo-subj-math', date: d(-2), startTime: '10:00', endTime: '11:00', durationSeconds: 60 * 60, mode: 'stopwatch', pomodoroCount: 0, note: 'Laplace transform worksheet', createdAt: nowIso, isDemo: true },
    { id: 'demo-sess-7', subjectId: 'demo-subj-ds', date: d(-2), startTime: '17:30', endTime: '18:10', durationSeconds: 40 * 60, mode: 'countdown', pomodoroCount: 0, note: 'Stack and queue applications', createdAt: nowIso, isDemo: true },

    { id: 'demo-sess-8', subjectId: 'demo-subj-prog', date: d(-6), startTime: '15:00', endTime: '15:50', durationSeconds: 50 * 60, mode: 'pomodoro', pomodoroCount: 2, note: 'Recursion tracing & base cases', createdAt: nowIso, isDemo: true },
    { id: 'demo-sess-9', subjectId: 'demo-subj-os', date: d(-7), startTime: '11:00', endTime: '11:40', durationSeconds: 40 * 60, mode: 'countdown', pomodoroCount: 0, note: 'Process states and PCB layout', createdAt: nowIso, isDemo: true },
    { id: 'demo-sess-10', subjectId: 'demo-subj-cn', date: d(-8), startTime: '16:30', endTime: '17:30', durationSeconds: 60 * 60, mode: 'stopwatch', pomodoroCount: 0, note: 'Subnetting practice questions', createdAt: nowIso, isDemo: true },
    { id: 'demo-sess-11', subjectId: 'demo-subj-math', date: d(-9), startTime: '14:15', endTime: '14:55', durationSeconds: 40 * 60, mode: 'countdown', pomodoroCount: 0, note: 'Matrix rank & row echelon form', createdAt: nowIso, isDemo: true }
  ];

  const notes = [
    {
      id: 'demo-note-1',
      title: 'Binary Trees & Traversals',
      subjectId: 'demo-subj-ds',
      category: 'Lecture',
      tags: ['trees', 'midterm'],
      content: 'Inorder (Left, Root, Right) visits a BST in sorted ascending order.\nPreorder is useful for copying tree structure.\nPostorder deletes child nodes safely before parent.\n\nAverage search in a balanced BST is O(log n).',
      createdAt: `${d(-3)}T10:30:00.000Z`,
      updatedAt: `${d(0)}T10:15:00.000Z`,
      isDemo: true
    },
    {
      id: 'demo-note-2',
      title: 'TCP vs UDP Quick Summary',
      subjectId: 'demo-subj-cn',
      category: 'Summary',
      tags: ['transport-layer', 'exam'],
      content: 'TCP: Connection-oriented, 3-way handshake (SYN, SYN-ACK, ACK), reliable ordered delivery, congestion control.\nUDP: Connectionless, minimal header overhead, faster — used for DNS, video calls, and gaming.',
      createdAt: `${d(-2)}T16:40:00.000Z`,
      updatedAt: `${d(-1)}T17:10:00.000Z`,
      isDemo: true
    },
    {
      id: 'demo-note-3',
      title: 'CPU Scheduling Algorithms',
      subjectId: 'demo-subj-os',
      category: 'Exam Prep',
      tags: ['scheduling', 'processes'],
      content: 'FCFS: Simple, can cause convoy effect.\nSJF: Minimum average wait time, risk of starvation.\nRound Robin: Fair time quantum, great for interactive systems.\nRemember: Turnaround = Completion - Arrival.',
      createdAt: `${d(-4)}T11:20:00.000Z`,
      updatedAt: `${d(0)}T14:50:00.000Z`,
      isDemo: true
    },
    {
      id: 'demo-note-4',
      title: 'Eigenvalues & Eigenvectors',
      subjectId: 'demo-subj-math',
      category: 'Lecture',
      tags: ['linear-algebra'],
      content: 'Solve det(A - λI) = 0 for eigenvalues λ.\nSum of eigenvalues equals trace(A).\nProduct of eigenvalues equals det(A).',
      createdAt: `${d(-6)}T09:50:00.000Z`,
      updatedAt: `${d(-2)}T11:05:00.000Z`,
      isDemo: true
    }
  ];

  const tasks = [
    { id: 'demo-task-1', title: 'Complete linked list practice sheet', description: 'Solve insertion, reversal, and cycle detection problems.', priority: 'High', dueDate: d(0), category: 'Study', subjectId: 'demo-subj-ds', completed: false, createdAt: nowIso, isDemo: true },
    { id: 'demo-task-2', title: 'Review TCP 3-way handshake diagrams', description: 'Re-draw SYN/ACK sequence for quiz prep.', priority: 'Medium', dueDate: d(1), category: 'Study', subjectId: 'demo-subj-cn', completed: false, createdAt: nowIso, isDemo: true },
    { id: 'demo-task-3', title: 'Organize Programming lab folder', description: 'Backup completed C programs and rename submissions.', priority: 'Low', dueDate: d(3), category: 'Personal', subjectId: 'demo-subj-prog', completed: false, createdAt: nowIso, isDemo: true },
    { id: 'demo-task-4', title: 'Finish Laplace transform homework', description: 'Questions 1 through 8 from Exercise 3.2.', priority: 'High', dueDate: d(-1), category: 'Assignment', subjectId: 'demo-subj-math', completed: true, completedAt: `${d(-1)}T18:00:00.000Z`, createdAt: nowIso, isDemo: true },
    { id: 'demo-task-5', title: 'Read OS textbook Chapter 4', description: 'Threads and concurrency fundamentals.', priority: 'Medium', dueDate: d(0), category: 'Study', subjectId: 'demo-subj-os', completed: true, completedAt: `${d(0)}T13:20:00.000Z`, createdAt: nowIso, isDemo: true }
  ];

  const assignments = [
    {
      id: 'demo-asg-1',
      title: 'Binary Search Tree Implementation',
      subjectId: 'demo-subj-ds',
      description: 'Implement insert, delete, search, and traversals with test cases.',
      assignedDate: d(-5),
      deadline: d(2),
      priority: 'High',
      status: 'In Progress',
      createdAt: nowIso,
      isDemo: true
    },
    {
      id: 'demo-asg-2',
      title: 'Subnetting Case Study Report',
      subjectId: 'demo-subj-cn',
      description: 'Design IPv4 addressing plan for a 3-department campus network.',
      assignedDate: d(-3),
      deadline: d(6),
      priority: 'Medium',
      status: 'Not Started',
      createdAt: nowIso,
      isDemo: true
    },
    {
      id: 'demo-asg-3',
      title: 'Matrix Determinants Worksheet',
      subjectId: 'demo-subj-math',
      description: 'Submitted PDF scan to the course portal.',
      assignedDate: d(-10),
      deadline: d(-2),
      priority: 'Low',
      status: 'Submitted',
      createdAt: nowIso,
      isDemo: true
    }
  ];

  const links = [
    { id: 'demo-link-1', title: 'MDN Web Docs', url: 'https://developer.mozilla.org', category: 'Documentation', description: 'Clear reference for HTML, CSS, and JavaScript.', createdAt: nowIso, isDemo: true },
    { id: 'demo-link-2', title: 'Visualgo — Data Structures', url: 'https://visualgo.net', category: 'Resources', description: 'Interactive animations for trees, graphs, and sorting.', createdAt: nowIso, isDemo: true },
    { id: 'demo-link-3', title: 'MIT OpenCourseWare', url: 'https://ocw.mit.edu', category: 'Online Course', description: 'Free lecture notes for linear algebra and algorithms.', createdAt: nowIso, isDemo: true },
    { id: 'demo-link-4', title: 'GitHub Student Developer Pack', url: 'https://education.github.com', category: 'GitHub', description: 'Repositories, version control, and student tools.', createdAt: nowIso, isDemo: true }
  ];

  const diary = [
    {
      id: 'demo-diary-1',
      title: 'Finding a calmer study rhythm',
      date: d(0),
      mood: '😌',
      tags: ['College', 'Goals'],
      content: 'Finally broke down Data Structures into smaller 40-minute blocks instead of cramming at night. It felt much lighter, and I actually remembered how BST deletion handles two children. Want to keep this morning routine going through next week.',
      createdAt: nowIso,
      isDemo: true
    },
    {
      id: 'demo-diary-2',
      title: 'Small wins after lab',
      date: d(-2),
      mood: '🎯',
      tags: ['Personal', 'Memories'],
      content: 'Finished debugging my recursion exercise right before lab ended and helped a friend trace the call stack too. Grabbed iced coffee on the walk back — good reminder that steady effort pays off.',
      createdAt: nowIso,
      isDemo: true
    }
  ];

  return { subjects, timetable, studySessions, notes, tasks, assignments, links, diary };
}

/* Productivity Modules: Notes (+ PDF/Image uploads in IndexedDB), To-do List, Assignment Tracker, Important Links */
import {
  getState,
  saveState,
  createId,
  getSubjectName,
  getSubjectColor,
  getAssignmentEffectiveStatus
} from './storage.js';
import {
  saveDocumentFile,
  getAllDocumentFiles,
  getDocumentFile,
  deleteDocumentFile
} from './db.js';
import {
  escapeHtml,
  todayKey,
  addDays,
  formatDateShort,
  formatBytes,
  validateUrl,
  getDomain,
  emptyState,
  openModal,
  confirmDialog,
  openMediaLightbox,
  showToast
} from './ui.js';
import { icon } from './icons.js';

const LINK_CATEGORIES = ['YouTube', 'Online Course', 'LinkedIn', 'GitHub', 'Documentation', 'College', 'Resources', 'Other'];
const NOTE_CATEGORIES = ['Lecture', 'Summary', 'Exam Prep', 'Reading', 'Personal', 'General'];
const TASK_CATEGORIES = ['Study', 'Assignment', 'Exam', 'Personal', 'Errand', 'General'];

let notesTab = 'notes'; // 'notes' | 'files'
let notesSearch = '';
let notesSubjectFilter = '';
let notesObjectUrls = [];

let todoFilter = 'all'; // 'all' | 'today' | 'upcoming' | 'pending' | 'completed' | 'overdue'
let todoSort = 'dueAsc';
let todoSearch = '';

let assignStatusFilter = 'all';
let assignSubjectFilter = '';
let assignSort = 'deadlineAsc';

let linksSearch = '';
let linksCategoryFilter = '';

export function cleanupProductivityView() {
  notesObjectUrls.forEach((u) => URL.revokeObjectURL(u));
  notesObjectUrls = [];
}

/* ==========================================================================
   NOTES & DOCUMENT LIBRARY (LocalStorage Notes + IndexedDB PDFs/Images)
   ========================================================================== */
export async function renderNotes(container) {
  cleanupProductivityView();
  const state = getState();
  const files = notesTab === 'files' ? await getAllDocumentFiles() : [];

  const q = notesSearch.toLowerCase();
  const filteredNotes = state.notes
    .filter((n) => !notesSubjectFilter || n.subjectId === notesSubjectFilter)
    .filter((n) => !q || `${n.title} ${n.content} ${n.category} ${(n.tags || []).join(' ')}`.toLowerCase().includes(q))
    .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));

  const filteredFiles = files
    .filter((f) => !notesSubjectFilter || f.subjectId === notesSubjectFilter)
    .filter((f) => !q || `${f.name} ${f.category}`.toLowerCase().includes(q));

  container.innerHTML = `
    <div class="view-enter">
      <div class="page-header">
        <div>
          <div class="page-kicker">Digital notebook</div>
          <h1 class="page-title">Notes &amp; Documents</h1>
          <p class="page-subtitle">Write structured study notes on paper-ruled surfaces or archive PDFs and reference images offline.</p>
        </div>
        <div class="page-actions">
          <div class="segmented">
            <button type="button" class="segmented-btn ${notesTab === 'notes' ? 'active' : ''}" data-n-tab="notes">Written notes</button>
            <button type="button" class="segmented-btn ${notesTab === 'files' ? 'active' : ''}" data-n-tab="files">PDFs &amp; images</button>
          </div>
          ${notesTab === 'notes'
            ? `<button type="button" class="btn btn-primary btn-sm" id="note-add-btn">${icon('plus', 15)} New note</button>`
            : `<button type="button" class="btn btn-primary btn-sm" id="file-upload-btn">${icon('upload', 15)} Upload file</button>`
          }
        </div>
      </div>

      <div class="toolbar-row">
        <div class="toolbar-filters" style="flex:1;">
          <input type="search" id="notes-search" class="input" style="max-width:300px;" placeholder="Search ${notesTab === 'notes' ? 'notes, tags, content' : 'documents'}..." value="${escapeHtml(notesSearch)}" />
          <select id="notes-subject-filter" class="select" style="max-width:200px;">
            <option value="">All subjects</option>
            ${state.subjects.map((s) => `<option value="${escapeHtml(s.id)}" ${notesSubjectFilter === s.id ? 'selected' : ''}>${escapeHtml(s.name)}</option>`).join('')}
          </select>
        </div>
        <span class="meta-text tabular">${notesTab === 'notes' ? filteredNotes.length : filteredFiles.length} items</span>
      </div>

      ${notesTab === 'notes' ? renderNotesGrid(filteredNotes) : renderFilesGrid(filteredFiles)}
    </div>
  `;

  container.querySelectorAll('[data-n-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      notesTab = btn.dataset.nTab;
      renderNotes(container);
    });
  });

  const searchInput = container.querySelector('#notes-search');
  searchInput.addEventListener('input', (e) => {
    notesSearch = e.target.value;
    renderNotes(container).then(() => {
      const next = container.querySelector('#notes-search');
      if (next) { next.focus(); next.setSelectionRange(notesSearch.length, notesSearch.length); }
    });
  });

  container.querySelector('#notes-subject-filter').addEventListener('change', (e) => {
    notesSubjectFilter = e.target.value;
    renderNotes(container);
  });

  if (notesTab === 'notes') {
    const openCreate = () => openNoteModal(null, () => renderNotes(container));
    container.querySelector('#note-add-btn')?.addEventListener('click', openCreate);
    container.querySelector('#note-empty-add')?.addEventListener('click', openCreate);
    container.querySelectorAll('[data-edit-note]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const note = state.notes.find((n) => n.id === btn.dataset.editNote);
        if (note) openNoteModal(note, () => renderNotes(container));
      });
    });
    container.querySelectorAll('[data-del-note]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const ok = await confirmDialog({ title: 'Delete note', message: 'Permanently delete this note?', confirmText: 'Delete' });
        if (!ok) return;
        state.notes = state.notes.filter((n) => n.id !== btn.dataset.delNote);
        saveState();
        showToast('Note deleted.', 'info');
        renderNotes(container);
      });
    });
  } else {
    const openUpload = () => openFileUploadModal(() => renderNotes(container));
    container.querySelector('#file-upload-btn')?.addEventListener('click', openUpload);
    container.querySelector('#file-empty-upload')?.addEventListener('click', openUpload);

    container.querySelectorAll('[data-preview-file]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const rec = await getDocumentFile(btn.dataset.previewFile);
        if (!rec) return;
        openMediaLightbox({ title: rec.name, mimeType: rec.mimeType, blobOrUrl: rec.blob });
      });
    });

    container.querySelectorAll('[data-download-file]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const rec = await getDocumentFile(btn.dataset.downloadFile);
        if (!rec) return;
        const url = URL.createObjectURL(rec.blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = rec.name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      });
    });

    container.querySelectorAll('[data-del-file]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const ok = await confirmDialog({ title: 'Delete document', message: 'Remove this uploaded file from local storage?', confirmText: 'Delete' });
        if (!ok) return;
        await deleteDocumentFile(btn.dataset.delFile);
        showToast('Document deleted.', 'info');
        renderNotes(container);
      });
    });
  }
}

function renderNotesGrid(list) {
  if (!list.length) {
    return `
      <div class="notes-banner">
        <div class="paper-sheet ruled-paper">${emptyState({
          iconName: 'file-text',
          title: 'Your notebook is blank',
          description: 'Create lecture notes, exam summaries, and reading reflections organized by subject and tags.',
          actionHtml: `<button type="button" class="btn btn-primary" id="note-empty-add">${icon('plus', 16)} Write your first note</button>`
        })}</div>
        <div class="polaroid-frame polaroid-frame-left">
          <span class="washi-tape washi-sage"></span>
          <div class="polaroid-photo" style="aspect-ratio:4/3;">
            <img src="/src/assets/images/notes_desk_corner_1798107565482.jpg" alt="Lined cream notebook paper with index cards and chamomile sprig" referrerpolicy="no-referrer" />
          </div>
          <div class="polaroid-caption">quiet study notes</div>
        </div>
      </div>
    `;
  }
  const tapes = ['washi-lavender', 'washi-butter', 'washi-sage', 'washi-peach'];
  return `
    <div class="notes-masonry">
      ${list.map((n, idx) => `
        <article class="note-card">
          <span class="washi-tape ${tapes[idx % tapes.length]}"></span>
          <div class="inline-meta">
            <span class="subject-dot" style="background:${escapeHtml(getSubjectColor(n.subjectId))};margin-right:6px;"></span>
            <span>${escapeHtml(getSubjectName(n.subjectId))}</span>
            <span class="sep">·</span>
            <span>${escapeHtml(n.category || 'General')}</span>
          </div>
          <h3 class="card-title">${escapeHtml(n.title)}</h3>
          <p class="note-excerpt">${escapeHtml(n.content)}</p>
          ${(n.tags && n.tags.length) ? `<div class="hand-note" style="font-size:17px;color:var(--text-muted);">${n.tags.map((t) => escapeHtml(t)).join(' · ')}</div>` : ''}
          <div class="flex-between mt-1" style="margin-top:auto;padding-top:10px;border-top:1px dashed var(--border-strong);">
            <span class="meta-text">Updated ${formatDateShort(n.updatedAt)}</span>
            <div class="flex-row">
              <button type="button" class="icon-btn" data-edit-note="${escapeHtml(n.id)}" aria-label="Edit note">${icon('edit', 15)}</button>
              <button type="button" class="icon-btn" data-del-note="${escapeHtml(n.id)}" aria-label="Delete note">${icon('trash', 15)}</button>
            </div>
          </div>
        </article>
      `).join('')}
    </div>
  `;
}

function renderFilesGrid(files) {
  if (!files.length) {
    return `<div class="paper-sheet">${emptyState({
      iconName: 'upload',
      title: 'No documents uploaded yet',
      description: 'Upload PDFs, JPG, PNG, or WEBP study materials. Files persist locally in IndexedDB.',
      actionHtml: `<button type="button" class="btn btn-primary" id="file-empty-upload">${icon('upload', 16)} Upload document</button>`
    })}</div>`;
  }
  return `
    <div class="notes-grid">
      ${files.map((f) => {
        const isImg = (f.mimeType || '').startsWith('image/');
        let thumbUrl = '';
        if (isImg && f.blob) {
          thumbUrl = URL.createObjectURL(f.blob);
          notesObjectUrls.push(thumbUrl);
        }
        return `
          <article class="doc-card">
            <div class="file-thumb">
              ${isImg && thumbUrl
                ? `<img src="${thumbUrl}" alt="${escapeHtml(f.name)}" />`
                : `<div style="display:flex;flex-direction:column;align-items:center;gap:6px;">${icon('file-text', 32)}<span class="meta-text">PDF Document</span></div>`
              }
            </div>
            <div>
              <div class="inline-meta">
                <span>${escapeHtml(getSubjectName(f.subjectId))}</span>
                <span class="sep">·</span>
                <span>${escapeHtml(f.category || 'General')}</span>
              </div>
              <h3 class="card-title mt-1" style="font-size:15.5px;word-break:break-word;">${escapeHtml(f.name)}</h3>
              <div class="meta-text mt-1">${formatBytes(f.size)}<span class="sep">·</span>${formatDateShort(f.createdAt)}</div>
            </div>
            <div class="flex-row" style="margin-top:auto;padding-top:10px;border-top:1px solid var(--border-subtle);">
              <button type="button" class="btn btn-soft btn-sm" data-preview-file="${escapeHtml(f.id)}">${icon('eye', 14)} Preview</button>
              <button type="button" class="btn btn-secondary btn-sm" data-download-file="${escapeHtml(f.id)}">${icon('download', 14)}</button>
              <button type="button" class="icon-btn" style="margin-left:auto;" data-del-file="${escapeHtml(f.id)}" aria-label="Delete document">${icon('trash', 15)}</button>
            </div>
          </article>
        `;
      }).join('')}
    </div>
  `;
}

export function openNoteModal(existing, onSaved) {
  const state = getState();
  openModal({
    title: existing ? 'Edit note' : 'Create note',
    large: true,
    bodyHtml: `
      <form id="note-form">
        <div class="form-grid">
          <div class="form-field form-field-full">
            <label class="form-label" for="note-title">Title</label>
            <input id="note-title" class="input" value="${escapeHtml(existing?.title || '')}" placeholder="Note title" required />
          </div>
          <div class="form-field">
            <label class="form-label" for="note-subject">Subject</label>
            <select id="note-subject" class="select">
              <option value="">General</option>
              ${state.subjects.map((s) => `<option value="${escapeHtml(s.id)}" ${existing?.subjectId === s.id ? 'selected' : ''}>${escapeHtml(s.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-field">
            <label class="form-label" for="note-category">Category</label>
            <select id="note-category" class="select">
              ${NOTE_CATEGORIES.map((c) => `<option value="${c}" ${(existing?.category || 'Lecture') === c ? 'selected' : ''}>${c}</option>`).join('')}
            </select>
          </div>
          <div class="form-field form-field-full">
            <label class="form-label" for="note-tags">Tags (comma-separated)</label>
            <input id="note-tags" class="input" value="${escapeHtml((existing?.tags || []).join(', '))}" placeholder="e.g., midterm, formulas, chapter-3" />
          </div>
          <div class="form-field form-field-full">
            <label class="form-label" for="note-content">Content</label>
            <textarea id="note-content" class="textarea" style="min-height:220px;" placeholder="Write your study note here..." required>${escapeHtml(existing?.content || '')}</textarea>
          </div>
        </div>
        ${existing ? `<div class="meta-text mt-1">Created ${formatDateShort(existing.createdAt)} · Last modified ${formatDateShort(existing.updatedAt)}</div>` : ''}
        <div id="note-err" class="form-error mt-1"></div>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" id="note-cancel">Cancel</button>
          <button type="submit" class="btn btn-primary">${existing ? 'Save changes' : 'Create note'}</button>
        </div>
      </form>
    `,
    onMount: (el, close) => {
      el.querySelector('#note-cancel').addEventListener('click', close);
      el.querySelector('#note-form').addEventListener('submit', (ev) => {
        ev.preventDefault();
        const title = el.querySelector('#note-title').value.trim();
        const content = el.querySelector('#note-content').value.trim();
        if (!title || !content) {
          el.querySelector('#note-err').textContent = 'Please enter both a title and content.';
          return;
        }
        const tags = el.querySelector('#note-tags').value.split(',').map((t) => t.trim()).filter(Boolean);
        const now = new Date().toISOString();
        if (existing) {
          Object.assign(existing, {
            title,
            content,
            subjectId: el.querySelector('#note-subject').value,
            category: el.querySelector('#note-category').value,
            tags,
            updatedAt: now
          });
          showToast('Note updated.', 'success');
        } else {
          state.notes.unshift({
            id: createId('note'),
            title,
            content,
            subjectId: el.querySelector('#note-subject').value,
            category: el.querySelector('#note-category').value,
            tags,
            createdAt: now,
            updatedAt: now
          });
          showToast('Note created.', 'success');
        }
        saveState();
        close();
        onSaved();
      });
    }
  });
}

function openFileUploadModal(onSaved) {
  const state = getState();
  openModal({
    title: 'Upload PDF or image',
    bodyHtml: `
      <form id="file-upload-form">
        <div class="form-grid">
          <div class="form-field form-field-full">
            <label class="form-label" for="fu-input">File (PDF, JPG, JPEG, PNG, WEBP)</label>
            <input type="file" id="fu-input" class="input" accept="application/pdf,image/jpeg,image/png,image/webp" required />
          </div>
          <div class="form-field">
            <label class="form-label" for="fu-subject">Subject</label>
            <select id="fu-subject" class="select">
              <option value="">General</option>
              ${state.subjects.map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-field">
            <label class="form-label" for="fu-category">Category</label>
            <select id="fu-category" class="select">
              ${NOTE_CATEGORIES.map((c) => `<option value="${c}">${c}</option>`).join('')}
            </select>
          </div>
        </div>
        <div id="fu-err" class="form-error mt-1"></div>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" id="fu-cancel">Cancel</button>
          <button type="submit" class="btn btn-primary">Upload document</button>
        </div>
      </form>
    `,
    onMount: (el, close) => {
      el.querySelector('#fu-cancel').addEventListener('click', close);
      el.querySelector('#file-upload-form').addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const file = el.querySelector('#fu-input').files?.[0];
        const allowed = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
        if (!file) {
          el.querySelector('#fu-err').textContent = 'Please select a file.';
          return;
        }
        if (!allowed.includes(file.type)) {
          el.querySelector('#fu-err').textContent = 'Unsupported file format. Use PDF, JPG, JPEG, PNG, or WEBP.';
          return;
        }
        if (file.size > 25 * 1024 * 1024) {
          el.querySelector('#fu-err').textContent = 'File must be under 25 MB.';
          return;
        }
        try {
          await saveDocumentFile({
            id: createId('doc'),
            name: file.name,
            mimeType: file.type,
            size: file.size,
            subjectId: el.querySelector('#fu-subject').value,
            category: el.querySelector('#fu-category').value,
            blob: file
          });
          close();
          showToast('Document uploaded and stored locally.', 'success');
          onSaved();
        } catch (err) {
          el.querySelector('#fu-err').textContent = err.message || 'Upload failed.';
        }
      });
    }
  });
}

/* ==========================================================================
   TO-DO LIST
   ========================================================================== */
export function renderTodos(container) {
  const state = getState();
  const today = todayKey();
  const priorityWeight = { High: 0, Medium: 1, Low: 2 };

  const totalCount = state.tasks.length;
  const completedCount = state.tasks.filter((t) => t.completed).length;
  const pct = totalCount ? Math.round((completedCount / totalCount) * 100) : 0;

  const todayTasks = state.tasks.filter((t) => t.dueDate === today);
  const todayDone = todayTasks.filter((t) => t.completed).length;
  const todayPct = todayTasks.length ? Math.round((todayDone / todayTasks.length) * 100) : 0;

  const q = todoSearch.toLowerCase();
  const filtered = state.tasks
    .filter((t) => {
      if (todoFilter === 'today') return t.dueDate === today;
      if (todoFilter === 'upcoming') return !t.completed && t.dueDate && t.dueDate > today;
      if (todoFilter === 'pending') return !t.completed;
      if (todoFilter === 'completed') return t.completed;
      if (todoFilter === 'overdue') return !t.completed && t.dueDate && t.dueDate < today;
      return true;
    })
    .filter((t) => !q || `${t.title} ${t.description} ${t.category}`.toLowerCase().includes(q))
    .sort((a, b) => {
      if (todoSort === 'priority') return (priorityWeight[a.priority] ?? 2) - (priorityWeight[b.priority] ?? 2);
      if (todoSort === 'dueDesc') return (b.dueDate || '0000').localeCompare(a.dueDate || '0000');
      if (todoSort === 'created') return (b.createdAt || '').localeCompare(a.createdAt || '');
      return (a.dueDate || '9999').localeCompare(b.dueDate || '9999');
    });

  container.innerHTML = `
    <div class="view-enter">
      <div class="page-header">
        <div>
          <div class="page-kicker">Daily checklist</div>
          <h1 class="page-title">To-do List</h1>
          <p class="page-subtitle">Organize daily actions, prioritize high-impact work, and track completion progress.</p>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-primary btn-sm" id="todo-add-btn">${icon('plus', 15)} Add task</button>
        </div>
      </div>

      <div class="dash-grid-2 mb-2">
        <div class="paper-sheet">
          <div class="goal-row-head mb-2">
            <span>Overall progress</span>
            <span class="mono">${completedCount} / ${totalCount} completed (${pct}%)</span>
          </div>
          <div class="progress-track"><div class="progress-fill progress-fill-sage" style="width:${pct}%"></div></div>
        </div>
        <div class="paper-sheet">
          <div class="goal-row-head mb-2">
            <span>Today's completion</span>
            <span class="mono">${todayDone} / ${todayTasks.length} tasks (${todayPct}%)</span>
          </div>
          <div class="progress-track"><div class="progress-fill progress-fill-butter" style="width:${todayPct}%"></div></div>
        </div>
      </div>

      <div class="toolbar-row">
        <div class="segmented">
          ${['all', 'today', 'upcoming', 'pending', 'completed', 'overdue'].map((f) => `
            <button type="button" class="segmented-btn ${todoFilter === f ? 'active' : ''}" data-todo-filter="${f}">${f[0].toUpperCase() + f.slice(1)}</button>
          `).join('')}
        </div>
        <div class="toolbar-filters">
          <input type="search" id="todo-search" class="input" style="max-width:210px;" placeholder="Search tasks..." value="${escapeHtml(todoSearch)}" />
          <select id="todo-sort" class="select" style="max-width:165px;">
            <option value="dueAsc" ${todoSort === 'dueAsc' ? 'selected' : ''}>Due date (soonest)</option>
            <option value="dueDesc" ${todoSort === 'dueDesc' ? 'selected' : ''}>Due date (latest)</option>
            <option value="priority" ${todoSort === 'priority' ? 'selected' : ''}>Priority (High first)</option>
            <option value="created" ${todoSort === 'created' ? 'selected' : ''}>Newest added</option>
          </select>
        </div>
      </div>

      <div>
        ${filtered.length
          ? `<div class="task-sheet">${filtered.map((t) => {
              const overdue = !t.completed && t.dueDate && t.dueDate < today;
              const prioClass = t.priority === 'High' ? 'state-label-danger' : t.priority === 'Medium' ? 'state-label-warning' : '';
              return `
                <div class="task-row ${t.completed ? 'is-done' : ''} ${overdue ? 'is-overdue' : ''}">
                  <button type="button" class="task-check ${t.completed ? 'checked' : ''}" data-toggle-task="${escapeHtml(t.id)}" aria-label="${t.completed ? 'Mark incomplete' : 'Mark complete'}">
                    ${t.completed ? icon('check', 14) : ''}
                  </button>
                  <div class="task-body">
                    <div class="task-title">${escapeHtml(t.title)}</div>
                    ${t.description ? `<p class="task-desc">${escapeHtml(t.description)}</p>` : ''}
                    <div class="inline-meta mt-1">
                      <span class="${prioClass}">${escapeHtml(t.priority)} priority</span>
                      <span class="sep">·</span>
                      <span>${escapeHtml(t.category || 'General')}</span>
                      ${t.subjectId ? `<span class="sep">·</span><span>${escapeHtml(getSubjectName(t.subjectId))}</span>` : ''}
                      ${t.dueDate ? `<span class="sep">·</span><span class="${overdue ? 'state-label-danger' : ''}">${overdue ? 'Overdue · ' : 'Due '}${formatDateShort(t.dueDate)}</span>` : ''}
                    </div>
                  </div>
                  <div class="flex-row">
                    <button type="button" class="icon-btn" data-edit-task="${escapeHtml(t.id)}" aria-label="Edit task">${icon('edit', 15)}</button>
                    <button type="button" class="icon-btn" data-del-task="${escapeHtml(t.id)}" aria-label="Delete task">${icon('trash', 15)}</button>
                  </div>
                </div>
              `;
            }).join('')}</div>`
          : `<div class="paper-sheet">${emptyState({
              iconName: 'check-square',
              title: todoFilter === 'all' && !todoSearch ? 'No tasks on your list yet' : 'No matching tasks',
              description: 'Add a task with priority and due date to keep your day structured.',
              actionHtml: `<button type="button" class="btn btn-primary" id="todo-empty-add">${icon('plus', 16)} Add first task</button>`
            })}</div>`
        }
      </div>
    </div>
  `;

  const openAdd = () => openTaskModal(null, () => renderTodos(container));
  container.querySelector('#todo-add-btn')?.addEventListener('click', openAdd);
  container.querySelector('#todo-empty-add')?.addEventListener('click', openAdd);

  container.querySelectorAll('[data-todo-filter]').forEach((btn) => {
    btn.addEventListener('click', () => { todoFilter = btn.dataset.todoFilter; renderTodos(container); });
  });
  container.querySelector('#todo-sort').addEventListener('change', (e) => { todoSort = e.target.value; renderTodos(container); });
  container.querySelector('#todo-search').addEventListener('input', (e) => {
    todoSearch = e.target.value;
    renderTodos(container);
    const next = container.querySelector('#todo-search');
    if (next) { next.focus(); next.setSelectionRange(todoSearch.length, todoSearch.length); }
  });

  container.querySelectorAll('[data-toggle-task]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const t = state.tasks.find((x) => x.id === btn.dataset.toggleTask);
      if (!t) return;
      t.completed = !t.completed;
      t.completedAt = t.completed ? new Date().toISOString() : '';
      saveState();
      renderTodos(container);
    });
  });

  container.querySelectorAll('[data-edit-task]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const t = state.tasks.find((x) => x.id === btn.dataset.editTask);
      if (t) openTaskModal(t, () => renderTodos(container));
    });
  });

  container.querySelectorAll('[data-del-task]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ok = await confirmDialog({ title: 'Delete task', message: 'Remove this task permanently?', confirmText: 'Delete' });
      if (!ok) return;
      state.tasks = state.tasks.filter((x) => x.id !== btn.dataset.delTask);
      saveState();
      showToast('Task deleted.', 'info');
      renderTodos(container);
    });
  });
}

export function openTaskModal(existing, onSaved) {
  const state = getState();
  openModal({
    title: existing ? 'Edit task' : 'Add task',
    bodyHtml: `
      <form id="task-form">
        <div class="form-grid">
          <div class="form-field form-field-full">
            <label class="form-label" for="tk-title">Task title</label>
            <input id="tk-title" class="input" value="${escapeHtml(existing?.title || '')}" placeholder="e.g., Revise Chapter 4 notes" required />
          </div>
          <div class="form-field">
            <label class="form-label" for="tk-prio">Priority</label>
            <select id="tk-prio" class="select">
              ${['High', 'Medium', 'Low'].map((p) => `<option value="${p}" ${(existing?.priority || 'Medium') === p ? 'selected' : ''}>${p}</option>`).join('')}
            </select>
          </div>
          <div class="form-field">
            <label class="form-label" for="tk-due">Due date</label>
            <input type="date" id="tk-due" class="input mono" value="${escapeHtml(existing?.dueDate || todayKey())}" />
          </div>
          <div class="form-field">
            <label class="form-label" for="tk-cat">Category</label>
            <select id="tk-cat" class="select">
              ${TASK_CATEGORIES.map((c) => `<option value="${c}" ${(existing?.category || 'Study') === c ? 'selected' : ''}>${c}</option>`).join('')}
            </select>
          </div>
          <div class="form-field">
            <label class="form-label" for="tk-subj">Subject (optional)</label>
            <select id="tk-subj" class="select">
              <option value="">None</option>
              ${state.subjects.map((s) => `<option value="${escapeHtml(s.id)}" ${existing?.subjectId === s.id ? 'selected' : ''}>${escapeHtml(s.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-field form-field-full">
            <label class="form-label" for="tk-desc">Description (optional)</label>
            <textarea id="tk-desc" class="textarea" placeholder="Extra details or subtasks...">${escapeHtml(existing?.description || '')}</textarea>
          </div>
        </div>
        <div id="tk-err" class="form-error mt-1"></div>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" id="tk-cancel">Cancel</button>
          <button type="submit" class="btn btn-primary">${existing ? 'Save task' : 'Add task'}</button>
        </div>
      </form>
    `,
    onMount: (el, close) => {
      el.querySelector('#tk-cancel').addEventListener('click', close);
      el.querySelector('#task-form').addEventListener('submit', (ev) => {
        ev.preventDefault();
        const title = el.querySelector('#tk-title').value.trim();
        if (!title) {
          el.querySelector('#tk-err').textContent = 'Please enter a task title.';
          return;
        }
        const data = {
          title,
          priority: el.querySelector('#tk-prio').value,
          dueDate: el.querySelector('#tk-due').value,
          category: el.querySelector('#tk-cat').value,
          subjectId: el.querySelector('#tk-subj').value,
          description: el.querySelector('#tk-desc').value.trim()
        };
        if (existing) {
          Object.assign(existing, data);
          showToast('Task updated.', 'success');
        } else {
          state.tasks.unshift({
            id: createId('task'),
            ...data,
            completed: false,
            createdAt: new Date().toISOString()
          });
          showToast('Task added.', 'success');
        }
        saveState();
        close();
        onSaved();
      });
    }
  });
}

/* ==========================================================================
   ASSIGNMENT TRACKER
   ========================================================================== */
export function renderAssignments(container) {
  const state = getState();
  const today = todayKey();
  const soon = addDays(today, 3);

  const stats = { total: state.assignments.length, notStarted: 0, inProgress: 0, submitted: 0, overdue: 0 };
  state.assignments.forEach((a) => {
    const st = getAssignmentEffectiveStatus(a);
    if (st === 'Submitted') stats.submitted += 1;
    else if (st === 'Overdue') stats.overdue += 1;
    else if (st === 'In Progress') stats.inProgress += 1;
    else stats.notStarted += 1;
  });

  const filtered = state.assignments
    .filter((a) => !assignSubjectFilter || a.subjectId === assignSubjectFilter)
    .filter((a) => assignStatusFilter === 'all' || getAssignmentEffectiveStatus(a) === assignStatusFilter)
    .sort((a, b) => assignSort === 'deadlineDesc'
      ? (b.deadline || '').localeCompare(a.deadline || '')
      : (a.deadline || '9999').localeCompare(b.deadline || '9999'));

  container.innerHTML = `
    <div class="view-enter">
      <div class="page-header">
        <div>
          <div class="page-kicker">Academic deadlines</div>
          <h1 class="page-title">Assignment Tracker</h1>
          <p class="page-subtitle">Stay ahead of coursework deadlines, submission states, and priorities.</p>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-primary btn-sm" id="asg-add-btn">${icon('plus', 15)} Add assignment</button>
        </div>
      </div>

      <div class="stats-grid-4">
        <div class="stat-card"><span class="stat-label">Total assignments</span><span class="stat-value">${stats.total}</span></div>
        <div class="stat-card"><span class="stat-label">In progress</span><span class="stat-value">${stats.inProgress}</span></div>
        <div class="stat-card"><span class="stat-label">Submitted</span><span class="stat-value">${stats.submitted}</span></div>
        <div class="stat-card"><span class="stat-label">Overdue</span><span class="stat-value" style="color:${stats.overdue ? 'var(--state-danger)' : 'inherit'};">${stats.overdue}</span></div>
      </div>

      <div class="toolbar-row">
        <div class="toolbar-filters">
          <select id="asg-status-filter" class="select" style="max-width:170px;">
            <option value="all" ${assignStatusFilter === 'all' ? 'selected' : ''}>All statuses</option>
            ${['Not Started', 'In Progress', 'Submitted', 'Overdue'].map((s) => `<option value="${s}" ${assignStatusFilter === s ? 'selected' : ''}>${s}</option>`).join('')}
          </select>
          <select id="asg-subject-filter" class="select" style="max-width:190px;">
            <option value="">All subjects</option>
            ${state.subjects.map((s) => `<option value="${escapeHtml(s.id)}" ${assignSubjectFilter === s.id ? 'selected' : ''}>${escapeHtml(s.name)}</option>`).join('')}
          </select>
        </div>
        <select id="asg-sort" class="select" style="max-width:190px;">
          <option value="deadlineAsc" ${assignSort === 'deadlineAsc' ? 'selected' : ''}>Deadline (soonest)</option>
          <option value="deadlineDesc" ${assignSort === 'deadlineDesc' ? 'selected' : ''}>Deadline (latest)</option>
        </select>
      </div>

      <div class="card" style="padding:0;overflow:hidden;">
        ${filtered.length ? `
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Assignment</th>
                  <th>Subject</th>
                  <th>Deadline</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th style="text-align:right;">Actions</th>
                </tr>
              </thead>
              <tbody>
                ${filtered.map((a) => {
                  const st = getAssignmentEffectiveStatus(a);
                  const isDueSoon = st !== 'Submitted' && st !== 'Overdue' && a.deadline && a.deadline <= soon;
                  return `
                    <tr class="${st === 'Overdue' ? 'row-overdue' : isDueSoon ? 'row-due-soon' : ''}">
                      <td>
                        <strong>${escapeHtml(a.title)}</strong>
                        ${a.description ? `<div class="meta-text" style="max-width:300px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(a.description)}</div>` : ''}
                      </td>
                      <td>
                        <span class="subject-dot" style="background:${escapeHtml(getSubjectColor(a.subjectId))};margin-right:6px;"></span>
                        ${escapeHtml(getSubjectName(a.subjectId))}
                      </td>
                      <td class="mono">
                        ${formatDateShort(a.deadline)}
                        ${isDueSoon ? `<div class="meta-text state-label-warning">Due soon</div>` : ''}
                      </td>
                      <td class="${a.priority === 'High' ? 'state-label-danger' : ''}">${escapeHtml(a.priority)}</td>
                      <td>
                        <select class="select" style="min-height:32px;padding:4px 8px;font-size:12.5px;max-width:138px;" data-asg-status="${escapeHtml(a.id)}">
                          ${['Not Started', 'In Progress', 'Submitted'].map((opt) => `<option value="${opt}" ${a.status === opt ? 'selected' : ''}>${opt}</option>`).join('')}
                        </select>
                        ${st === 'Overdue' ? `<div class="meta-text state-label-danger">Overdue</div>` : ''}
                      </td>
                      <td style="text-align:right;white-space:nowrap;">
                        <button type="button" class="icon-btn" data-edit-asg="${escapeHtml(a.id)}" aria-label="Edit assignment">${icon('edit', 15)}</button>
                        <button type="button" class="icon-btn" data-del-asg="${escapeHtml(a.id)}" aria-label="Delete assignment">${icon('trash', 15)}</button>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        ` : emptyState({
          iconName: 'bookmark-check',
          title: 'No assignments yet',
          description: 'Track submissions, deadlines, and progress across all your courses.',
          actionHtml: `<button type="button" class="btn btn-primary" id="asg-empty-add">${icon('plus', 16)} Add first assignment</button>`
        })}
      </div>
    </div>
  `;

  const openAdd = () => openAssignmentModal(null, () => renderAssignments(container));
  container.querySelector('#asg-add-btn')?.addEventListener('click', openAdd);
  container.querySelector('#asg-empty-add')?.addEventListener('click', openAdd);
  container.querySelector('#asg-status-filter').addEventListener('change', (e) => { assignStatusFilter = e.target.value; renderAssignments(container); });
  container.querySelector('#asg-subject-filter').addEventListener('change', (e) => { assignSubjectFilter = e.target.value; renderAssignments(container); });
  container.querySelector('#asg-sort').addEventListener('change', (e) => { assignSort = e.target.value; renderAssignments(container); });

  container.querySelectorAll('[data-asg-status]').forEach((sel) => {
    sel.addEventListener('change', () => {
      const a = state.assignments.find((x) => x.id === sel.dataset.asgStatus);
      if (!a) return;
      a.status = sel.value;
      saveState();
      showToast(`Status updated to ${sel.value}.`, 'success');
      renderAssignments(container);
    });
  });

  container.querySelectorAll('[data-edit-asg]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const a = state.assignments.find((x) => x.id === btn.dataset.editAsg);
      if (a) openAssignmentModal(a, () => renderAssignments(container));
    });
  });

  container.querySelectorAll('[data-del-asg]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ok = await confirmDialog({ title: 'Delete assignment', message: 'Remove this assignment record?', confirmText: 'Delete' });
      if (!ok) return;
      state.assignments = state.assignments.filter((x) => x.id !== btn.dataset.delAsg);
      saveState();
      showToast('Assignment deleted.', 'info');
      renderAssignments(container);
    });
  });
}

export function openAssignmentModal(existing, onSaved) {
  const state = getState();
  openModal({
    title: existing ? 'Edit assignment' : 'Add assignment',
    bodyHtml: `
      <form id="asg-form">
        <div class="form-grid">
          <div class="form-field form-field-full">
            <label class="form-label" for="asg-title">Title</label>
            <input id="asg-title" class="input" value="${escapeHtml(existing?.title || '')}" placeholder="e.g., Research Paper Draft" required />
          </div>
          <div class="form-field">
            <label class="form-label" for="asg-subj">Subject</label>
            <select id="asg-subj" class="select">
              <option value="">General</option>
              ${state.subjects.map((s) => `<option value="${escapeHtml(s.id)}" ${existing?.subjectId === s.id ? 'selected' : ''}>${escapeHtml(s.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-field">
            <label class="form-label" for="asg-prio">Priority</label>
            <select id="asg-prio" class="select">
              ${['High', 'Medium', 'Low'].map((p) => `<option value="${p}" ${(existing?.priority || 'Medium') === p ? 'selected' : ''}>${p}</option>`).join('')}
            </select>
          </div>
          <div class="form-field">
            <label class="form-label" for="asg-assigned">Assigned date</label>
            <input type="date" id="asg-assigned" class="input mono" value="${escapeHtml(existing?.assignedDate || todayKey())}" />
          </div>
          <div class="form-field">
            <label class="form-label" for="asg-deadline">Submission deadline</label>
            <input type="date" id="asg-deadline" class="input mono" value="${escapeHtml(existing?.deadline || addDays(todayKey(), 7))}" required />
          </div>
          <div class="form-field form-field-full">
            <label class="form-label" for="asg-status">Status</label>
            <select id="asg-status" class="select">
              ${['Not Started', 'In Progress', 'Submitted'].map((st) => `<option value="${st}" ${(existing?.status || 'Not Started') === st ? 'selected' : ''}>${st}</option>`).join('')}
            </select>
          </div>
          <div class="form-field form-field-full">
            <label class="form-label" for="asg-desc">Description</label>
            <textarea id="asg-desc" class="textarea" placeholder="Guidelines, rubric notes, or submission portal details...">${escapeHtml(existing?.description || '')}</textarea>
          </div>
        </div>
        <div id="asg-err" class="form-error mt-1"></div>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" id="asg-cancel">Cancel</button>
          <button type="submit" class="btn btn-primary">${existing ? 'Save changes' : 'Add assignment'}</button>
        </div>
      </form>
    `,
    onMount: (el, close) => {
      el.querySelector('#asg-cancel').addEventListener('click', close);
      el.querySelector('#asg-form').addEventListener('submit', (ev) => {
        ev.preventDefault();
        const title = el.querySelector('#asg-title').value.trim();
        const deadline = el.querySelector('#asg-deadline').value;
        if (!title || !deadline) {
          el.querySelector('#asg-err').textContent = 'Please provide both a title and submission deadline.';
          return;
        }
        const data = {
          title,
          subjectId: el.querySelector('#asg-subj').value,
          priority: el.querySelector('#asg-prio').value,
          assignedDate: el.querySelector('#asg-assigned').value,
          deadline,
          status: el.querySelector('#asg-status').value,
          description: el.querySelector('#asg-desc').value.trim()
        };
        if (existing) {
          Object.assign(existing, data);
          showToast('Assignment updated.', 'success');
        } else {
          state.assignments.unshift({ id: createId('asg'), ...data, createdAt: new Date().toISOString() });
          showToast('Assignment added.', 'success');
        }
        saveState();
        close();
        onSaved();
      });
    }
  });
}

/* ==========================================================================
   IMPORTANT LINKS (BOOKMARK MANAGER)
   ========================================================================== */
export function renderLinks(container) {
  const state = getState();
  const q = linksSearch.toLowerCase();
  const filtered = state.links
    .filter((l) => !linksCategoryFilter || l.category === linksCategoryFilter)
    .filter((l) => !q || `${l.title} ${l.url} ${l.description} ${l.category}`.toLowerCase().includes(q));

  container.innerHTML = `
    <div class="view-enter">
      <div class="page-header">
        <div>
          <div class="page-kicker">Saved library</div>
          <h1 class="page-title">Important Links</h1>
          <p class="page-subtitle">Keep courses, docs, GitHub repositories, college portals, and reference videos in one tidy library.</p>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-primary btn-sm" id="link-add-btn">${icon('plus', 15)} Add link</button>
        </div>
      </div>

      <div class="toolbar-row">
        <div class="toolbar-filters" style="flex:1;">
          <input type="search" id="links-search" class="input" style="max-width:280px;" placeholder="Search bookmarks..." value="${escapeHtml(linksSearch)}" />
          <select id="links-cat" class="select" style="max-width:190px;">
            <option value="">All categories</option>
            ${LINK_CATEGORIES.map((c) => `<option value="${c}" ${linksCategoryFilter === c ? 'selected' : ''}>${c}</option>`).join('')}
          </select>
        </div>
        <span class="meta-text tabular">${filtered.length} saved</span>
      </div>

      ${filtered.length ? `
        <div class="links-grid">
          ${filtered.map((l) => `
            <article class="link-card">
              <div>
                <div class="meta-text">${escapeHtml(l.category)}</div>
                <h3 class="card-title mt-1">${escapeHtml(l.title)}</h3>
                <div class="link-domain mt-1">${escapeHtml(getDomain(l.url))}</div>
                ${l.description ? `<p class="task-desc mt-1">${escapeHtml(l.description)}</p>` : ''}
              </div>
              <div class="flex-between" style="padding-top:10px;border-top:1px solid var(--border-subtle);">
                <a class="btn btn-soft btn-sm" href="${escapeHtml(l.url)}" target="_blank" rel="noopener noreferrer">${icon('external-link', 14)} Open link</a>
                <div class="flex-row">
                  <button type="button" class="icon-btn" data-edit-link="${escapeHtml(l.id)}" aria-label="Edit link">${icon('edit', 15)}</button>
                  <button type="button" class="icon-btn" data-del-link="${escapeHtml(l.id)}" aria-label="Delete link">${icon('trash', 15)}</button>
                </div>
              </div>
            </article>
          `).join('')}
        </div>
      ` : `<div class="card">${emptyState({
        iconName: 'link',
        title: 'No bookmarks saved yet',
        description: 'Save helpful YouTube lectures, online courses, GitHub repos, and college portals.',
        actionHtml: `<button type="button" class="btn btn-primary" id="link-empty-add">${icon('plus', 16)} Add first link</button>`
      })}</div>`}
    </div>
  `;

  const openAdd = () => openLinkModal(null, () => renderLinks(container));
  container.querySelector('#link-add-btn')?.addEventListener('click', openAdd);
  container.querySelector('#link-empty-add')?.addEventListener('click', openAdd);

  container.querySelector('#links-cat').addEventListener('change', (e) => { linksCategoryFilter = e.target.value; renderLinks(container); });
  container.querySelector('#links-search').addEventListener('input', (e) => {
    linksSearch = e.target.value;
    renderLinks(container);
    const next = container.querySelector('#links-search');
    if (next) { next.focus(); next.setSelectionRange(linksSearch.length, linksSearch.length); }
  });

  container.querySelectorAll('[data-edit-link]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const l = state.links.find((x) => x.id === btn.dataset.editLink);
      if (l) openLinkModal(l, () => renderLinks(container));
    });
  });

  container.querySelectorAll('[data-del-link]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ok = await confirmDialog({ title: 'Delete link', message: 'Remove this saved bookmark?', confirmText: 'Delete' });
      if (!ok) return;
      state.links = state.links.filter((x) => x.id !== btn.dataset.delLink);
      saveState();
      showToast('Link deleted.', 'info');
      renderLinks(container);
    });
  });
}

function openLinkModal(existing, onSaved) {
  const state = getState();
  openModal({
    title: existing ? 'Edit link' : 'Add important link',
    bodyHtml: `
      <form id="link-form" novalidate>
        <div class="form-grid">
          <div class="form-field form-field-full">
            <label class="form-label" for="lk-title">Title</label>
            <input id="lk-title" class="input" value="${escapeHtml(existing?.title || '')}" placeholder="e.g., MIT OpenCourseWare" required />
          </div>
          <div class="form-field form-field-full">
            <label class="form-label" for="lk-url">URL</label>
            <input id="lk-url" type="url" class="input mono" value="${escapeHtml(existing?.url || '')}" placeholder="https://..." required />
          </div>
          <div class="form-field form-field-full">
            <label class="form-label" for="lk-cat">Category</label>
            <select id="lk-cat" class="select">
              ${LINK_CATEGORIES.map((c) => `<option value="${c}" ${(existing?.category || 'Resources') === c ? 'selected' : ''}>${c}</option>`).join('')}
            </select>
          </div>
          <div class="form-field form-field-full">
            <label class="form-label" for="lk-desc">Description (optional)</label>
            <textarea id="lk-desc" class="textarea" placeholder="Why is this resource useful?">${escapeHtml(existing?.description || '')}</textarea>
          </div>
        </div>
        <div id="lk-err" class="form-error mt-1"></div>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" id="lk-cancel">Cancel</button>
          <button type="submit" class="btn btn-primary">${existing ? 'Save link' : 'Add link'}</button>
        </div>
      </form>
    `,
    onMount: (el, close) => {
      el.querySelector('#lk-cancel').addEventListener('click', close);
      el.querySelector('#link-form').addEventListener('submit', (ev) => {
        ev.preventDefault();
        const title = el.querySelector('#lk-title').value.trim();
        const validUrl = validateUrl(el.querySelector('#lk-url').value);
        if (!title) {
          el.querySelector('#lk-err').textContent = 'Please enter a title.';
          return;
        }
        if (!validUrl) {
          el.querySelector('#lk-err').textContent = 'Please enter a valid http(s) URL.';
          return;
        }
        const data = {
          title,
          url: validUrl,
          category: el.querySelector('#lk-cat').value,
          description: el.querySelector('#lk-desc').value.trim()
        };
        if (existing) {
          Object.assign(existing, data);
          showToast('Link updated.', 'success');
        } else {
          state.links.unshift({ id: createId('link'), ...data, createdAt: new Date().toISOString() });
          showToast('Bookmark saved.', 'success');
        }
        saveState();
        close();
        onSaved();
      });
    }
  });
}

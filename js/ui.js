/* Reusable UI Utilities: escaping, formatting, modals, confirms, lightbox, toasts */
import { icon } from './icons.js';

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function validateUrl(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    return u.toString();
  } catch {
    return null;
  }
}

export function getDomain(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export function todayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKey(key) {
  if (!key) return null;
  const [y, m, d] = key.split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

export function addDays(dateKey, delta) {
  const dt = parseDateKey(dateKey) || new Date();
  dt.setDate(dt.getDate() + delta);
  return todayKey(dt);
}

export function formatDateLong(dateKeyOrDate = new Date()) {
  const dt = typeof dateKeyOrDate === 'string' ? parseDateKey(dateKeyOrDate) : dateKeyOrDate;
  if (!dt) return '';
  return dt.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
}

export function formatDateShort(dateKeyOrIso) {
  if (!dateKeyOrIso) return '';
  const dt = dateKeyOrIso.length === 10 ? parseDateKey(dateKeyOrIso) : new Date(dateKeyOrIso);
  if (!dt || Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatDateCompact(dateKey) {
  const dt = parseDateKey(dateKey);
  if (!dt) return '';
  return dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function formatTimeDisplay(hhmm) {
  if (!hhmm) return '';
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

export function formatDuration(seconds) {
  const s = Math.max(0, Math.round(seconds || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  if (hrs > 0 && mins > 0) return `${hrs}h ${mins}m`;
  if (hrs > 0) return `${hrs}h`;
  if (mins > 0) return `${mins}m`;
  return s > 0 ? `${s}s` : '0m';
}

export function formatHoursDecimal(seconds) {
  return ((Math.max(0, seconds || 0)) / 3600).toFixed(1);
}

export function formatClock(seconds) {
  const total = Math.max(0, Math.floor(seconds || 0));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatBytes(bytes) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function emptyState({ iconName = 'file', title, description, actionHtml = '' }) {
  return `
    <div class="empty-state">
      <div class="empty-state-icon">${icon(iconName, 22)}</div>
      <div class="empty-state-title">${escapeHtml(title)}</div>
      <p class="empty-state-desc">${escapeHtml(description)}</p>
      ${actionHtml ? `<div class="mt-1">${actionHtml}</div>` : ''}
    </div>
  `;
}

/* Toast notifications */
export function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  const ic = type === 'success' ? 'check' : type === 'error' ? 'x' : 'bell';
  el.innerHTML = `${icon(ic, 16)}<span>${escapeHtml(message)}</span>`;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(8px)';
    el.style.transition = 'opacity 180ms ease, transform 180ms ease';
    setTimeout(() => el.remove(), 200);
  }, 3400);
}

/* Pastel petal milestone celebration (respects prefers-reduced-motion) */
export function triggerCelebration() {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const layer = document.getElementById('celebration-layer');
  if (!layer) return;
  const colors = ['#C9B6E4', '#E8C5D0', '#C7D7C0', '#F6E8B8', '#F2D6C2', '#C9DCEB'];
  for (let i = 0; i < 28; i++) {
    const petal = document.createElement('span');
    petal.className = 'celebration-petal';
    petal.style.left = `${Math.random() * 100}%`;
    petal.style.background = colors[i % colors.length];
    petal.style.animationDelay = `${Math.random() * 0.65}s`;
    petal.style.animationDuration = `${2.2 + Math.random() * 1.1}s`;
    layer.appendChild(petal);
    setTimeout(() => petal.remove(), 3600);
  }
}

/* Modal dialog */
let modalCleanup = null;

export function openModal({ title, bodyHtml, large = false, onMount }) {
  const overlay = document.getElementById('app-modal');
  const card = document.getElementById('app-modal-card');
  const titleEl = document.getElementById('app-modal-title');
  const bodyEl = document.getElementById('app-modal-body');

  card.classList.toggle('modal-card-lg', Boolean(large));
  titleEl.textContent = title;
  bodyEl.innerHTML = bodyHtml;
  overlay.hidden = false;

  if (modalCleanup) modalCleanup();
  modalCleanup = null;

  if (typeof onMount === 'function') {
    const maybeCleanup = onMount(bodyEl, closeModal);
    if (typeof maybeCleanup === 'function') modalCleanup = maybeCleanup;
  }

  const firstInput = bodyEl.querySelector('input:not([type="hidden"]), select, textarea, button');
  if (firstInput) setTimeout(() => firstInput.focus(), 40);
}

export function closeModal() {
  const overlay = document.getElementById('app-modal');
  if (!overlay) return;
  overlay.hidden = true;
  if (modalCleanup) {
    modalCleanup();
    modalCleanup = null;
  }
}

/* Confirm dialog */
let confirmResolver = null;

export function confirmDialog({ title = 'Confirm action', message, confirmText = 'Confirm', danger = true }) {
  return new Promise((resolve) => {
    const overlay = document.getElementById('confirm-modal');
    document.getElementById('confirm-title').textContent = title;
    document.getElementById('confirm-message').textContent = message;
    const okBtn = document.getElementById('confirm-ok-btn');
    okBtn.textContent = confirmText;
    okBtn.className = danger ? 'btn btn-danger' : 'btn btn-primary';
    overlay.hidden = false;
    confirmResolver = resolve;
  });
}

export function initDialogHandlers() {
  const appModal = document.getElementById('app-modal');
  document.getElementById('app-modal-close').innerHTML = icon('x', 18);
  document.getElementById('app-modal-close').addEventListener('click', closeModal);
  appModal.addEventListener('click', (e) => {
    if (e.target === appModal) closeModal();
  });

  const confirmModal = document.getElementById('confirm-modal');
  const finishConfirm = (val) => {
    confirmModal.hidden = true;
    if (confirmResolver) {
      const fn = confirmResolver;
      confirmResolver = null;
      fn(val);
    }
  };
  document.getElementById('confirm-cancel-btn').addEventListener('click', () => finishConfirm(false));
  document.getElementById('confirm-ok-btn').addEventListener('click', () => finishConfirm(true));
  confirmModal.addEventListener('click', (e) => {
    if (e.target === confirmModal) finishConfirm(false);
  });

  /* Lightbox zoom controls */
  const lightbox = document.getElementById('lightbox-modal');
  document.getElementById('lightbox-close').innerHTML = icon('x', 18);
  let zoom = 1;
  const applyZoom = () => {
    const img = document.querySelector('#lightbox-viewport img');
    if (img) img.style.transform = `scale(${zoom})`;
  };
  document.getElementById('lightbox-zoom-in').addEventListener('click', () => { zoom = Math.min(3, zoom + 0.25); applyZoom(); });
  document.getElementById('lightbox-zoom-out').addEventListener('click', () => { zoom = Math.max(0.5, zoom - 0.25); applyZoom(); });
  document.getElementById('lightbox-zoom-reset').addEventListener('click', () => { zoom = 1; applyZoom(); });
  const closeLightbox = () => {
    lightbox.hidden = true;
    const vp = document.getElementById('lightbox-viewport');
    vp.innerHTML = '';
    zoom = 1;
    if (currentLightboxObjectUrl) {
      URL.revokeObjectURL(currentLightboxObjectUrl);
      currentLightboxObjectUrl = null;
    }
  };
  document.getElementById('lightbox-close').addEventListener('click', closeLightbox);
  lightbox.addEventListener('click', (e) => {
    if (e.target === lightbox) closeLightbox();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!lightbox.hidden) closeLightbox();
      else if (!confirmModal.hidden) finishConfirm(false);
      else if (!appModal.hidden) closeModal();
    }
  });
}

let currentLightboxObjectUrl = null;

export function openMediaLightbox({ title, mimeType, blobOrUrl }) {
  const lightbox = document.getElementById('lightbox-modal');
  const vp = document.getElementById('lightbox-viewport');
  const titleEl = document.getElementById('lightbox-title');
  const isPdf = mimeType === 'application/pdf';

  if (currentLightboxObjectUrl) {
    URL.revokeObjectURL(currentLightboxObjectUrl);
    currentLightboxObjectUrl = null;
  }

  let src = blobOrUrl;
  if (blobOrUrl instanceof Blob) {
    src = URL.createObjectURL(blobOrUrl);
    currentLightboxObjectUrl = src;
  }

  titleEl.textContent = title || 'Preview';
  document.getElementById('lightbox-zoom-in').hidden = isPdf;
  document.getElementById('lightbox-zoom-out').hidden = isPdf;
  document.getElementById('lightbox-zoom-reset').hidden = isPdf;

  if (isPdf) {
    vp.innerHTML = `<iframe src="${src}" title="${escapeHtml(title)}"></iframe>`;
  } else {
    vp.innerHTML = `<img src="${src}" alt="${escapeHtml(title)}" style="max-height:100%;max-width:100%;object-fit:contain;" />`;
  }

  lightbox.hidden = false;
}

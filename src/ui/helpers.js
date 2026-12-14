/**
 * UI Helpers (src/ui/helpers.js)
 * ------------------------------
 * Small, reusable building blocks shared across every screen in DayBuddy:
 * - SVG icons and the circular progress ring
 * - Safe text escaping (keeps user text safe in HTML)
 * - Toast popup notifications and clipboard copy helper
 * - Friendly error messages and the activity row card
 */

export const escapeHtml = (value = '') =>
  String(value).replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));

export const getInitial = (name = '', email = '') => {
  const source = (name || email || 'D').trim();
  return source ? source[0].toUpperCase() : 'D';
};

export const icons = {
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13l4 4L19 7"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>',
  monitor: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>',
  checklist: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/></svg>',
  family: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
  tag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><circle cx="7" cy="7" r="1.5" fill="currentColor"/></svg>',
  user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
  copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.59 13.51l6.83 3.98M15.41 6.51l-6.82 3.98"/></svg>',
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
  download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>',
  logout: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>',
  spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z"/></svg>'
};

export function authError(error) {
  const messages = {
    'auth/email-already-in-use': 'This email already has an account. Sign in or link the existing account.',
    'auth/invalid-credential': 'Email or password is incorrect.',
    'auth/weak-password': 'Please choose a stronger password (at least 6 characters).',
    'auth/invalid-email': 'Please enter a valid email address.',
    'auth/operation-not-allowed': 'Email/Password sign-in is not enabled in Firebase Console yet.',
    'auth/configuration-not-found': 'Firebase Authentication is not configured yet for this project.'
  };
  return messages[error?.code] || error?.message || 'Something went wrong. Please try again.';
}

let toastTimer = null;

export function showToast(message, type = 'info') {
  let host = document.querySelector('#toastHost');
  if (!host) {
    host = document.createElement('div');
    host.id = 'toastHost';
    host.className = 'toast-host';
    document.body.appendChild(host);
  }
  host.innerHTML = `<div class="toast toast-${type}" role="status">${escapeHtml(message)}</div>`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    host.innerHTML = '';
  }, 3200);
}

export async function copyText(text, successMessage = 'Copied to clipboard') {
  try {
    await navigator.clipboard.writeText(text);
    showToast(successMessage, 'success');
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    document.body.appendChild(area);
    area.select();
    document.execCommand('copy');
    area.remove();
    showToast(successMessage, 'success');
  }
}

export function progressRingSvg(percent) {
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (percent / 100) * circumference;
  return `
    <div class="ring-wrap" aria-label="${percent}% complete">
      <svg class="progress-ring" viewBox="0 0 84 84">
        <circle class="ring-bg" cx="42" cy="42" r="${radius}" />
        <circle class="ring-fill" cx="42" cy="42" r="${radius}"
          stroke-dasharray="${circumference.toFixed(1)}"
          stroke-dashoffset="${offset.toFixed(1)}" />
      </svg>
      <span class="ring-text">${percent}%</span>
    </div>
  `;
}

export function renderActivityRow(activity, { isParentView, childName, allowChildDeleteParentTasks }) {
  const isParentAssigned = Boolean(activity.assignedBy);
  const canDelete = isParentView || !isParentAssigned || allowChildDeleteParentTasks;
  const rolePill = activity.roleName
    ? `<span class="role-pill" style="--rc:${escapeHtml(activity.roleColor || '#5248e5')}"><span class="role-dot"></span>${escapeHtml(activity.roleName)}</span>`
    : '';
  const sourceLabel = isParentAssigned
    ? `Assigned by ${escapeHtml(activity.assignedByRole || activity.assignedByName || 'Parent')}`
    : isParentView
      ? `Added by ${escapeHtml(childName || 'Child')}`
      : '';

  return `
    <article class="activity-item ${activity.completed ? 'is-done' : ''}">
      <button type="button" class="check-btn" data-toggle="${escapeHtml(activity.id)}" aria-label="${activity.completed ? 'Mark incomplete' : 'Mark complete'}">
        ${activity.completed ? icons.check : ''}
      </button>
      <div class="activity-body">
        <div class="activity-title">${escapeHtml(activity.title)}</div>
        ${activity.note ? `<p class="activity-note">${escapeHtml(activity.note)}</p>` : ''}
        <div class="activity-meta">
          ${isParentView ? `
            <button type="button" class="role-pill-btn ${activity.roleName ? '' : 'is-empty'}" style="--rc:${escapeHtml(activity.roleColor || '#64748b')}" data-edit-role="${escapeHtml(activity.id)}">
              ${activity.roleName ? `<span class="role-dot"></span>${escapeHtml(activity.roleName)}` : '+ Add role'}
            </button>
          ` : rolePill}
          ${sourceLabel ? `<span class="source-pill ${isParentAssigned ? 'from-parent' : ''}">${sourceLabel}</span>` : ''}
        </div>
      </div>
      ${canDelete ? `
        <button type="button" class="icon-action danger" data-delete="${escapeHtml(activity.id)}" aria-label="Delete activity">
          ${icons.trash}
        </button>
      ` : `
        <span class="icon-action locked" title="Assigned by parent">${icons.lock}</span>
      `}
    </article>
  `;
}

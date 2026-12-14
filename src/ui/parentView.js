/**
 * Parent Dashboard & Account Views (src/ui/parentView.js)
 * -------------------------------------------------------
 * Builds the HTML for the Parent screens (plus the shared Account tab):
 * 1. renderParentMonitorTab() — Live view of a child's progress, filters, and activities
 * 2. renderParentFamilyTab()  — Create a child login or link an existing child account
 * 3. renderParentRolesTab()   — Manage app roles, permissions, and custom activity roles
 * 4. renderAccountTab()       — Profile name, PWA install prompt, and Sign out
 */

import { ROLE_COLORS } from '../familyService.js';
import {
  escapeHtml,
  getInitial,
  icons,
  progressRingSvg,
  renderActivityRow
} from './helpers.js';

export function getSelectedChild(state) {
  return state.children.find(c => c.childUid === state.selectedChildId) || null;
}

export function renderParentMonitorTab(state) {
  if (!state.children.length) {
    return `
      <section class="card empty-hero">
        <div class="empty-illustration">${icons.family}</div>
        <h2>Connect your child’s account</h2>
        <p>Create a login with email &amp; password for your child right here, or link an account they already created.</p>
        <div class="action-stack">
          <button type="button" class="btn btn-primary" id="openCreateChildBtn">
            ${icons.plus}<span>Create child account</span>
          </button>
          <button type="button" class="btn btn-secondary" id="openLinkChildBtn">
            <span>Link existing account</span>
          </button>
        </div>
      </section>
    `;
  }

  const child = getSelectedChild(state);
  const completed = state.activities.filter(a => a.completed).length;
  const total = state.activities.length;
  const percent = total ? Math.round((completed / total) * 100) : 0;

  const filtered = state.activities.filter(a => {
    const statusOk = state.filter === 'all' || (state.filter === 'done' ? a.completed : !a.completed);
    const roleOk = state.roleFilter === 'all' || (state.roleFilter === 'none' ? !a.roleId : a.roleId === state.roleFilter);
    return statusOk && roleOk;
  });

  return `
    <section class="child-strip" aria-label="Linked children">
      ${state.children.map(c => `
        <button type="button" class="child-chip ${c.childUid === state.selectedChildId ? 'active' : ''}" data-select-child="${escapeHtml(c.childUid)}">
          <span class="chip-avatar">${escapeHtml(getInitial(c.name, c.email))}</span>
          <span class="chip-label">${escapeHtml(c.name || 'Child')}</span>
        </button>
      `).join('')}
      <button type="button" class="child-chip add-chip" id="quickAddChildBtn">
        ${icons.plus}<span>Add child</span>
      </button>
    </section>

    <section class="hero-card parent-hero">
      <div class="hero-card-top">
        <div class="hero-card-info">
          <span class="live-badge"><span class="live-dot"></span>Live monitoring</span>
          <h1>${escapeHtml(child?.name || 'Child')}’s Day</h1>
          <p class="hero-sub">App role: <strong>${escapeHtml(state.settings.childAppRole)}</strong> · ${completed} of ${total} done</p>
        </div>
        ${progressRingSvg(percent)}
      </div>
      <div class="hero-card-actions">
        <button type="button" class="btn btn-light btn-block" id="openAssignBtn">
          ${icons.plus}<span>Assign activity to ${escapeHtml(child?.name || 'child')}</span>
        </button>
      </div>
    </section>

    ${state.activitiesError ? `
      <section class="card error-banner">
        <h3>Couldn’t load activities</h3>
        <p>${escapeHtml(state.activitiesError)}</p>
        <p class="muted-text">Make sure you published the updated <code>firestore.rules</code> in Firebase Console.</p>
      </section>
    ` : `
      <section class="card list-card">
        <div class="card-header">
          <div>
            <span class="eyebrow">REAL-TIME CHECKLIST</span>
            <h2>Activities</h2>
          </div>
          <span class="count-badge">${total - completed} left</span>
        </div>

        <div class="filter-bar">
          <button type="button" class="pill-btn ${state.filter === 'all' ? 'active' : ''}" data-filter="all">All (${total})</button>
          <button type="button" class="pill-btn ${state.filter === 'todo' ? 'active' : ''}" data-filter="todo">To do (${total - completed})</button>
          <button type="button" class="pill-btn ${state.filter === 'done' ? 'active' : ''}" data-filter="done">Done (${completed})</button>
        </div>

        <div class="role-filter-row">
          <button type="button" class="role-filter-chip ${state.roleFilter === 'all' ? 'active' : ''}" data-role-filter="all">All roles</button>
          ${state.settings.activityRoles.map(r => `
            <button type="button" class="role-filter-chip ${state.roleFilter === r.id ? 'active' : ''}" style="--rc:${escapeHtml(r.color)}" data-role-filter="${escapeHtml(r.id)}">
              <span class="role-dot"></span>${escapeHtml(r.name)}
            </button>
          `).join('')}
        </div>

        <p class="helper-hint">Tap any activity’s role tag below to assign or change its role.</p>

        <div class="activity-list">
          ${filtered.length
            ? filtered.map(a =>
                renderActivityRow(a, {
                  isParentView: true,
                  childName: child?.name,
                  allowChildDeleteParentTasks: true
                })
              ).join('')
            : `<div class="empty-list"><strong>${total ? 'No matching activities' : 'No activities yet'}</strong><p>${total ? 'Try switching filters above.' : `Assign an activity above or wait for ${escapeHtml(child?.name || 'your child')} to add one.`}</p></div>`
          }
        </div>
      </section>
    `}
  `;
}

export function renderParentFamilyTab(state) {
  return `
    <section class="page-head">
      <span class="eyebrow">FAMILY MANAGEMENT</span>
      <h1>Linked Children</h1>
      <p class="subcopy">Create a child login to send to their device, or connect an existing child account.</p>
    </section>

    <section class="action-grid">
      <button type="button" class="action-tile primary-tile" id="familyCreateChildBtn">
        <span class="tile-icon">${icons.plus}</span>
        <div>
          <strong>Create child account</strong>
          <span>Set email &amp; password and send login details</span>
        </div>
      </button>
      <button type="button" class="action-tile" id="familyLinkChildBtn">
        <span class="tile-icon">${icons.family}</span>
        <div>
          <strong>Link existing account</strong>
          <span>Connect with a 6-character code from child’s app</span>
        </div>
      </button>
    </section>

    <section class="card">
      <div class="card-header">
        <div>
          <span class="eyebrow">CONNECTED ACCOUNTS</span>
          <h2>Your family (${state.children.length})</h2>
        </div>
      </div>

      ${state.children.length ? `
        <div class="member-list">
          ${state.children.map(c => `
            <div class="member-row">
              <span class="member-avatar">${escapeHtml(getInitial(c.name, c.email))}</span>
              <div class="member-info">
                <strong>${escapeHtml(c.name || 'Child')}</strong>
                <span class="member-email">${escapeHtml(c.email || '')}</span>
                <span class="member-badge">${escapeHtml(c.appRoleTitle || 'Explorer')}</span>
              </div>
              <div class="member-actions">
                <button type="button" class="btn btn-sm btn-secondary" data-view-child="${escapeHtml(c.childUid)}">Monitor</button>
                <button type="button" class="btn btn-sm btn-danger-ghost" data-unlink-child="${escapeHtml(c.childUid)}" data-unlink-name="${escapeHtml(c.name || 'this child')}">Unlink</button>
              </div>
            </div>
          `).join('')}
        </div>
      ` : `
        <div class="empty-list">
          <strong>No children linked yet</strong>
          <p>Use “Create child account” above to set up your child’s login and link it automatically.</p>
        </div>
      `}
    </section>
  `;
}

export function renderParentRolesTab(state) {
  if (!state.children.length) {
    return `
      <section class="card empty-hero">
        <div class="empty-illustration">${icons.tag}</div>
        <h2>Link a child first</h2>
        <p>Once your child’s account is linked, you can customize app roles, permissions, and activity roles for them here.</p>
        <button type="button" class="btn btn-primary" id="rolesAddChildBtn">${icons.plus}<span>Add child account</span></button>
      </section>
    `;
  }

  const child = getSelectedChild(state);
  return `
    <section class="page-head">
      <span class="eyebrow">ROLES &amp; PERMISSIONS</span>
      <h1>Family &amp; Activity Roles</h1>
      <p class="subcopy">Configure app roles and custom tags for ${escapeHtml(child?.name || 'your child')}.</p>
    </section>

    ${state.children.length > 1 ? `
      <section class="child-strip">
        ${state.children.map(c => `
          <button type="button" class="child-chip ${c.childUid === state.selectedChildId ? 'active' : ''}" data-select-child="${escapeHtml(c.childUid)}">
            <span class="chip-avatar">${escapeHtml(getInitial(c.name, c.email))}</span>
            <span class="chip-label">${escapeHtml(c.name || 'Child')}</span>
          </button>
        `).join('')}
      </section>
    ` : ''}

    <section class="card">
      <div class="card-header">
        <div>
          <span class="eyebrow">APP ROLES</span>
          <h2>Member Roles &amp; Rules</h2>
        </div>
      </div>
      <form id="appRolesForm" class="stack-md">
        <div class="two-col">
          <label class="field">
            <span>Your parent role label</span>
            <input type="text" id="parentAppRoleInput" value="${escapeHtml(state.settings.parentAppRole)}" placeholder="e.g. Dad, Mom, Parent" maxlength="24" required />
          </label>
          <label class="field">
            <span>${escapeHtml(child?.name || 'Child')}’s app role</span>
            <input type="text" id="childAppRoleInput" value="${escapeHtml(state.settings.childAppRole)}" placeholder="e.g. Explorer, Scholar" maxlength="24" required />
          </label>
        </div>

        <label class="switch-row">
          <div>
            <strong>Child can create activities</strong>
            <span>Allow ${escapeHtml(child?.name || 'your child')} to add their own daily tasks</span>
          </div>
          <input type="checkbox" id="allowChildCreateToggle" ${state.settings.allowChildCreate ? 'checked' : ''} />
        </label>

        <label class="switch-row">
          <div>
            <strong>Child can delete parent-assigned tasks</strong>
            <span>Keep off so tasks you assign stay protected</span>
          </div>
          <input type="checkbox" id="allowChildDeleteToggle" ${state.settings.allowChildDeleteParentTasks ? 'checked' : ''} />
        </label>

        <button type="submit" class="btn btn-primary btn-block" id="saveAppRolesBtn">Save app roles</button>
      </form>
    </section>

    <section class="card">
      <div class="card-header">
        <div>
          <span class="eyebrow">ACTIVITY ROLES</span>
          <h2>Custom Activity Tags</h2>
        </div>
        <span class="count-badge">${state.settings.activityRoles.length} roles</span>
      </div>

      <div class="role-manage-list">
        ${state.settings.activityRoles.map(r => `
          <div class="role-manage-item">
            <span class="role-pill lg" style="--rc:${escapeHtml(r.color)}"><span class="role-dot"></span>${escapeHtml(r.name)}</span>
            ${state.settings.activityRoles.length > 1 ? `
              <button type="button" class="icon-action danger" data-remove-role="${escapeHtml(r.id)}" aria-label="Remove role ${escapeHtml(r.name)}">
                ${icons.close}
              </button>
            ` : ''}
          </div>
        `).join('')}
      </div>

      <form id="addRoleForm" class="add-role-form">
        <label class="field">
          <span>Add a new activity role</span>
          <input type="text" id="newRoleName" placeholder="e.g. Homework, Sports, Kindness" maxlength="24" required />
        </label>
        <div class="swatch-row" role="radiogroup" aria-label="Role color">
          ${ROLE_COLORS.map((color, idx) => `
            <label class="swatch">
              <input type="radio" name="roleColor" value="${color}" ${idx === 0 ? 'checked' : ''} />
              <span style="background:${color}"></span>
            </label>
          `).join('')}
        </div>
        <button type="submit" class="btn btn-secondary btn-block">${icons.plus}<span>Add activity role</span></button>
      </form>
    </section>
  `;
}

export function renderAccountTab(state) {
  const isParent = state.profile?.role === 'parent';
  const name = state.profile?.name || state.user?.email?.split('@')[0] || 'User';
  return `
    <section class="page-head">
      <span class="eyebrow">ACCOUNT</span>
      <h1>Profile &amp; App</h1>
    </section>

    <section class="card profile-card">
      <div class="profile-top">
        <span class="member-avatar lg">${escapeHtml(getInitial(name, state.user?.email))}</span>
        <div class="profile-meta">
          <h2>${escapeHtml(name)}</h2>
          <p>${escapeHtml(state.user?.email || '')}</p>
          <span class="member-badge">${isParent ? escapeHtml(state.profile?.appRoleTitle || 'Parent') : `Child · ${escapeHtml(state.settings.childAppRole)}`}</span>
        </div>
      </div>

      <form id="profileNameForm" class="stack-sm">
        <label class="field">
          <span>Display name</span>
          <input type="text" id="editDisplayName" value="${escapeHtml(name)}" required maxlength="40" />
        </label>
        <button type="submit" class="btn btn-secondary btn-block">Update name</button>
      </form>
    </section>

    <section class="card pwa-card">
      <div class="card-header">
        <div>
          <span class="eyebrow">PROGRESSIVE WEB APP</span>
          <h2>Install on your phone</h2>
        </div>
      </div>
      ${state.deferredInstallPrompt ? `
        <p class="subcopy">Add DayBuddy to your home screen for a fast, full-screen app experience.</p>
        <button type="button" class="btn btn-primary btn-block" id="installPwaBtn">
          ${icons.download}<span>Install DayBuddy</span>
        </button>
      ` : `
        <p class="subcopy">On Android Chrome tap <strong>⋮ → Install app</strong>. On iPhone Safari tap <strong>Share → Add to Home Screen</strong>.</p>
      `}
    </section>

    <button type="button" class="btn btn-danger-outline btn-block" id="signOutBtn">
      ${icons.logout}<span>Sign out</span>
    </button>
  `;
}

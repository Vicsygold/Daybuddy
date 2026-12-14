/**
 * Child Dashboard Views (src/ui/childView.js)
 * -------------------------------------------
 * Builds the HTML for the screens a child sees after logging in:
 * 1. renderChildTodayTab()  — Greeting, progress ring, quick-add activity form, and checklist
 * 2. renderChildFamilyTab() — Connected parents and the 6-character Link Code generator
 */

import {
  escapeHtml,
  getInitial,
  icons,
  progressRingSvg,
  renderActivityRow
} from './helpers.js';

export function renderChildTodayTab(state) {
  const completed = state.activities.filter(a => a.completed).length;
  const total = state.activities.length;
  const percent = total ? Math.round((completed / total) * 100) : 0;
  const shown = state.activities.filter(
    a => state.filter === 'all' || (state.filter === 'done' ? a.completed : !a.completed)
  );
  const dateText = new Date().toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric'
  });
  const childName = state.profile?.name || state.user?.email?.split('@')[0] || 'Buddy';

  return `
    <section class="hero-card child-hero">
      <div class="hero-card-top">
        <div class="hero-card-info">
          <div class="hero-badges">
            <span class="date-pill">${escapeHtml(dateText)}</span>
            <span class="role-status-pill">${escapeHtml(state.settings.childAppRole)}</span>
          </div>
          <h1>Hi, ${escapeHtml(childName)}!</h1>
          <p class="hero-sub">${
            total === 0
              ? 'Ready for your first win today?'
              : completed === total
                ? 'Amazing! You completed everything!'
                : `${total - completed} ${total - completed === 1 ? 'activity' : 'activities'} left to go.`
          }</p>
        </div>
        ${progressRingSvg(percent)}
      </div>
    </section>

    ${state.activitiesError ? `
      <section class="card error-banner">
        <h3>Couldn’t load your activities</h3>
        <p>${escapeHtml(state.activitiesError)}</p>
      </section>
    ` : `
      ${state.settings.allowChildCreate ? `
        <section class="card compose-card">
          <form id="childAddForm" class="stack-sm">
            <div class="compose-row">
              <input id="childActivityInput" type="text" maxlength="100" placeholder="What would you like to do today?" required />
              <button type="submit" class="btn btn-primary compose-btn" id="childAddSubmit">
                ${icons.plus}<span>Add</span>
              </button>
            </div>
            <div class="role-picker-inline">
              <button type="button" class="role-filter-chip ${!state.childNewRoleId ? 'active' : ''}" data-pick-child-role="">No role</button>
              ${state.settings.activityRoles.map(r => `
                <button type="button" class="role-filter-chip ${state.childNewRoleId === r.id ? 'active' : ''}" style="--rc:${escapeHtml(r.color)}" data-pick-child-role="${escapeHtml(r.id)}">
                  <span class="role-dot"></span>${escapeHtml(r.name)}
                </button>
              `).join('')}
            </div>
          </form>
        </section>
      ` : `
        <section class="card info-strip">
          <p>Your ${escapeHtml(state.settings.parentAppRole.toLowerCase())} manages your checklist for today. Tick off tasks as you finish them!</p>
        </section>
      `}

      <section class="card list-card">
        <div class="card-header">
          <div>
            <span class="eyebrow">TODAY’S CHECKLIST</span>
            <h2>My Activities</h2>
          </div>
          <span class="count-badge">${completed}/${total}</span>
        </div>

        <div class="filter-bar">
          <button type="button" class="pill-btn ${state.filter === 'all' ? 'active' : ''}" data-filter="all">All</button>
          <button type="button" class="pill-btn ${state.filter === 'todo' ? 'active' : ''}" data-filter="todo">To do</button>
          <button type="button" class="pill-btn ${state.filter === 'done' ? 'active' : ''}" data-filter="done">Done</button>
        </div>

        <div class="activity-list">
          ${shown.length
            ? shown.map(a =>
                renderActivityRow(a, {
                  isParentView: false,
                  childName,
                  allowChildDeleteParentTasks: state.settings.allowChildDeleteParentTasks
                })
              ).join('')
            : `<div class="empty-list"><strong>${total ? 'Nothing in this view' : 'Your list is ready for a first win'}</strong><p>${total ? 'Try another filter above.' : 'Add your first activity above to get started.'}</p></div>`
          }
        </div>
      </section>
    `}
  `;
}

export function renderChildFamilyTab(state) {
  return `
    <section class="page-head">
      <span class="eyebrow">FAMILY CONNECTION</span>
      <h1>My Family</h1>
      <p class="subcopy">Your app role is <strong>${escapeHtml(state.settings.childAppRole)}</strong>. Connect a parent so they can cheer you on and assign activities.</p>
    </section>

    <section class="card">
      <div class="card-header">
        <div>
          <span class="eyebrow">CONNECTED PARENTS</span>
          <h2>Who monitors my progress</h2>
        </div>
      </div>
      ${state.parents.length ? `
        <div class="member-list">
          ${state.parents.map(p => `
            <div class="member-row">
              <span class="member-avatar">${escapeHtml(getInitial(p.parentName, p.parentEmail))}</span>
              <div class="member-info">
                <strong>${escapeHtml(p.parentName || 'Parent')}</strong>
                <span class="member-email">${escapeHtml(p.parentEmail || '')}</span>
                <span class="member-badge">${escapeHtml(p.parentRoleLabel || 'Parent')}</span>
              </div>
            </div>
          `).join('')}
        </div>
      ` : `
        <div class="empty-list">
          <strong>Not connected to a parent yet</strong>
          <p>Generate a link code below and give it to your parent to enter in their DayBuddy app.</p>
        </div>
      `}
    </section>

    <section class="card link-code-card">
      <div class="card-header">
        <div>
          <span class="eyebrow">CONNECT AN EXISTING ACCOUNT</span>
          <h2>Parent Link Code</h2>
        </div>
      </div>
      <p class="subcopy">Share this one-time code with your parent so they can link this account from their Parent Dashboard.</p>
      ${state.generatedLinkCode ? `
        <div class="code-box">
          <span class="code-value">${escapeHtml(state.generatedLinkCode)}</span>
          <button type="button" class="btn btn-secondary btn-sm" id="copyLinkCodeBtn">${icons.copy}<span>Copy</span></button>
        </div>
      ` : ''}
      <button type="button" class="btn btn-primary btn-block" id="genLinkCodeBtn">
        ${state.generatedLinkCode ? 'Generate new code' : 'Generate link code'}
      </button>
    </section>
  `;
}

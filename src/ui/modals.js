/**
 * Modals & Bottom Sheets (src/ui/modals.js)
 * -----------------------------------------
 * Renders all slide-up sheets on mobile (centered dialogs on desktop):
 * - add-child:       Create a child login OR link an existing child with a code
 * - credentials:     Show & copy/share the new child's email and password
 * - assign-activity: Parent assigns a new activity + role + note to a child
 * - edit-role:       Parent assigns or changes the role tag on any activity
 * - confirm:         Clean confirmation sheet for deleting or unlinking
 */

import {
  addActivityItem,
  createChildAccountAndLink,
  generateFriendlyPassword,
  linkExistingChildByCode,
  updateActivityRole
} from '../familyService.js';
import { authError, copyText, escapeHtml, icons, showToast } from './helpers.js';
import { getSelectedChild } from './parentView.js';

export function renderModal(state, { openModal, closeModal, onChildSelected, onRender }) {
  const host = document.querySelector('#modalHost');
  if (!host) return;
  if (!state.modal) {
    host.innerHTML = '';
    return;
  }

  const m = state.modal;
  let inner = '';

  if (m.type === 'add-child') {
    const isCreate = m.mode !== 'link';
    inner = `
      <div class="sheet-head">
        <h3>${isCreate ? 'Create child account' : 'Link existing child'}</h3>
        <button type="button" class="icon-action" id="closeModalBtn" aria-label="Close">${icons.close}</button>
      </div>
      <div class="segmented modal-seg">
        <button type="button" class="seg-btn ${isCreate ? 'active' : ''}" id="modalCreateTab">Create new</button>
        <button type="button" class="seg-btn ${!isCreate ? 'active' : ''}" id="modalLinkTab">Link existing</button>
      </div>
      ${isCreate ? `
        <form id="createChildForm" class="stack-md">
          <p class="subcopy">Set up an email &amp; password for your child. You’ll stay logged in and get ready-to-send login details.</p>
          <label class="field">
            <span>Child’s name</span>
            <input type="text" id="childNameInput" placeholder="e.g. David" required maxlength="40" />
          </label>
          <label class="field">
            <span>Child’s email</span>
            <input type="email" id="childEmailInput" placeholder="child@example.com" required />
          </label>
          <label class="field">
            <span>Create password for child</span>
            <div class="input-with-btn">
              <input type="text" id="childPasswordInput" placeholder="At least 6 characters" required minlength="6" />
              <button type="button" class="text-btn" id="genPwBtn">Generate</button>
            </div>
          </label>
          <label class="field">
            <span>Child’s app role</span>
            <input type="text" id="childRoleTitleInput" value="Explorer" placeholder="e.g. Explorer, Scholar" maxlength="24" />
          </label>
          <p class="form-error" id="modalError"></p>
          <button type="submit" class="btn btn-primary btn-block" id="createChildSubmit">Create &amp; link child</button>
        </form>
      ` : `
        <form id="linkChildForm" class="stack-md">
          <p class="subcopy">Ask your child to open <strong>Family → Generate link code</strong> in their DayBuddy account and enter the 6-character code below.</p>
          <label class="field">
            <span>6-character link code</span>
            <input type="text" id="linkCodeInput" class="code-input" placeholder="e.g. K7M4P2" required maxlength="10" autocomplete="off" />
          </label>
          <p class="form-error" id="modalError"></p>
          <button type="submit" class="btn btn-primary btn-block" id="linkChildSubmit">Connect child account</button>
        </form>
      `}
    `;
  } else if (m.type === 'credentials') {
    const shareText = `DayBuddy Login for ${m.childName}\nApp: ${window.location.origin}\nEmail: ${m.childEmail}\nPassword: ${m.childPassword}`;
    inner = `
      <div class="sheet-head">
        <h3>Child account ready!</h3>
        <button type="button" class="icon-action" id="closeModalBtn" aria-label="Close">${icons.close}</button>
      </div>
      <div class="stack-md">
        <p class="subcopy">Send these login details to <strong>${escapeHtml(m.childName)}</strong> so they can sign in on their device.</p>
        <div class="cred-box">
          <div class="cred-row"><span>App link</span><strong>${escapeHtml(window.location.origin)}</strong></div>
          <div class="cred-row"><span>Email</span><strong>${escapeHtml(m.childEmail)}</strong></div>
          <div class="cred-row"><span>Password</span><strong>${escapeHtml(m.childPassword)}</strong></div>
        </div>
        <div class="action-row">
          <button type="button" class="btn btn-primary" id="copyCredsBtn">${icons.copy}<span>Copy details</span></button>
          ${navigator.share ? `<button type="button" class="btn btn-secondary" id="shareCredsBtn">${icons.share}<span>Share</span></button>` : ''}
        </div>
        <button type="button" class="btn btn-ghost btn-block" id="doneCredsBtn">Done</button>
      </div>
    `;
    m._shareText = shareText;
  } else if (m.type === 'assign-activity') {
    const child = getSelectedChild(state);
    inner = `
      <div class="sheet-head">
        <h3>Assign to ${escapeHtml(child?.name || 'child')}</h3>
        <button type="button" class="icon-action" id="closeModalBtn" aria-label="Close">${icons.close}</button>
      </div>
      <form id="assignActivityForm" class="stack-md">
        <label class="field">
          <span>Activity</span>
          <input type="text" id="assignTitle" placeholder="e.g. Finish science reading" required maxlength="100" />
        </label>
        <label class="field">
          <span>Note or tip (optional)</span>
          <input type="text" id="assignNote" placeholder="e.g. Pages 12–16 before dinner" maxlength="140" />
        </label>
        <div class="field-group">
          <span class="field-label">Activity role</span>
          <div class="role-select-grid">
            <label class="role-radio">
              <input type="radio" name="assignRole" value="" checked />
              <span>No role</span>
            </label>
            ${state.settings.activityRoles.map(r => `
              <label class="role-radio" style="--rc:${escapeHtml(r.color)}">
                <input type="radio" name="assignRole" value="${escapeHtml(r.id)}" />
                <span><i class="role-dot"></i>${escapeHtml(r.name)}</span>
              </label>
            `).join('')}
          </div>
        </div>
        <p class="form-error" id="modalError"></p>
        <button type="submit" class="btn btn-primary btn-block" id="assignSubmit">Assign activity</button>
      </form>
    `;
  } else if (m.type === 'edit-role') {
    const act = m.activity;
    inner = `
      <div class="sheet-head">
        <h3>Assign role to activity</h3>
        <button type="button" class="icon-action" id="closeModalBtn" aria-label="Close">${icons.close}</button>
      </div>
      <div class="stack-md">
        <p class="subcopy">Choose a role for <strong>“${escapeHtml(act.title)}”</strong>:</p>
        <div class="role-tap-list">
          <button type="button" class="role-tap-item ${!act.roleId ? 'selected' : ''}" data-apply-role="">
            <span>No role</span>
            ${!act.roleId ? icons.check : ''}
          </button>
          ${state.settings.activityRoles.map(r => `
            <button type="button" class="role-tap-item ${act.roleId === r.id ? 'selected' : ''}" style="--rc:${escapeHtml(r.color)}" data-apply-role="${escapeHtml(r.id)}">
              <span class="role-tap-label"><i class="role-dot"></i>${escapeHtml(r.name)}</span>
              ${act.roleId === r.id ? icons.check : ''}
            </button>
          `).join('')}
        </div>
      </div>
    `;
  } else if (m.type === 'confirm') {
    inner = `
      <div class="sheet-head">
        <h3>${escapeHtml(m.title)}</h3>
        <button type="button" class="icon-action" id="closeModalBtn" aria-label="Close">${icons.close}</button>
      </div>
      <div class="stack-md">
        <p class="subcopy">${escapeHtml(m.body)}</p>
        <div class="action-row">
          <button type="button" class="btn btn-secondary" id="cancelConfirmBtn">Cancel</button>
          <button type="button" class="btn btn-danger" id="okConfirmBtn">${escapeHtml(m.confirmLabel || 'Confirm')}</button>
        </div>
      </div>
    `;
  }

  host.innerHTML = `
    <div class="modal-backdrop" id="modalBackdrop">
      <div class="modal-sheet" role="dialog" aria-modal="true">
        <div class="sheet-handle"></div>
        ${inner}
      </div>
    </div>
  `;

  document.querySelector('#modalBackdrop').onclick = e => {
    if (e.target.id === 'modalBackdrop') closeModal();
  };
  const closeBtn = document.querySelector('#closeModalBtn');
  if (closeBtn) closeBtn.onclick = closeModal;

  if (m.type === 'add-child') {
    document.querySelector('#modalCreateTab').onclick = () => openModal({ type: 'add-child', mode: 'create' });
    document.querySelector('#modalLinkTab').onclick = () => openModal({ type: 'add-child', mode: 'link' });

    const genPwBtn = document.querySelector('#genPwBtn');
    if (genPwBtn) {
      genPwBtn.onclick = () => {
        document.querySelector('#childPasswordInput').value = generateFriendlyPassword();
      };
    }

    const createForm = document.querySelector('#createChildForm');
    if (createForm) {
      createForm.onsubmit = async e => {
        e.preventDefault();
        const submit = document.querySelector('#createChildSubmit');
        const errEl = document.querySelector('#modalError');
        const childName = document.querySelector('#childNameInput').value.trim();
        const childEmail = document.querySelector('#childEmailInput').value.trim();
        const childPassword = document.querySelector('#childPasswordInput').value;
        const childAppRole = document.querySelector('#childRoleTitleInput').value.trim() || 'Explorer';

        submit.disabled = true;
        submit.textContent = 'Creating account…';
        errEl.textContent = '';

        try {
          const result = await createChildAccountAndLink({
            parentUser: state.user,
            parentProfile: state.profile,
            childName,
            childEmail,
            childPassword,
            childAppRole
          });
          onChildSelected(result.childUid);
          openModal({ type: 'credentials', ...result });
        } catch (err) {
          errEl.textContent = authError(err);
          submit.disabled = false;
          submit.textContent = 'Create & link child';
        }
      };
    }

    const linkForm = document.querySelector('#linkChildForm');
    if (linkForm) {
      linkForm.onsubmit = async e => {
        e.preventDefault();
        const submit = document.querySelector('#linkChildSubmit');
        const errEl = document.querySelector('#modalError');
        const code = document.querySelector('#linkCodeInput').value;
        submit.disabled = true;
        submit.textContent = 'Connecting…';
        errEl.textContent = '';
        try {
          const result = await linkExistingChildByCode({
            parentUser: state.user,
            parentProfile: state.profile,
            code
          });
          state.tab = 'monitor';
          onChildSelected(result.childUid);
          closeModal();
          showToast(`Connected to ${result.childName}!`, 'success');
          onRender();
        } catch (err) {
          errEl.textContent = err.message || 'Could not link account.';
          submit.disabled = false;
          submit.textContent = 'Connect child account';
        }
      };
    }
  } else if (m.type === 'credentials') {
    document.querySelector('#copyCredsBtn').onclick = () => copyText(m._shareText, 'Login details copied!');
    const shareBtn = document.querySelector('#shareCredsBtn');
    if (shareBtn) {
      shareBtn.onclick = async () => {
        try {
          await navigator.share({ title: 'DayBuddy Login', text: m._shareText });
        } catch {
          // User cancelled share sheet
        }
      };
    }
    document.querySelector('#doneCredsBtn').onclick = () => {
      closeModal();
      state.tab = 'monitor';
      onRender();
    };
  } else if (m.type === 'assign-activity') {
    document.querySelector('#assignActivityForm').onsubmit = async e => {
      e.preventDefault();
      const submit = document.querySelector('#assignSubmit');
      const errEl = document.querySelector('#modalError');
      const title = document.querySelector('#assignTitle').value.trim();
      const note = document.querySelector('#assignNote').value.trim();
      const roleId = document.querySelector('input[name="assignRole"]:checked')?.value || '';
      const role = state.settings.activityRoles.find(r => r.id === roleId) || null;

      submit.disabled = true;
      submit.textContent = 'Assigning…';
      errEl.textContent = '';

      try {
        await addActivityItem({
          childUid: state.selectedChildId,
          title,
          note,
          role,
          actorUid: state.user.uid,
          actorName: state.profile.name || 'Parent',
          actorRoleLabel: state.settings.parentAppRole || state.profile.appRoleTitle || 'Parent',
          isParentAssigned: true
        });
        closeModal();
        showToast('Activity assigned!', 'success');
      } catch (err) {
        errEl.textContent = err.message || 'Could not assign activity.';
        submit.disabled = false;
        submit.textContent = 'Assign activity';
      }
    };
  } else if (m.type === 'edit-role') {
    document.querySelectorAll('[data-apply-role]').forEach(btn => {
      btn.onclick = async () => {
        const roleId = btn.dataset.applyRole;
        const role = state.settings.activityRoles.find(r => r.id === roleId) || null;
        try {
          await updateActivityRole({
            childUid: state.selectedChildId,
            activityId: m.activity.id,
            role
          });
          closeModal();
          showToast(role ? `Role set to ${role.name}` : 'Role cleared', 'success');
        } catch (err) {
          showToast(err.message || 'Could not update role.', 'error');
        }
      };
    });
  } else if (m.type === 'confirm') {
    document.querySelector('#cancelConfirmBtn').onclick = closeModal;
    document.querySelector('#okConfirmBtn').onclick = async () => {
      const btn = document.querySelector('#okConfirmBtn');
      btn.disabled = true;
      try {
        await m.onConfirm();
        closeModal();
      } catch (err) {
        showToast(err.message || 'Action failed.', 'error');
        btn.disabled = false;
      }
    };
  }
}

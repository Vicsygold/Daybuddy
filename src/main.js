/**
 * App Brain / Entry Point (src/main.js)
 * -------------------------------------
 * Think of this file as the conductor of an orchestra. It:
 * 1. Keeps track of app state (who is logged in, which tab is open, live tasks)
 * 2. Listens to Firebase in real time so parent & child screens stay in sync
 * 3. Calls the view modules in src/ui/ to draw the right screen
 * 4. Connects button clicks and form submissions to src/familyService.js
 */

import './style.css';
import { auth, db } from './firebase.js';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp
} from 'firebase/firestore';
import {
  ROLE_COLORS,
  addActivityItem,
  deleteActivityItem,
  generateChildLinkCode,
  getUserProfile,
  normalizeSettings,
  saveFamilySettings,
  saveUserProfile,
  toggleActivityItem,
  unlinkChildAccount
} from './familyService.js';
import { copyText, escapeHtml, getInitial, icons, showToast } from './ui/helpers.js';
import { renderAuth, renderLoading, renderRoleSetup } from './ui/authView.js';
import { renderChildFamilyTab, renderChildTodayTab } from './ui/childView.js';
import {
  renderAccountTab,
  renderParentFamilyTab,
  renderParentMonitorTab,
  renderParentRolesTab
} from './ui/parentView.js';
import { renderModal } from './ui/modals.js';

const root = document.querySelector('#app');

const state = {
  user: null,
  profile: null,
  loading: true,
  pendingSignup: null,
  authMode: 'login',
  signupRole: 'parent',
  tab: 'home',
  children: [],
  parents: [],
  selectedChildId: null,
  activities: [],
  activitiesError: '',
  settings: normalizeSettings(null),
  filter: 'all',
  roleFilter: 'all',
  childNewRoleId: '',
  generatedLinkCode: '',
  modal: null,
  deferredInstallPrompt: null
};

// Active Firestore real-time listeners (cleaned up on sign-out or child switch)
let unsubChildren = null;
let unsubParents = null;
let unsubActivities = null;
let unsubSettings = null;
let activeTargetChildId = null;

function cleanupChildListeners() {
  if (unsubActivities) {
    unsubActivities();
    unsubActivities = null;
  }
  if (unsubSettings) {
    unsubSettings();
    unsubSettings = null;
  }
  activeTargetChildId = null;
}

function cleanupAllListeners() {
  cleanupChildListeners();
  if (unsubChildren) {
    unsubChildren();
    unsubChildren = null;
  }
  if (unsubParents) {
    unsubParents();
    unsubParents = null;
  }
}

function subscribeToChildData(childUid) {
  if (!childUid) {
    cleanupChildListeners();
    state.activities = [];
    state.activitiesError = '';
    state.settings = normalizeSettings(null);
    return;
  }
  if (activeTargetChildId === childUid) return;

  cleanupChildListeners();
  activeTargetChildId = childUid;
  state.activitiesError = '';

  const q = query(collection(db, 'users', childUid, 'activities'), orderBy('createdAt', 'desc'));
  unsubActivities = onSnapshot(
    q,
    snapshot => {
      state.activities = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      state.activitiesError = '';
      render();
    },
    error => {
      state.activitiesError = error.message || 'Missing or insufficient permissions.';
      render();
    }
  );

  unsubSettings = onSnapshot(
    doc(db, 'users', childUid, 'settings', 'family'),
    snapshot => {
      state.settings = normalizeSettings(snapshot.exists() ? snapshot.data() : null);
      render();
    },
    () => {
      state.settings = normalizeSettings(null);
    }
  );
}

function subscribeForProfile() {
  cleanupAllListeners();
  if (!state.user || !state.profile) return;

  if (state.profile.role === 'parent') {
    state.tab = ['monitor', 'family', 'roles', 'account'].includes(state.tab) ? state.tab : 'monitor';
    unsubChildren = onSnapshot(
      collection(db, 'users', state.user.uid, 'children'),
      snapshot => {
        state.children = snapshot.docs
          .map(d => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (a.name || '').localeCompare(b.name || ''));

        const stillExists = state.children.some(c => c.childUid === state.selectedChildId);
        if (!stillExists) {
          state.selectedChildId = state.children[0]?.childUid || null;
        }
        subscribeToChildData(state.selectedChildId);
        render();
      },
      error => {
        state.activitiesError = error.message || 'Could not load linked children.';
        render();
      }
    );
  } else {
    state.tab = ['today', 'family', 'account'].includes(state.tab) ? state.tab : 'today';
    state.selectedChildId = state.user.uid;
    subscribeToChildData(state.user.uid);
    unsubParents = onSnapshot(
      collection(db, 'users', state.user.uid, 'parents'),
      snapshot => {
        state.parents = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
        render();
      },
      () => {
        state.parents = [];
      }
    );
  }
}

function showModal() {
  renderModal(state, {
    openModal,
    closeModal,
    onChildSelected: childUid => {
      state.selectedChildId = childUid;
      subscribeToChildData(childUid);
    },
    onRender: render
  });
}

function openModal(modal) {
  state.modal = modal;
  showModal();
}

function closeModal() {
  state.modal = null;
  showModal();
}

function renderAppShell() {
  const isParent = state.profile.role === 'parent';
  const navItems = isParent
    ? [
        { id: 'monitor', label: 'Monitor', icon: icons.monitor },
        { id: 'family', label: 'Family', icon: icons.family },
        { id: 'roles', label: 'Roles', icon: icons.tag },
        { id: 'account', label: 'Account', icon: icons.user }
      ]
    : [
        { id: 'today', label: 'Today', icon: icons.checklist },
        { id: 'family', label: 'Family', icon: icons.family },
        { id: 'account', label: 'Account', icon: icons.user }
      ];

  let mainContent = '';
  if (isParent) {
    if (state.tab === 'family') mainContent = renderParentFamilyTab(state);
    else if (state.tab === 'roles') mainContent = renderParentRolesTab(state);
    else if (state.tab === 'account') mainContent = renderAccountTab(state);
    else mainContent = renderParentMonitorTab(state);
  } else {
    if (state.tab === 'family') mainContent = renderChildFamilyTab(state);
    else if (state.tab === 'account') mainContent = renderAccountTab(state);
    else mainContent = renderChildTodayTab(state);
  }

  root.innerHTML = `
    <div class="app-shell">
      <header class="topbar">
        <div class="topbar-inner">
          <div class="brand-row">
            <span class="brand-badge">${icons.check}</span>
            <span class="brand-name">DayBuddy</span>
            <span class="role-tag ${isParent ? 'is-parent' : 'is-child'}">${isParent ? 'Parent' : 'Child'}</span>
          </div>

          <nav class="desktop-nav" aria-label="Main navigation">
            ${navItems.map(item => `
              <button type="button" class="nav-pill ${state.tab === item.id ? 'active' : ''}" data-nav="${item.id}">
                ${item.icon}<span>${item.label}</span>
              </button>
            `).join('')}
          </nav>

          <div class="topbar-right">
            ${state.deferredInstallPrompt ? `
              <button type="button" class="icon-pill" id="topInstallBtn" aria-label="Install app" title="Install app">
                ${icons.download}
              </button>
            ` : ''}
            <button type="button" class="avatar-btn" data-nav="account" aria-label="Account">
              ${escapeHtml(getInitial(state.profile.name, state.user?.email))}
            </button>
          </div>
        </div>
      </header>

      <main class="main-content">
        <div class="container">
          ${mainContent}
        </div>
      </main>

      <nav class="bottom-nav" aria-label="Mobile navigation">
        ${navItems.map(item => `
          <button type="button" class="bottom-nav-btn ${state.tab === item.id ? 'active' : ''}" data-nav="${item.id}">
            <span class="bottom-nav-icon">${item.icon}</span>
            <span class="bottom-nav-label">${item.label}</span>
          </button>
        `).join('')}
      </nav>
    </div>
    <div id="modalHost"></div>
  `;

  bindAppEvents();
  showModal();
}

function bindAppEvents() {
  document.querySelectorAll('[data-nav]').forEach(btn => {
    btn.onclick = () => {
      state.tab = btn.dataset.nav;
      window.scrollTo(0, 0);
      render();
    };
  });

  const topInstall = document.querySelector('#topInstallBtn');
  if (topInstall) topInstall.onclick = triggerInstallPrompt;
  const pwaBtn = document.querySelector('#installPwaBtn');
  if (pwaBtn) pwaBtn.onclick = triggerInstallPrompt;

  document.querySelectorAll('[data-select-child]').forEach(btn => {
    btn.onclick = () => {
      state.selectedChildId = btn.dataset.selectChild;
      state.filter = 'all';
      state.roleFilter = 'all';
      subscribeToChildData(state.selectedChildId);
      render();
    };
  });

  document.querySelectorAll('[data-view-child]').forEach(btn => {
    btn.onclick = () => {
      state.selectedChildId = btn.dataset.viewChild;
      state.tab = 'monitor';
      subscribeToChildData(state.selectedChildId);
      render();
    };
  });

  ['#openCreateChildBtn', '#quickAddChildBtn', '#familyCreateChildBtn', '#rolesAddChildBtn'].forEach(sel => {
    const el = document.querySelector(sel);
    if (el) el.onclick = () => openModal({ type: 'add-child', mode: 'create' });
  });
  ['#openLinkChildBtn', '#familyLinkChildBtn'].forEach(sel => {
    const el = document.querySelector(sel);
    if (el) el.onclick = () => openModal({ type: 'add-child', mode: 'link' });
  });

  const assignBtn = document.querySelector('#openAssignBtn');
  if (assignBtn) assignBtn.onclick = () => openModal({ type: 'assign-activity' });

  document.querySelectorAll('[data-filter]').forEach(btn => {
    btn.onclick = () => {
      state.filter = btn.dataset.filter;
      render();
    };
  });
  document.querySelectorAll('[data-role-filter]').forEach(btn => {
    btn.onclick = () => {
      state.roleFilter = btn.dataset.roleFilter;
      render();
    };
  });

  document.querySelectorAll('[data-toggle]').forEach(btn => {
    btn.onclick = async () => {
      const targetUid = state.profile.role === 'parent' ? state.selectedChildId : state.user.uid;
      const item = state.activities.find(a => a.id === btn.dataset.toggle);
      if (!item || !targetUid) return;
      try {
        await toggleActivityItem({ childUid: targetUid, activityId: item.id, completed: item.completed });
      } catch (err) {
        showToast(err.message || 'Could not update activity.', 'error');
      }
    };
  });

  document.querySelectorAll('[data-edit-role]').forEach(btn => {
    btn.onclick = () => {
      const item = state.activities.find(a => a.id === btn.dataset.editRole);
      if (item) openModal({ type: 'edit-role', activity: item });
    };
  });

  document.querySelectorAll('[data-delete]').forEach(btn => {
    btn.onclick = () => {
      const item = state.activities.find(a => a.id === btn.dataset.delete);
      if (!item) return;
      openModal({
        type: 'confirm',
        title: 'Delete activity?',
        body: `Remove “${item.title}” from the checklist?`,
        confirmLabel: 'Delete',
        onConfirm: async () => {
          const targetUid = state.profile.role === 'parent' ? state.selectedChildId : state.user.uid;
          await deleteActivityItem({ childUid: targetUid, activityId: item.id });
          showToast('Activity deleted');
        }
      });
    };
  });

  document.querySelectorAll('[data-unlink-child]').forEach(btn => {
    btn.onclick = () => {
      const childUid = btn.dataset.unlinkChild;
      const childName = btn.dataset.unlinkName;
      openModal({
        type: 'confirm',
        title: `Unlink ${childName}?`,
        body: 'You will stop seeing their activities until linked again. Their account and tasks will not be deleted.',
        confirmLabel: 'Unlink',
        onConfirm: async () => {
          await unlinkChildAccount({ parentUid: state.user.uid, childUid });
          showToast(`Unlinked ${childName}`);
        }
      });
    };
  });

  document.querySelectorAll('[data-pick-child-role]').forEach(btn => {
    btn.onclick = () => {
      state.childNewRoleId = btn.dataset.pickChildRole;
      document.querySelectorAll('[data-pick-child-role]').forEach(b => {
        b.classList.toggle('active', b.dataset.pickChildRole === state.childNewRoleId);
      });
    };
  });

  const childAddForm = document.querySelector('#childAddForm');
  if (childAddForm) {
    childAddForm.onsubmit = async e => {
      e.preventDefault();
      const input = document.querySelector('#childActivityInput');
      const submit = document.querySelector('#childAddSubmit');
      const title = input.value.trim();
      if (!title) return;
      const selectedRole = state.settings.activityRoles.find(r => r.id === state.childNewRoleId) || null;
      submit.disabled = true;
      try {
        await addActivityItem({
          childUid: state.user.uid,
          title,
          role: selectedRole,
          actorUid: state.user.uid,
          actorName: state.profile.name || 'Child',
          isParentAssigned: false
        });
        input.value = '';
        state.childNewRoleId = '';
        showToast('Activity added!', 'success');
      } catch (err) {
        showToast(err.message || 'Could not save activity.', 'error');
      } finally {
        submit.disabled = false;
      }
    };
  }

  const genCodeBtn = document.querySelector('#genLinkCodeBtn');
  if (genCodeBtn) {
    genCodeBtn.onclick = async () => {
      genCodeBtn.disabled = true;
      genCodeBtn.textContent = 'Generating…';
      try {
        state.generatedLinkCode = await generateChildLinkCode({
          childUser: state.user,
          childProfile: state.profile
        });
        showToast('Link code ready! Share it with your parent.', 'success');
        render();
      } catch (err) {
        showToast(err.message || 'Could not generate link code.', 'error');
        genCodeBtn.disabled = false;
        genCodeBtn.textContent = 'Generate link code';
      }
    };
  }

  const copyCodeBtn = document.querySelector('#copyLinkCodeBtn');
  if (copyCodeBtn) {
    copyCodeBtn.onclick = () => copyText(state.generatedLinkCode, 'Link code copied!');
  }

  const appRolesForm = document.querySelector('#appRolesForm');
  if (appRolesForm) {
    appRolesForm.onsubmit = async e => {
      e.preventDefault();
      const btn = document.querySelector('#saveAppRolesBtn');
      const parentAppRole = document.querySelector('#parentAppRoleInput').value.trim() || 'Parent';
      const childAppRole = document.querySelector('#childAppRoleInput').value.trim() || 'Explorer';
      const allowChildCreate = document.querySelector('#allowChildCreateToggle').checked;
      const allowChildDeleteParentTasks = document.querySelector('#allowChildDeleteToggle').checked;

      btn.disabled = true;
      btn.textContent = 'Saving…';
      try {
        await saveFamilySettings({
          childUid: state.selectedChildId,
          parentUid: state.user.uid,
          settings: {
            ...state.settings,
            parentAppRole,
            childAppRole,
            allowChildCreate,
            allowChildDeleteParentTasks
          }
        });
        await saveUserProfile(state.user.uid, { appRoleTitle: parentAppRole });
        state.profile.appRoleTitle = parentAppRole;
        showToast('App roles saved!', 'success');
      } catch (err) {
        showToast(err.message || 'Could not save app roles.', 'error');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Save app roles';
      }
    };
  }

  const addRoleForm = document.querySelector('#addRoleForm');
  if (addRoleForm) {
    addRoleForm.onsubmit = async e => {
      e.preventDefault();
      const nameInput = document.querySelector('#newRoleName');
      const name = nameInput.value.trim();
      const color = document.querySelector('input[name="roleColor"]:checked')?.value || ROLE_COLORS[0];
      if (!name) return;
      const id = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36).slice(-4)}`;
      const nextRoles = [...state.settings.activityRoles, { id, name, color }];
      try {
        await saveFamilySettings({
          childUid: state.selectedChildId,
          parentUid: state.user.uid,
          settings: { ...state.settings, activityRoles: nextRoles }
        });
        nameInput.value = '';
        showToast(`Role “${name}” added!`, 'success');
      } catch (err) {
        showToast(err.message || 'Could not add role.', 'error');
      }
    };
  }

  document.querySelectorAll('[data-remove-role]').forEach(btn => {
    btn.onclick = async () => {
      const id = btn.dataset.removeRole;
      const nextRoles = state.settings.activityRoles.filter(r => r.id !== id);
      if (!nextRoles.length) return;
      try {
        await saveFamilySettings({
          childUid: state.selectedChildId,
          parentUid: state.user.uid,
          settings: { ...state.settings, activityRoles: nextRoles }
        });
        showToast('Activity role removed');
      } catch (err) {
        showToast(err.message || 'Could not remove role.', 'error');
      }
    };
  });

  const profileNameForm = document.querySelector('#profileNameForm');
  if (profileNameForm) {
    profileNameForm.onsubmit = async e => {
      e.preventDefault();
      const newName = document.querySelector('#editDisplayName').value.trim();
      if (!newName) return;
      try {
        state.profile = await saveUserProfile(state.user.uid, { name: newName });
        showToast('Name updated!', 'success');
        render();
      } catch (err) {
        showToast(err.message || 'Could not update name.', 'error');
      }
    };
  }

  const signOutBtn = document.querySelector('#signOutBtn');
  if (signOutBtn) signOutBtn.onclick = () => signOut(auth);
}

function render() {
  if (state.loading) {
    renderLoading(root);
    return;
  }
  if (!state.user) {
    renderAuth(root, state, { onInstall: triggerInstallPrompt });
    return;
  }
  if (!state.profile) {
    renderRoleSetup(root, state, {
      onProfileSaved: profile => {
        state.profile = profile;
        subscribeForProfile();
        render();
      }
    });
    return;
  }
  renderAppShell();
}

async function triggerInstallPrompt() {
  if (!state.deferredInstallPrompt) return;
  state.deferredInstallPrompt.prompt();
  await state.deferredInstallPrompt.userChoice;
  state.deferredInstallPrompt = null;
  render();
}

window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  state.deferredInstallPrompt = e;
  render();
});

window.addEventListener('appinstalled', () => {
  state.deferredInstallPrompt = null;
  showToast('DayBuddy installed!', 'success');
  render();
});

onAuthStateChanged(auth, async user => {
  state.user = user;
  state.modal = null;
  state.generatedLinkCode = '';
  state.filter = 'all';
  state.roleFilter = 'all';

  if (!user) {
    cleanupAllListeners();
    state.profile = null;
    state.children = [];
    state.parents = [];
    state.activities = [];
    state.selectedChildId = null;
    state.loading = false;
    render();
    return;
  }

  state.loading = true;
  render();

  try {
    let profile = await getUserProfile(user.uid);
    if (!profile && state.pendingSignup && state.pendingSignup.email === (user.email || '').toLowerCase()) {
      profile = await saveUserProfile(user.uid, {
        ...state.pendingSignup,
        createdAt: serverTimestamp()
      });
      state.pendingSignup = null;
    }

    state.profile = profile;
    state.loading = false;

    if (profile) {
      subscribeForProfile();
    } else {
      // Existing account from before the update: default onboarding choice to 'child'
      state.signupRole = 'child';
    }
    render();
  } catch (err) {
    state.loading = false;
    state.profile = null;
    render();
    showToast(err.message || 'Please finish setting up your profile.', 'error');
  }
});

render();

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(console.error);
  });
}

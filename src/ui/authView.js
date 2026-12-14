/**
 * Auth & Onboarding Views (src/ui/authView.js)
 * --------------------------------------------
 * Handles the screens a user sees before entering the main app:
 * 1. renderLoading()    — Shown briefly while Firebase checks who is signed in
 * 2. renderAuth()       — The Sign In and Create Account screen (Parent or Child)
 * 3. renderRoleSetup()  — Shown once for existing accounts that don't have a role yet
 */

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut
} from 'firebase/auth';
import { serverTimestamp } from 'firebase/firestore';
import { auth } from '../firebase.js';
import { saveUserProfile } from '../familyService.js';
import { authError, escapeHtml, icons } from './helpers.js';

export function renderLoading(root) {
  root.innerHTML = `
    <main class="center-screen">
      <div class="loader-card">
        <div class="brand-badge lg">${icons.check}</div>
        <p class="muted-text">Loading DayBuddy…</p>
      </div>
    </main>
  `;
}

export function renderAuth(root, state, { onInstall, initialMessage = '' }) {
  const isSignup = state.authMode === 'signup';
  root.innerHTML = `
    <main class="auth-shell">
      <section class="auth-hero">
        <div class="auth-hero-inner">
          <div class="brand-row on-dark">
            <span class="brand-badge">${icons.check}</span>
            <span class="brand-name">DayBuddy</span>
          </div>
          <div class="hero-copy">
            <span class="pill-eyebrow">FAMILY PROGRESS, MADE SIMPLE</span>
            <h1>Small daily steps.<br>Big family wins.</h1>
            <p>Parents guide, assign roles, and monitor progress live while children celebrate every completed activity.</p>
          </div>
          <div class="hero-preview">
            <div class="hero-preview-head">
              <span>Live Family View</span>
              <span class="live-chip"><span class="live-dot"></span>Synced</span>
            </div>
            <div class="hero-task done">
              <span class="mini-check">${icons.check}</span>
              <span class="hero-task-text">Read for 20 minutes</span>
              <span class="mini-role" style="--rc:#d97706">Reading</span>
            </div>
            <div class="hero-task done">
              <span class="mini-check">${icons.check}</span>
              <span class="hero-task-text">Tidy my desk</span>
              <span class="mini-role" style="--rc:#059669">Chores</span>
            </div>
            <div class="hero-task">
              <span class="mini-check empty"></span>
              <span class="hero-task-text">Practise maths worksheet</span>
              <span class="mini-role" style="--rc:#5248e5">Study</span>
            </div>
          </div>
        </div>
      </section>

      <section class="auth-form-panel">
        <div class="auth-card">
          <div class="auth-card-head">
            <span class="eyebrow">WELCOME TO DAYBUDDY</span>
            <h2>${isSignup ? 'Create your account' : 'Welcome back'}</h2>
            <p class="subcopy">${isSignup ? 'Parents can create & link child accounts right after signing in.' : 'Sign in with your parent or child DayBuddy account.'}</p>
          </div>

          <div class="segmented" role="tablist">
            <button type="button" class="seg-btn ${!isSignup ? 'active' : ''}" id="loginTab">Sign in</button>
            <button type="button" class="seg-btn ${isSignup ? 'active' : ''}" id="signupTab">Create account</button>
          </div>

          <form id="authForm" class="stack-md">
            ${isSignup ? `
              <div class="field-group">
                <span class="field-label">Account type</span>
                <div class="role-cards">
                  <button type="button" class="role-card ${state.signupRole === 'parent' ? 'selected' : ''}" data-signup-role="parent">
                    <span class="role-card-icon">${icons.family}</span>
                    <strong>Parent</strong>
                    <span>Create &amp; monitor child</span>
                  </button>
                  <button type="button" class="role-card ${state.signupRole === 'child' ? 'selected' : ''}" data-signup-role="child">
                    <span class="role-card-icon">${icons.spark}</span>
                    <strong>Child</strong>
                    <span>Track daily tasks</span>
                  </button>
                </div>
              </div>
              <label class="field">
                <span>Your name</span>
                <input type="text" id="fullName" placeholder="${state.signupRole === 'parent' ? 'e.g. Dad or Sarah' : 'e.g. David'}" required maxlength="40" autocomplete="name" />
              </label>
            ` : ''}

            <label class="field">
              <span>Email address</span>
              <input type="email" id="email" placeholder="you@example.com" required autocomplete="email" />
            </label>

            <label class="field">
              <span>Password</span>
              <div class="input-with-btn">
                <input type="password" id="password" placeholder="At least 6 characters" required minlength="6" autocomplete="${isSignup ? 'new-password' : 'current-password'}" />
                <button type="button" class="text-btn toggle-pw" id="togglePw">Show</button>
              </div>
            </label>

            <p class="form-error" id="authMessage">${escapeHtml(initialMessage)}</p>

            <button class="btn btn-primary btn-block" type="submit" id="authSubmit">
              ${isSignup ? 'Create account' : 'Sign in'}
            </button>
          </form>

          ${state.deferredInstallPrompt ? `
            <button type="button" class="btn btn-ghost btn-block install-inline" id="installAuthBtn">
              ${icons.download}<span>Install DayBuddy App</span>
            </button>
          ` : ''}

          <p class="fine-print">Parents sign in first to create or link a child account, set roles, and monitor progress in real time.</p>
        </div>
      </section>
    </main>
  `;

  document.querySelector('#loginTab').onclick = () => {
    state.authMode = 'login';
    renderAuth(root, state, { onInstall });
  };
  document.querySelector('#signupTab').onclick = () => {
    state.authMode = 'signup';
    renderAuth(root, state, { onInstall });
  };
  document.querySelectorAll('[data-signup-role]').forEach(btn => {
    btn.onclick = () => {
      state.signupRole = btn.dataset.signupRole;
      document.querySelectorAll('[data-signup-role]').forEach(b => {
        b.classList.toggle('selected', b.dataset.signupRole === state.signupRole);
      });
      const nameInput = document.querySelector('#fullName');
      if (nameInput) {
        nameInput.placeholder = state.signupRole === 'parent' ? 'e.g. Dad or Sarah' : 'e.g. David';
      }
    };
  });

  const togglePw = document.querySelector('#togglePw');
  const pwInput = document.querySelector('#password');
  togglePw.onclick = () => {
    const showing = pwInput.type === 'text';
    pwInput.type = showing ? 'password' : 'text';
    togglePw.textContent = showing ? 'Show' : 'Hide';
  };

  const installBtn = document.querySelector('#installAuthBtn');
  if (installBtn) installBtn.onclick = onInstall;

  document.querySelector('#authForm').onsubmit = async e => {
    e.preventDefault();
    const submit = document.querySelector('#authSubmit');
    const authMsg = document.querySelector('#authMessage');
    const email = document.querySelector('#email').value.trim();
    const password = document.querySelector('#password').value;
    const nameInput = document.querySelector('#fullName');
    const name = nameInput ? nameInput.value.trim() : '';

    submit.disabled = true;
    submit.textContent = 'Please wait…';
    authMsg.textContent = '';

    try {
      if (state.authMode === 'login') {
        await signInWithEmailAndPassword(auth, email, password);
      } else {
        state.pendingSignup = {
          role: state.signupRole,
          name: name || email.split('@')[0],
          email: email.toLowerCase(),
          appRoleTitle: state.signupRole === 'parent' ? 'Parent' : 'Explorer'
        };
        await createUserWithEmailAndPassword(auth, email, password);
      }
    } catch (error) {
      state.pendingSignup = null;
      authMsg.textContent = authError(error);
      submit.disabled = false;
      submit.textContent = state.authMode === 'login' ? 'Sign in' : 'Create account';
    }
  };
}

export function renderRoleSetup(root, state, { onProfileSaved }) {
  const defaultName = state.user?.email?.split('@')[0] || '';
  root.innerHTML = `
    <main class="center-screen">
      <div class="setup-card">
        <div class="brand-row">
          <span class="brand-badge">${icons.check}</span>
          <span class="brand-name">DayBuddy</span>
        </div>
        <span class="eyebrow">FINISH ACCOUNT SETUP</span>
        <h2>Welcome back!</h2>
        <p class="subcopy">Choose how you use this account. Any existing activities on your account stay safe and intact.</p>

        <form id="roleSetupForm" class="stack-md">
          <div class="role-cards">
            <button type="button" class="role-card ${state.signupRole === 'child' ? 'selected' : ''}" data-setup-role="child">
              <span class="role-card-icon">${icons.spark}</span>
              <strong>Child account</strong>
              <span>Keep my checklist &amp; connect a parent</span>
            </button>
            <button type="button" class="role-card ${state.signupRole === 'parent' ? 'selected' : ''}" data-setup-role="parent">
              <span class="role-card-icon">${icons.family}</span>
              <strong>Parent account</strong>
              <span>Monitor &amp; assign activities</span>
            </button>
          </div>

          <label class="field">
            <span>Display name</span>
            <input type="text" id="setupName" value="${escapeHtml(defaultName)}" placeholder="Your name" required maxlength="40" />
          </label>

          <p class="form-error" id="setupError"></p>
          <button type="submit" class="btn btn-primary btn-block" id="setupSubmit">Continue to DayBuddy</button>
          <button type="button" class="btn btn-ghost btn-block" id="setupSignOut">Sign out</button>
        </form>
      </div>
    </main>
  `;

  document.querySelectorAll('[data-setup-role]').forEach(btn => {
    btn.onclick = () => {
      state.signupRole = btn.dataset.setupRole;
      document.querySelectorAll('[data-setup-role]').forEach(b => {
        b.classList.toggle('selected', b.dataset.setupRole === state.signupRole);
      });
    };
  });

  document.querySelector('#setupSignOut').onclick = () => signOut(auth);
  document.querySelector('#roleSetupForm').onsubmit = async e => {
    e.preventDefault();
    const btn = document.querySelector('#setupSubmit');
    const errEl = document.querySelector('#setupError');
    const name = document.querySelector('#setupName').value.trim() || defaultName || 'User';
    btn.disabled = true;
    btn.textContent = 'Saving…';
    errEl.textContent = '';
    try {
      const profile = await saveUserProfile(state.user.uid, {
        role: state.signupRole,
        name,
        email: state.user.email || '',
        appRoleTitle: state.signupRole === 'parent' ? 'Parent' : 'Explorer',
        createdAt: serverTimestamp()
      });
      onProfileSaved(profile);
    } catch (error) {
      errEl.textContent = error.message || 'Could not save profile. Make sure updated Firestore rules are published.';
      btn.disabled = false;
      btn.textContent = 'Continue to DayBuddy';
    }
  };
}

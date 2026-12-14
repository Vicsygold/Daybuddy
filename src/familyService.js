/**
 * Family & Cloud Data Actions (src/familyService.js)
 * --------------------------------------------------
 * Every time DayBuddy saves or changes something in the cloud, it calls a
 * function in this file:
 * - Default activity roles & color swatches (fun place for kids to customize!)
 * - Creating or linking a child account
 * - Adding, ticking off, tagging, and deleting activities
 * - Saving parent/child app roles and permissions
 */

import { createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc
} from 'firebase/firestore';
import { db, withSecondaryFirebase } from './firebase.js';

export const ROLE_COLORS = [
  '#5248e5',
  '#059669',
  '#d97706',
  '#0284c7',
  '#db2777',
  '#7c3aed',
  '#dc2626',
  '#0d9488'
];

export const DEFAULT_ACTIVITY_ROLES = [
  { id: 'study', name: 'Study', color: '#5248e5' },
  { id: 'chores', name: 'Chores', color: '#059669' },
  { id: 'reading', name: 'Reading', color: '#d97706' },
  { id: 'health', name: 'Health', color: '#0284c7' },
  { id: 'creative', name: 'Creative', color: '#db2777' }
];

export const DEFAULT_FAMILY_SETTINGS = {
  activityRoles: DEFAULT_ACTIVITY_ROLES,
  childAppRole: 'Explorer',
  parentAppRole: 'Parent',
  allowChildCreate: true,
  allowChildDeleteParentTasks: false
};

export function normalizeSettings(raw) {
  const data = raw || {};
  const activityRoles = Array.isArray(data.activityRoles) && data.activityRoles.length
    ? data.activityRoles
    : DEFAULT_ACTIVITY_ROLES;
  return {
    activityRoles,
    childAppRole: data.childAppRole || DEFAULT_FAMILY_SETTINGS.childAppRole,
    parentAppRole: data.parentAppRole || DEFAULT_FAMILY_SETTINGS.parentAppRole,
    allowChildCreate: data.allowChildCreate !== false,
    allowChildDeleteParentTasks: Boolean(data.allowChildDeleteParentTasks)
  };
}

export async function getUserProfile(uid) {
  const snap = await getDoc(doc(db, 'users', uid));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function saveUserProfile(uid, profile) {
  await setDoc(
    doc(db, 'users', uid),
    {
      ...profile,
      updatedAt: serverTimestamp()
    },
    { merge: true }
  );
  return getUserProfile(uid);
}

export function generateFriendlyPassword() {
  const words = ['Star', 'Sunny', 'Brave', 'Swift', 'Bright', 'Spark', 'Happy', 'Hero'];
  const word = words[Math.floor(Math.random() * words.length)];
  const num = Math.floor(100 + Math.random() * 900);
  return `${word}${num}!`;
}

export async function createChildAccountAndLink({
  parentUser,
  parentProfile,
  childName,
  childEmail,
  childPassword,
  childAppRole = 'Explorer'
}) {
  const cleanName = childName.trim();
  const cleanEmail = childEmail.trim().toLowerCase();
  const cleanRole = childAppRole.trim() || 'Explorer';
  const parentName = parentProfile?.name || parentUser.email?.split('@')[0] || 'Parent';
  const parentRoleLabel = parentProfile?.appRoleTitle || 'Parent';

  const childUid = await withSecondaryFirebase(async ({ auth: secAuth, db: secDb }) => {
    const cred = await createUserWithEmailAndPassword(secAuth, cleanEmail, childPassword);
    const uid = cred.user.uid;

    await setDoc(doc(secDb, 'users', uid), {
      role: 'child',
      name: cleanName,
      email: cleanEmail,
      appRoleTitle: cleanRole,
      createdByParentUid: parentUser.uid,
      createdAt: serverTimestamp()
    });

    await setDoc(doc(secDb, 'users', uid, 'parents', parentUser.uid), {
      parentUid: parentUser.uid,
      parentName,
      parentEmail: parentUser.email || '',
      parentRoleLabel,
      linkedAt: serverTimestamp()
    });

    await setDoc(doc(secDb, 'users', uid, 'settings', 'family'), {
      ...DEFAULT_FAMILY_SETTINGS,
      childAppRole: cleanRole,
      parentAppRole: parentRoleLabel,
      updatedAt: serverTimestamp()
    });

    await signOut(secAuth);
    return uid;
  });

  await setDoc(doc(db, 'users', parentUser.uid, 'children', childUid), {
    childUid,
    name: cleanName,
    email: cleanEmail,
    appRoleTitle: cleanRole,
    linkedAt: serverTimestamp()
  });

  return {
    childUid,
    childName: cleanName,
    childEmail: cleanEmail,
    childPassword
  };
}

export async function generateChildLinkCode({ childUser, childProfile }) {
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  const childName = childProfile?.name || childUser.email?.split('@')[0] || 'Child';
  await setDoc(doc(db, 'linkCodes', code), {
    code,
    childUid: childUser.uid,
    childName,
    childEmail: childUser.email || '',
    createdAt: serverTimestamp()
  });
  return code;
}

export async function linkExistingChildByCode({ parentUser, parentProfile, code }) {
  const cleanCode = code.trim().toUpperCase().replace(/\s+/g, '');
  if (cleanCode.length < 4) {
    throw new Error('Please enter the 6-character link code from your child’s account.');
  }

  const codeRef = doc(db, 'linkCodes', cleanCode);
  const codeSnap = await getDoc(codeRef);
  if (!codeSnap.exists()) {
    throw new Error('Link code not found or already used. Ask your child to generate a fresh code.');
  }

  const { childUid, childName, childEmail } = codeSnap.data();
  if (childUid === parentUser.uid) {
    throw new Error('You cannot link your own account as a child.');
  }

  const parentName = parentProfile?.name || parentUser.email?.split('@')[0] || 'Parent';
  const parentRoleLabel = parentProfile?.appRoleTitle || 'Parent';

  await setDoc(doc(db, 'users', childUid, 'parents', parentUser.uid), {
    parentUid: parentUser.uid,
    parentName,
    parentEmail: parentUser.email || '',
    parentRoleLabel,
    linkCode: cleanCode,
    linkedAt: serverTimestamp()
  });

  await setDoc(doc(db, 'users', parentUser.uid, 'children', childUid), {
    childUid,
    name: childName || 'Child',
    email: childEmail || '',
    appRoleTitle: 'Explorer',
    linkedAt: serverTimestamp()
  });

  // Ensure default family settings exist without overwriting existing customizations
  const settingsRef = doc(db, 'users', childUid, 'settings', 'family');
  const settingsSnap = await getDoc(settingsRef);
  if (!settingsSnap.exists()) {
    await setDoc(settingsRef, {
      ...DEFAULT_FAMILY_SETTINGS,
      parentAppRole: parentRoleLabel,
      updatedAt: serverTimestamp()
    });
  }

  await deleteDoc(codeRef).catch(() => {});

  return { childUid, childName, childEmail };
}

export async function unlinkChildAccount({ parentUid, childUid }) {
  await deleteDoc(doc(db, 'users', parentUid, 'children', childUid));
  await deleteDoc(doc(db, 'users', childUid, 'parents', parentUid)).catch(() => {});
}

export async function addActivityItem({
  childUid,
  title,
  note = '',
  role = null,
  actorUid,
  actorName = '',
  actorRoleLabel = '',
  isParentAssigned = false
}) {
  await addDoc(collection(db, 'users', childUid, 'activities'), {
    title: title.trim(),
    note: note.trim(),
    completed: false,
    roleId: role?.id || '',
    roleName: role?.name || '',
    roleColor: role?.color || '',
    assignedBy: isParentAssigned ? actorUid : '',
    assignedByName: isParentAssigned ? actorName : '',
    assignedByRole: isParentAssigned ? actorRoleLabel : '',
    createdBy: actorUid,
    createdAt: serverTimestamp()
  });
}

export async function updateActivityRole({ childUid, activityId, role }) {
  await updateDoc(doc(db, 'users', childUid, 'activities', activityId), {
    roleId: role?.id || '',
    roleName: role?.name || '',
    roleColor: role?.color || '',
    updatedAt: serverTimestamp()
  });
}

export async function toggleActivityItem({ childUid, activityId, completed }) {
  await updateDoc(doc(db, 'users', childUid, 'activities', activityId), {
    completed: !completed,
    updatedAt: serverTimestamp()
  });
}

export async function deleteActivityItem({ childUid, activityId }) {
  await deleteDoc(doc(db, 'users', childUid, 'activities', activityId));
}

export async function saveFamilySettings({ childUid, parentUid, settings }) {
  await setDoc(
    doc(db, 'users', childUid, 'settings', 'family'),
    {
      ...settings,
      updatedAt: serverTimestamp()
    },
    { merge: true }
  );

  if (parentUid) {
    await setDoc(
      doc(db, 'users', parentUid, 'children', childUid),
      { appRoleTitle: settings.childAppRole },
      { merge: true }
    ).catch(() => {});

    await setDoc(
      doc(db, 'users', childUid, 'parents', parentUid),
      { parentRoleLabel: settings.parentAppRole },
      { merge: true }
    ).catch(() => {});

    await setDoc(
      doc(db, 'users', childUid),
      { appRoleTitle: settings.childAppRole },
      { merge: true }
    ).catch(() => {});
  }
}

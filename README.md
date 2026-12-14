# DayBuddy — Firebase starter project

A Vite + JavaScript + Firebase starter for the DayBuddy learning project.

## Included
- Email/password account creation and sign-in with Firebase Authentication.
- Personal activity checklist backed by Cloud Firestore (add, complete, delete, live updates).
- Responsive layout and a basic PWA manifest/service worker.
- Firebase Hosting configuration and starter Firestore rules.

## 1. Requirements
- Node.js (LTS recommended)
- A Firebase project with **Authentication > Email/Password** enabled
- A Cloud Firestore database created
- Firebase CLI: `npm install -g firebase-tools`

## 2. Install and run locally
```bash
npm install
npm run dev
```
Open the local URL printed by Vite.

## 3. Firebase configuration
The web app configuration is in `src/firebase.js` and is prefilled with the Firebase web-app values supplied for project `daybuddy-edb0c`.

Firebase web config is not a server secret. Protect data with Authentication and Firestore Security Rules. Do not put service-account private keys in this frontend project.

## 4. Enable Firebase services
In Firebase Console for `daybuddy-edb0c`:
1. Authentication → Sign-in method → enable **Email/Password**.
2. Firestore Database → create a database.
3. Review `firestore.rules` before publishing them.

The included rules let each signed-in user access only their own `users/{uid}/activities` collection. This starter does **not** yet implement parent-child invitations or cross-account sharing. Do not tell parents that remote parent monitoring is ready until the family relationship model and rules have been implemented and tested.

## 5. Build and deploy
```bash
npm run build
firebase login
firebase use daybuddy-edb0c
firebase deploy --only firestore:rules,hosting
```
If Firebase CLI says the Firestore database has not been created, create it in the Firebase Console first. If you already have a Firebase project configuration, preserve it rather than running `firebase init` over it.

Hosting URL will be printed after a successful deployment.

## 6. Current scope and next development work
- Current: individual accounts and each user's own cloud-synced checklist.
- Next: family invitation/parent-child linking, role-aware access rules, parent dashboard, and tests using two separate accounts/devices.
- Optional later: Firebase Cloud Messaging for push notifications. Firestore live updates do not automatically send push notifications.
- Before real-world use with a child: add appropriate parental consent, data minimisation, account recovery, abuse prevention, privacy notice, and thorough security testing.

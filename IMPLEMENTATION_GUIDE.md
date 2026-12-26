# ChronoCapsule UI Upgrade — Implementation Guide

## What's Changed

### New Features
- ✅ **Google Sign-In** (OAuth via Firebase popup)
- ✅ **Username setup flow** for Google users on first sign-in
- ✅ **Rate limiting** (client-side guard on login attempts)
- ✅ **Input sanitisation** on all username fields
- ✅ **Password visibility toggle** on all password fields
- ✅ **Confirm dialog** before deleting capsules (no more `window.confirm`)
- ✅ **Google user detection** in Settings (hides password change, shows Google notice)
- ✅ **Re-authentication** before password change and account deletion
- ✅ **Minimum date** enforced on capsule unlock date (must be tomorrow+)
- ✅ **Mobile nav drawer** with hamburger menu

### Visual Redesign
- Dark amber / aged-parchment aesthetic throughout
- Playfair Display + DM Sans typography
- Animated stat cards on Dashboard
- Thumbnail previews on capsule cards
- File drag-and-drop UI on CreateCapsule
- Step-progress bar while sealing a capsule

---

## Step 1 — Enable Google Sign-In in Firebase Console

1. Go to **Firebase Console → Authentication → Sign-in method**
2. Click **Google** → Enable → Save
3. Make sure your domain is listed under **Authorized domains**
   - `localhost` is added automatically
   - Add your Vercel domain (e.g. `chrono-capsule.vercel.app`)

---

## Step 2 — Copy Files

Replace/create these files in your project:

| Source file (this folder)     | Destination in your project                |
|-------------------------------|--------------------------------------------|
| `firebase.js`                 | `src/firebase.js`                          |
| `App.js`                      | `src/App.js`                               |
| `AuthPage.jsx`                | `src/components/AuthPage.jsx`              |
| `UsernameSetup.jsx`           | `src/components/UsernameSetup.jsx` *(new)* |
| `Welcome.jsx`                 | `src/components/Welcome.jsx`               |
| `Dashboard.jsx`               | `src/components/Dashboard.jsx`             |
| `CreateCapsule.jsx`           | `src/components/CreateCapsule.jsx`         |
| `Settings.jsx`                | `src/components/Settings.jsx`              |

`CapsuleView.jsx` and `ProtectedRoute.jsx` are unchanged — keep your existing versions.

---

## Step 3 — Add Google Fonts (optional but recommended)

The components import fonts via `@import url(...)` at runtime.
For better performance, add to `public/index.html` `<head>`:

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700&family=DM+Sans:wght@300;400;500;600&display=swap" rel="stylesheet">
```

---

## Step 4 — Firestore Security Rules

The rules are in [`firestore.rules`](firestore.rules). Copy that file into **Firebase Console → Firestore → Rules** and choose Publish. Do this again whenever the file changes.

If the project already has users or capsules from before `capsuleContents` and `usernames` existed, update them once with `scripts/migrate.js`. The top of that file explains how.

---

## Step 4b — Server Functions

The functions in `api/` run on Vercel. They delete capsules and accounts together with their Cloudinary files, sign uploads, and find the people a capsule is shared with. Add these in **Vercel → Project → Settings → Environment Variables**, and never to a `REACT_APP_` variable, because those are public:

| Name | Value |
|---|---|
| `FIREBASE_SERVICE_ACCOUNT` | The whole content of the key file from Firebase Console → Project Settings → Service accounts |
| `CLOUDINARY_API_KEY` | From Cloudinary → Settings → API Keys |
| `CLOUDINARY_API_SECRET` | From the same page |

The app signs every upload, so Cloudinary needs no unsigned upload preset. Set any preset in **Cloudinary → Settings → Upload** to **Signed**, or anyone can upload to your account.

---

## Step 5 — Run & Test

```bash
npm start
```

### Test checklist
- [ ] Email sign-up creates user in Firestore + Auth
- [ ] Email login redirects to dashboard
- [ ] Google sign-in opens popup, new users see UsernameSetup modal
- [ ] Google sign-in returning users skip username setup
- [ ] Password change works (wrong current password shows error)
- [ ] Settings shows Google notice for Google-auth users
- [ ] Capsule deletion shows confirm modal (no browser `window.confirm`)
- [ ] Create capsule enforces future date
- [ ] Mobile hamburger menu opens/closes

---

## Notes

- **The Cloudinary cloud name** is set in both `src/lib/media.js` and `api/_lib/cloudinary.js`. Change it in both.
- The client-side rate limiter resets on page refresh — for production, pair with Firebase App Check.
- `CapsuleView.jsx` uses the same dark theme via Tailwind classes but doesn't need replacement unless you want full consistency — consider adding inline styles matching the new palette.

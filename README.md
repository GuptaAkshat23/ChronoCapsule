# ChronoCapsule

ChronoCapsule is a web app for digital time capsules. You write a message, add photos and videos, and choose a date. The capsule then stays sealed until that day, for you and for everyone you share it with.

- **Live app:** [chrono-capsule.vercel.app](https://chrono-capsule.vercel.app/)
- **Demo video:** [YouTube](https://www.youtube.com/watch?v=lrHb1Tl0W1w) (recorded before the 2026 redesign)

## Features

- **Sealed until the date.** The database refuses to hand over a capsule's message and files before its opening date, even to the person who made it. The date can't be changed after sealing.
- **Photos and videos.** Add up to 50 files to a capsule. Formats that many browsers can't show, such as `.mov` and `.heic`, are converted when viewed.
- **Sharing by email.** Share a capsule with people who don't have an account yet. It appears once they sign up with that email address and confirm it.
- **Live dashboard.** It counts down to your next capsule and updates by itself when a capsule is shared with you.
- **Accounts.** Sign in with email and password or with Google, and choose a unique username.
- **Full deletion.** Deleting a capsule or an account also deletes its photos and videos.
- **Works on phones and computers.**

## Tech stack

| Part | Built with |
|---|---|
| Frontend | React 19, React Router 7, CSS with Tailwind's base styles |
| Sign-in and database | Firebase Authentication, Cloud Firestore |
| Server functions | Node.js on Vercel, Firebase Admin SDK |
| Photos and videos | Cloudinary |
| Tests | Jest, React Testing Library |

## How it works

The browser reads and writes Firestore directly, and [`firestore.rules`](firestore.rules) decides what each person may do. Work that needs a secret key runs in a server function in [`api/`](api).

| Collection | What it holds | Who can read it |
|---|---|---|
| `capsules` | Title, dates, number of files, who it is shared with | The creator, and people it is shared with |
| `capsuleContents` | The message and the addresses of the files | The same people, from the opening date |
| `users` | Username and email | Only that user |
| `usernames` | One document per name, so that no two people get the same one | Anyone signed in, one name at a time |

| Server function | What it does |
|---|---|
| `sign-uploads` | Lets a signed-in user upload files to Cloudinary |
| `find-people` | Finds which of the emails you share with have an account |
| `delete-capsule` | Deletes a capsule and its files |
| `delete-account` | Deletes an account, its capsules and their files |

### Limits

- Capsules are not end-to-end encrypted. Whoever runs the Firebase project can read them.
- Files have long, random addresses on Cloudinary, but no sign-in check. Anyone who has a file's address can open it.
- There are no email reminders when a capsule opens.

## Run it locally

You need [Node.js](https://nodejs.org/) 20 or newer, a [Firebase](https://firebase.google.com/) project, and [Cloudinary](https://cloudinary.com/) and [Vercel](https://vercel.com/) accounts.

### 1. Get the code

```bash
git clone https://github.com/GuptaAkshat23/ChronoCapsule.git
cd ChronoCapsule
npm install
```

### 2. Set up Firebase

1. In **Authentication → Sign-in method**, turn on Email/Password and Google.
2. In **Authentication → Settings → Authorized domains**, add the domain of your Vercel site.
3. Create a Firestore database. Paste [`firestore.rules`](firestore.rules) into **Firestore → Rules** and publish it. Do this again whenever the file changes.
4. Copy `.env.example` to `.env` and fill in the values from **Project settings → Your apps**.

### 3. Set up Cloudinary

1. Put your cloud name in `CLOUD_NAME` in both `src/lib/media.js` and `api/_lib/cloudinary.js`.
2. The app signs its uploads, so it needs no upload preset. If your account has a preset with the signing mode Unsigned, change it to Signed. Otherwise anyone can upload files to your account.

### 4. Deploy to Vercel

Import the repository in Vercel. In **Settings → Environment Variables**, add the `REACT_APP_` values from your `.env` and these three secrets:

| Name | Value |
|---|---|
| `FIREBASE_SERVICE_ACCOUNT` | The whole content of the key file from Firebase, **Project settings → Service accounts** |
| `CLOUDINARY_API_KEY` | From Cloudinary, **Settings → API Keys** |
| `CLOUDINARY_API_SECRET` | From the same page |

Never commit these three, and never start their names with `REACT_APP_`, because React puts those values in the public site.

### 5. Start the app

`npm start` runs only the frontend and sends `/api` requests to a deployed site. Add the address of yours to `.env`:

```env
API_URL=https://your-project.vercel.app
```

```bash
npm start
```

The app opens at [localhost:3000](http://localhost:3000). It uses your real Firebase database and Cloudinary account.

## Tests

```bash
npm test
```

## Project structure

```text
api/                Server functions
  _lib/             Code they share
public/             Page template, icon and manifest
scripts/migrate.js  One-time update for databases from before December 2026
src/
  components/       Pages and interface parts
  context/          Theme setting
  lib/              Dates, uploads, accounts and server calls, with their tests
  App.js            Routes, navigation and sign-in state
firestore.rules     Who may read and write what
```

## License

[MIT](LICENSE)

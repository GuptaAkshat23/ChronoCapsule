# ChronoCapsule API contract

Version 1, draft. This is what the frontend can rely on. It does not depend on the backend stack or host.

## The one rule

A sealed capsule never includes its message or any media link, for anyone, including its creator. The server decides whether a capsule is sealed, using the database clock. The frontend must not work this out from the device clock.

## Conventions

- Base path: `/api/v1`, on the same origin as the site.
- Bodies are JSON in `camelCase`. Times are ISO 8601 in UTC, such as `2027-01-01T00:00:00.000Z`.
- Ids are opaque strings. Do not parse them or assume a length. Capsules moved from Firebase keep their old ids, so old `/capsule/:id` links work.
- The session is an `HttpOnly` cookie. JavaScript cannot read it, and the frontend stores no token. Same-origin `fetch` sends it by default.
- `POST`, `PATCH` and `DELETE` requests from another origin are refused.
- API responses are sent with `Cache-Control: no-store`.
- "Signed in" below means a valid session. "Ready" means signed in, with a verified email and a username.

### Errors

Every error has the same shape:

```json
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "Some fields need attention.",
    "fields": { "title": "Title is required." }
  }
}
```

Branch on `code`. `message` is safe to show. `fields` appears only with `VALIDATION_FAILED`.

| Status | Code | When |
| --- | --- | --- |
| 400 | `VALIDATION_FAILED` | A field is missing or invalid |
| 400 | `TOKEN_INVALID` | An email link is wrong, used or expired |
| 401 | `UNAUTHENTICATED` | No valid session |
| 401 | `INVALID_CREDENTIALS` | Wrong email or password. The API does not say which |
| 403 | `EMAIL_NOT_VERIFIED` | The action needs a verified email |
| 403 | `USERNAME_REQUIRED` | The action needs a username |
| 403 | `REAUTH_REQUIRED` | Sign in again before this action |
| 403 | `FORBIDDEN_ORIGIN` | A write came from another origin |
| 404 | `NOT_FOUND` | It does not exist, or this person may not see it. The API does not say which |
| 409 | `EMAIL_TAKEN`, `USERNAME_TAKEN` | Already in use |
| 409 | `USERNAME_ALREADY_SET` | Usernames cannot be changed |
| 409 | `MEDIA_NOT_READY` | A listed file is missing, not uploaded, or already used |
| 429 | `RATE_LIMITED` | Too many attempts. See the `Retry-After` header, in seconds |
| 500 | `INTERNAL` | Something failed on the server |

## Types

```ts
type Me = {
  id: string;
  email: string;
  emailVerified: boolean;
  username: string | null;       // null until chosen, after a first Google sign-in
  signInMethods: ("password" | "google")[];
  createdAt: string;
};

type CapsuleBase = {
  id: string;
  title: string;
  creator: { username: string | null };  // null if the account has no username
  isOwner: boolean;
  createdAt: string;
  unlockAt: string;
  mediaCount: number;
  recipientCount: number;
};

type SealedCapsule = CapsuleBase & { status: "sealed" };

type UnlockedCapsule = CapsuleBase & {
  status: "unlocked";
  message: string;
  media: Media[];
  recipients: Recipient[];
};

// GET /capsules/:id
type Capsule = SealedCapsule | UnlockedCapsule;

// GET /capsules. Never includes the message, even when unlocked.
type CapsuleSummary = CapsuleBase & {
  status: "sealed" | "unlocked";
  thumbnails: string[];          // up to 3 when unlocked, always [] when sealed
};

type Media = {
  id: string;
  kind: "image" | "video";
  url: string;
  thumbnailUrl: string;
  width: number | null;
  height: number | null;
  durationSeconds: number | null;  // videos only
};

type Recipient = {
  username: string | null;       // null until that person has an account
  email?: string;                // present only when the viewer is the creator
};
```

## Account and sign-in

| Method and path | Needs | Body | Success |
| --- | --- | --- | --- |
| `POST /auth/signup` | | `{ email, password, username }` | `201 { user: Me }`, signed in, verification email sent |
| `POST /auth/login` | | `{ email, password }` | `200 { user: Me }` |
| `POST /auth/logout` | | | `204`, also when not signed in |
| `GET /auth/google` | | | A redirect. Use a normal link or `window.location`, not `fetch` |
| `POST /auth/verify-email` | | `{ token }` | `204` |
| `POST /auth/verify-email/resend` | Signed in | | `202` |
| `POST /auth/forgot-password` | | `{ email }` | `202` always, whether or not the account exists |
| `POST /auth/reset-password` | | `{ token, password }` | `204`, and every session for that account ends |
| `GET /me` | Signed in | | `200 { user: Me }` |
| `PUT /me/username` | Signed in | `{ username }` | `200 { user: Me }`. Works once |
| `PUT /me/password` | Signed in | `{ currentPassword, newPassword }` | `204`, and other sessions end |
| `DELETE /me` | Signed in | `{ confirm: "DELETE", password? }` | `204`. Deletes the account, its capsules and their files |

Rules:

- Username: 3 to 24 characters, letters, numbers and underscores. Uniqueness ignores case.
- Password: at least 8 characters for new passwords. Shorter ones that exist today still sign in.
- `DELETE /me` needs `password` for accounts that have one. Google-only accounts need a sign-in within the last 10 minutes, or get `REAUTH_REQUIRED`.
- Google accounts count as verified when Google says the email is verified.

On page load, call `GET /me`. A `401` means signed out.

Pages the site must have, because the server or an email links to them:

| Page | Reached from |
| --- | --- |
| `/dashboard` | Google sign-in succeeded |
| `/choose-username` | First Google sign-in |
| `/auth?error=google_failed` | Google sign-in was cancelled or failed |
| `/verify-email?token=...` | Verification email. The page posts the token |
| `/reset-password?token=...` | Reset email. The page posts the token with the new password |

## Capsules

| Method and path | Needs | Success |
| --- | --- | --- |
| `GET /capsules` | Ready | `200`, the list below |
| `POST /capsules` | Ready | `201 { capsule: SealedCapsule }` |
| `GET /capsules/:id` | Ready | `200 { capsule: Capsule, serverTime }` |
| `DELETE /capsules/:id` | Ready, creator only | `204`. Also deletes its files |

There is no edit. A capsule is fixed once sealed.

### `GET /capsules`

Query: `scope` = `all` (default), `owned` or `shared`; `status` = `sealed` or `unlocked`; `limit` = 1 to 50, default 20; `cursor`. Newest first.

```json
{
  "capsules": [],
  "nextCursor": null,
  "counts": { "total": 0, "sealed": 0, "unlocked": 0, "shared": 0 },
  "serverTime": "2026-12-26T12:00:00.000Z"
}
```

`counts` covers everything the person can see and ignores the filters.

For a countdown, use `unlockAt` minus `serverTime` at the moment of the response, then count down locally. When it reaches zero, fetch the capsule again. Only that response unlocks it.

### `POST /capsules`

```json
{
  "title": "Our summer",
  "message": "Hello from the past",
  "unlockAt": "2027-06-01T00:00:00+05:30",
  "recipientEmails": ["friend@example.com"],
  "mediaIds": ["med_1"]
}
```

- `title`: 1 to 80 characters. `message`: 1 to 10,000 characters.
- `unlockAt`: at least 5 minutes ahead, with a time zone offset. If the person picks only a date, send midnight at the start of that date in their own time zone.
- `recipientEmails`: optional, up to 20. They do not need an account yet. A capsule appears for them once they sign up and verify that address.
- `mediaIds`: optional, up to 10, each one uploaded by this person and not used before.

## Files

Files go from the browser straight to Cloudinary, with permission from the API.

1. `POST /media` (Ready) with `{ "fileName": "beach.jpg", "contentType": "image/jpeg", "sizeBytes": 482113 }`.
2. The response is `201 { mediaId, upload: { url, fields } }`. The permission lasts up to one hour.
3. Send a multipart `POST` to `upload.url` with every entry of `upload.fields`, then `file` last. Use `XMLHttpRequest` if you want a progress bar.
4. Pass the `mediaId` to `POST /capsules`. The server checks with Cloudinary that the file arrived and is allowed.

`DELETE /media/:id` removes a file that is not in a capsule yet, and returns `204`. Files not used within 24 hours are removed by a daily job.

Limits: images up to 10 MB (JPEG, PNG, GIF, WebP), videos up to 100 MB (MP4, WebM, MOV). SVG is refused because it can carry scripts.

If one file fails to upload, show it and let the person retry or remove it. Do not seal the capsule without it silently.

Preview files before sealing with `URL.createObjectURL`. The API gives no link for them.

## Changes from the Firebase version

- Live updates are gone. Fetch again when the tab regains focus and after creating or deleting.
- Email verification and password reset are new, and need screens.
- The dashboard has no thumbnails for sealed capsules. Show `mediaCount` instead.
- Creators cannot reread a sealed capsule.

# What changed and how to put it live

## Before you deploy
1. Back up your database.
2. Change the exposed secrets: MongoDB user password, AUTH_SECRET (everyone must log in again), email app password, Gemini key, Firebase service account key, Vercel token.
3. Put your own `backend/.env` and `frontend/.env` back (not included here). See the `.env.example` files.
4. Deploy **backend and frontend together**. The old frontend does not work with the new backend.
5. Run `npm install` in both folders.

## After you deploy
In `backend/`:

    node scripts/fix-plaintext-passwords.js         # lists affected accounts
    node scripts/fix-plaintext-passwords.js --fix   # hashes them; their password stays the same

Then check: log in as admin, open the dashboard, approve a test account, take one Reading test.

## Second update
- Removing an approved student's access emails a polite "Your access has ended" message. Rejecting a new sign-up sends a separate registration email.
- The "Revoke" button is now "Remove access", and the admin is warned if an email could not be sent.
- Writing marking: one band and an optional comment per part. Overall = (Part 1 + 2 x Part 2) / 3, rounded to the nearest half band. Essays marked earlier keep their scores until saved again.

## Security
- Admin password reset now hashes the password.
- Tests need an approved account (checked by the API).
- Reading is scored on the server; answers are sent only after submission.
- Login, register and password reset are rate limited; passwords need 8+ characters.
- Forgot-password no longer reveals whether an email exists.
- Server errors no longer show internal details; basic security headers added.
- `.env` is no longer copied into the backend Docker image; the backup script reads `.env` instead of holding a password.

## Fixes and improvements
- New admin dashboard: students, Reading, Writing, submissions, results, average band, approve/reject.
- New student dashboard using real results from the server.
- Student names show in admin lists and on new essays. Essays submitted earlier still have an empty name.
- Essay drafts are saved while typing; Reading and Writing timers survive a refresh.
- "Submit & Exit" now really submits.
- Fixed "my attempts" error, search with special characters, Docker port mismatch.
- Listening removed from menus until it exists; fake Listening admin page deleted.
- Unused and broken code removed; packages updated (`npm audit`: 0 known issues).

## Checks done
- `cd backend && npm test`: API tests using an in-memory stand-in for MongoDB.
- Frontend production build (Google Fonts stubbed here) and a browser run with sample data.
- Not tested: your real database, real email delivery, Docker, Vercel.

## Still open
- The home page shows question counts typed into the code (for example "3,120"). Make sure they are true.
- A student can submit a blank test to see the answers, then retake it.
- The login token is kept in browser storage, and rate limits reset when the server restarts.
- ESLint still reports older style errors (mostly quote characters).
- No Listening module yet.

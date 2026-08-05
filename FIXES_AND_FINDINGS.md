# What I fixed, and what I found

## 1. Mobile & laptop layout — root cause found and fixed

**The bug:** `Sidebar.jsx` was `fixed` on screen with **no responsive classes at all** — it
rendered at full width (280px or 72px collapsed) on every screen size, including phones.
`AppLayout.jsx` then always added a matching `margin-left` to the content area, regardless
of screen size.

**The fix:** the sidebar is now a proper off-canvas drawer below 1024px (hidden by default,
slides in with a backdrop when you tap the menu icon), and behaves as before on laptop/desktop.
Content margin only applies at `lg+`.

## 2. Camera staying on at the login page — found and fixed

`DeviceTestPage.jsx` (the "Device Check" camera/mic test) started a camera stream but only
ever stopped it right before starting a **new** test — never when you navigated away. If you
opened that page at any point, the webcam stayed active indefinitely, including after landing
back on the login screen. Added a proper cleanup on unmount, and made the "Go to Dashboard"
buttons stop the camera before navigating. (`MeetingLobby.jsx` and `SettingsPage.jsx` already
had correct cleanup — only `DeviceTestPage.jsx` was missing it.)

## 3. Database — the real, root-cause fix

This was the big one. Three separate bugs were compounding:

1. **`AuthContext.jsx` never called your real backend at all.** Login and signup were entirely
   faked using `localStorage` (`connectly-registered-users`, `connectly-auth`). The dashboard
   showed a "logged in" user because it was reading fake local browser data — nothing ever
   touched MySQL. Meanwhile, a fully-correct API client (`authService.js`) already existed but
   was never imported or used anywhere.
2. **The frontend API client had a hardcoded `/api` base URL with no dev proxy.** In local dev
   (Vite on :5173, backend on :5000), a relative `/api` call resolves against the Vite dev
   server itself — not your backend — so even a correctly-wired call would 404.
3. **Mismatched default ports** between `backend/.env.example` (5000) and the frontend's
   `.env.example` (3001).

**The fix:**
- `AuthContext.jsx` was rewired to call `authService` for real login, signup, OTP verification,
  resend-OTP, and 2FA — actual `INSERT`/`SELECT` queries against your `users` and `auth_codes`
  tables now happen on every signup and login.
- Added a Vite dev server proxy (`vite.config.js`) so `/api` automatically forwards to the
  backend in local development, no `.env` file required.
- Fixed the port mismatch in `.env.example`.
- `api.js` / `authService.js` now respect `VITE_API_URL` instead of ignoring it.
- Added a real `/api/auth/resend-otp` endpoint (the frontend had a resend button with nothing
  behind it).
- In development only (`NODE_ENV !== 'production'`), the backend now includes the OTP code
  directly in the login/resend response so you can actually complete the flow without an email
  provider configured — shown to you via a toast notification. **This is automatically omitted
  in production**, so once deployed for real you'll want to wire up an actual email/SMS provider
  for OTP delivery (this backend was written with the hooks for that but doesn't send real email
  yet — that's a separate integration, not a bug).
- `LoginPage.jsx`, `SignupPage.jsx`, `OTPVerificationPage.jsx`, `TwoFactorAuthPage.jsx` were all
  updated to call these real, async functions instead of the old synchronous fakes.
- SSO buttons (Google/Microsoft/Okta/etc.) are left as a clearly-labeled UI demo — wiring those
  up for real requires registering OAuth apps with each provider, a separate project.

**What this means for your MySQL Workbench check:** once you `npm install` and run both the
backend (`npm start` in `/backend`, pointed at your database via `.env`) and frontend
(`npm run dev`) locally, signing up and logging in through the UI should now create and read
real rows in your `users` table. Re-run `SELECT * FROM users;` after signing up a test account
to confirm.

## Still out of scope (flagged, not fixed)

Files, Chat, Whiteboard, Tasks, Team Directory, and about a dozen other feature pages are still
frontend-only mock data (never call any API). Your schema already has a `files` table ready for
at least one of these. This is a much bigger build-out — let me know which ones matter most and
I'll do the same real-backend rewiring for those next.

Two test files (`ChatRepro.test.jsx`, `LoginNextDayRepro.test.jsx`) reference the old
localStorage-based mock auth and will need updating to match the new flow — I didn't touch the
test suite this round.


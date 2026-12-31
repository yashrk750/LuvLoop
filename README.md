# LuvLoop

A mobile-friendly, private couples scoreboard. Partners award each other points, keep a monthly history, and can suggest mutually agreed rewards after a month ends.

## Run locally

Install Node.js 24. Run `npm install` once in this folder, then use its terminal:

```powershell
node server.js
```

Open the address printed in the terminal, usually [http://127.0.0.1:3000](http://127.0.0.1:3000), in your desktop browser. If port 3000 is busy, LuvLoop tries the next available port. No AI API key is needed.
On Windows, you can also double-click `run-luvloop.cmd`. Keep the terminal window open while using the site.

## Accounts and data

Create an account on the sign-in screen. The first partner receives an invite code. The second partner creates an account with that code on the **same server**. Each person can then sign in separately. There are no preset account credentials.

The database is created automatically at `data/luvloop.sqlite`. It stores accounts, hashed passwords, sessions, activities, awards and reward responses. The data folder is excluded from Git. Keep a backup of the database if you need the history.

The demo creates a separate sample couple. Use **Switch partner** to try both sides. Demo data is separate from registered accounts and becomes eligible for cleanup after 24 hours; cleanup runs on later app requests. Demo, login, and registration requests have server-side rate limits.

## Use on two phones

The default server listens on the local computer only. For a temporary trusted Wi-Fi test, start it with `$env:HOST="0.0.0.0"; node server.js` and open the computer's LAN IP and port 3000 on both phones. The computer must remain running. Use a trusted network for testing.

## Deploy on Vercel

1. Create or connect a dedicated Postgres database, for example through the Neon integration in Vercel Marketplace.
2. In the Vercel project, add the database connection string as `DATABASE_URL` under **Settings → Environment Variables**. Select the environments you intend to deploy. Keep the value private.
3. To enable phone push notifications, generate a VAPID pair with `npx web-push generate-vapid-keys`. Add `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT` under **Settings → Environment Variables** for Production. Use `https://luvloop-me.vercel.app` as the subject, keep the private key secret, and redeploy.
4. Set the project root to this LuvLoop folder if the repository contains other folders. Use the included `vercel.json` and redeploy the updated code.

The first API request creates the `luvloop` schema and starter activities in Postgres. The database role needs permission to create that schema. Use separate databases or branches for preview and production if you want separate data.

Local SQLite data is not automatically uploaded or migrated to Postgres. Existing local accounts will not appear in the hosted database. This project has no password-reset email or email verification yet.

For a non-Vercel Node host with persistent storage, set `LUVLOOP_DATA_DIR` to the persistent directory, `PORT` to the host-provided port, `HOST` to `0.0.0.0`, and `COOKIE_SECURE=1` when served over HTTPS.

## Scoring

The starter list comes from `activities.csv` when the database is first created. Editing the CSV afterward does not change existing database rows. Add or edit activities from the website. Awards preserve their original values.

Awards are 2–60 points, with required activity details. Only the other partner can award points. Tasks can repeat without a daily limit. Monthly scores use UTC and reset on the first. Previous scores remain in history, loaded 50 entries at a time. Both partners win a tie with points. Reward suggestions are optional and can be accepted or declined.

## Notifications

While open, LuvLoop checks for shared changes every 15 seconds and shows in-app alerts for a partner joining, giving points, or responding to a reward. Phone push notifications work after VAPID environment variables are configured and each person turns them on from **Settings → Notifications** on each device. Push permission is requested only after that button is pressed.

## Android app and score widget

The `android-widget` project opens the full hosted LuvLoop website inside the Android app. Sign in and open **Settings → Widget setup**, then long-press the home screen, choose **Widgets → LuvLoop**, and place the score card. The widget follows the shared palette and background photo. Android refreshes it periodically, about every 15 minutes subject to system scheduling. Its **Refresh** control requests an immediate update. Tapping the card opens the app.

Deploy the updated website and API before connecting the widget. **Settings → Manage Android notifications** opens the native notification screen and uses the signed-in LuvLoop account. Android checks for new alerts every 30 seconds while the app is open and periodically in the background, subject to system scheduling. To build a debug APK from the `android-widget` folder on Windows, use `.\gradlew.bat :app:assembleDebug` with the Android SDK and JDK configured. The APK is written under `app/build/outputs/apk/debug/`.

## Security notes

Passwords are stored as salted scrypt hashes. Session cookies are HttpOnly and SameSite; hosted cookies use Secure. Vercel responses set a Content Security Policy and other browser security headers. Mutating requests with an Origin header must match the site host. Public demo, login, and registration routes are rate limited using hashed client identifiers in the database. Old demo couples and expired sessions are cleaned up periodically.

## Files

- `server.js` — local HTTP server
- `lib/` — shared API and SQLite/Postgres data access
- `api/index.js`, `vercel.json` — Vercel function and routing
- `index.html`, `app.js`, `style.css` — responsive website
- `activities.csv` — initial activity list
- `smoke-test.js` — local functional checks

Run the checks with `node smoke-test.js`.

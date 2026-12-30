# LuvLoop

A mobile-friendly, private couples scoreboard. Partners award each other points, keep a monthly history, and can suggest mutually agreed rewards after a month ends.

## Run locally

Install Node.js 24 or newer. Open this folder in Cursor, then use its terminal:

```powershell
node server.js
```

Open the address printed in the terminal, usually [http://127.0.0.1:3000](http://127.0.0.1:3000), in your desktop browser. If port 3000 is busy, LuvLoop tries the next available port. No package installation or AI API key is needed.
On Windows, you can also double-click `run-luvloop.cmd`. Keep the terminal window open while using the site.

## Accounts and data

Create an account on the sign-in screen. The first partner receives an invite code. The second partner creates an account with that code on the **same server**. Each person can then sign in separately. There are no preset account credentials.

The database is created automatically at `data/luvloop.sqlite`. It stores accounts, hashed passwords, sessions, activities, awards and reward responses. The data folder is excluded from Git. Keep a backup of the database if you need the history.

The demo creates a separate sample couple. Use **Switch partner** to try both sides. Demo data is separate from registered accounts.

## Use on two phones

The default server listens on the local computer only. For a temporary trusted Wi-Fi test, start it with `$env:HOST="0.0.0.0"; node server.js` and open the computer's LAN IP and port 3000 on both phones. The computer must remain running. Use a trusted network for testing.

For ongoing access from anywhere, deploy the Node server to a host with HTTPS and persistent storage. Set `LUVLOOP_DATA_DIR` to the persistent directory, `PORT` to the host-provided port, `HOST` to `0.0.0.0`, and `COOKIE_SECURE=1` when served over HTTPS. This local prototype has no password-reset email or managed hosting. Review deployment requirements before putting real accounts online.

## Scoring

The starter list comes from `activities.csv` when the database is first created. Editing the CSV afterward does not change existing database rows. Add or edit activities from the website. Awards preserve their original values.

Awards are 2–60 points, with required activity details. Only the other partner can award points. Tasks can repeat without a daily limit. Monthly scores use UTC and reset on the first. Previous scores remain in history. Both partners win a tie with points. Reward suggestions are optional and can be accepted or declined.

## Files

- `server.js` — HTTP server, SQLite data and account flows
- `index.html`, `app.js`, `style.css` — responsive website
- `activities.csv` — initial activity list
- `smoke-test.js` — local functional checks

Run the checks with `node smoke-test.js`.

# Igni online

Runs on Cloudflare's free plan: the site, the database with all accounts, and the AI.
The AI works for **everyone with the link** — your friends do not need a Claude account or any account.

## Easiest way: from GitHub, all in your browser (no installing anything)

Use this if installing Node.js on your computer doesn't work.

1. Make a free GitHub account at https://github.com/signup
2. Make a new repository: https://github.com/new — give it a name like `igni`, keep it Public or Private, click **Create repository**.
3. On the new repo page click **uploading an existing file**, then drag in **everything inside this folder**
   (the `public` and `src` folders, `wrangler.jsonc`, `README.md` — all of it). Click **Commit changes**.
4. Make a free Cloudflare account at https://dash.cloudflare.com/sign-up and confirm your email.
5. In Cloudflare, go to **Workers & Pages** → **Create** → **Workers** → **Connect to Git**, and pick your `igni` repo.
6. Leave the settings as they are (the deploy command is already set in `wrangler.jsonc`) and click **Create and deploy**.
7. Your link appears, like `https://igni.YOURNAME.workers.dev`. Share it with anyone.

To change the site later, upload the changed files to the same GitHub repo — Cloudflare redeploys on its own. Accounts stay.

## Other way: from your computer (needs Node.js)

1. Make a free Cloudflare account at https://dash.cloudflare.com/sign-up and confirm your email.
2. Install Node.js from https://nodejs.org (the big download button).
3. Double-click `put-online-windows.bat` or `put-online-mac.command`.
4. The first time, a browser opens. Log in and click Allow.
5. It may ask you to pick a workers.dev name. That becomes part of your link.
6. Your link appears: `https://igni.YOURNAME.workers.dev`

To update the site later, double-click the same file again. Accounts stay. Keep this folder: after the first time,
the id of your database is saved in `wrangler.jsonc`.

## What's free
Per day, for everyone together: 100,000 visits to the server, 100,000 saved changes, and 10,000 "neurons" of AI
(very roughly a hundred or so AI answers). If the AI runs out, the rest keeps working and the AI is back after midnight UTC.
On the free plan you can't get a bill: things stop until the next day instead.

## Good to know
- `src/worker.js` is the server, `public/` is what people see. `src/game.js` and `src/achievements.js` hold missions and achievements.
- Passwords are turned into a key on the student's own device (PBKDF2, 600,000 rounds) and hashed again before they are stored.
  There is no password reset, because there is no email.
- You can see the database in the Cloudflare dashboard. It holds other people's notes and grades: don't read or share them.
- The AI sends notes, plans and grades to Cloudflare's AI only when a student asks for something.
- Already made progress in the try-out version? Open Customize there and click **Copy my progress**. Then on the online
  site, open Customize and use **Bring in my progress** and paste it in.

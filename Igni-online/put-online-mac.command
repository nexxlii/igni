#!/bin/bash
cd "$(dirname "$0")"
if ! command -v node >/dev/null; then
  echo "Install Node.js first from https://nodejs.org, then open this file again."
  exit 1
fi
echo "Putting Igni online. The first time, a browser opens: log in to Cloudflare and click Allow."
echo "If it asks something here, read the question and press Enter for the normal answer."
npx --yes wrangler@4.173.1 deploy
echo
echo "If you see a link ending in workers.dev above, that is your website."

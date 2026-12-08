# News Dashboard handoff

Paste this file into a new chat, and attach `dashboard-handoff.zip` if that chat cannot read GitHub. The app is a static dashboard plus a small Cloudflare Worker. Do not invent a second codebase.

## What this is

A responsive dashboard split across three static files. It rotates news, sports, weather, a home weather station, stocks, business/earnings, world clocks, tech, headlines, and short motivational quotes. It is built to fill the screen on a phone, tablet, or a large display. Widgets that do not fit rotate a page at a time, with clickable dots and a countdown ring on the current dot.

Current version in the footer: **v123**.
Latest Git commit on `main`: **3b91197** (2026-12-07).

## Where the code lives

- GitHub (public): https://github.com/henriisenberg/my-dashboard
- Live site / Worker: https://my-dashboard.henri-isenberg.workers.dev
- Cloudflare Worker name: `my-dashboard`
- Repo layout:
  - `public/index.html` — page markup and CSP
  - `public/styles.css` — layout and widget styles
  - `public/dashboard.js` — feed loading and rendering
  - `worker.js` — `/api/ambient`, `/api/quote`, `/api/earnings`, then static assets
  - `wrangler.jsonc` — assets directory `./public`, binding `ASSETS`
- Git author used for commits: `henriisenberg` / `357691115+henriisenberg@users.noreply.github.com`
- Do not commit `.wrangler/` or any API key.

Push flow that already works: edit `public/index.html`, `public/styles.css`, and `public/dashboard.js`, commit, `git push origin main`. Deploy the Worker with `npx wrangler deploy` from the repo. GitHub push does not by itself update the Worker; Wrangler does. The last Worker deploy for the 23/5 quote change was version `df75d858-ecf1-4afe-a140-e10f7bf0283a`.

## How to continue in the new account

1. Open the App Preview against `public/index.html` (the preview, not a downloaded copy of an old version).
2. Treat GitHub `main` as the source of truth. The footer version is how the user checks which build is on screen.
3. Settings auto-save to `localStorage`, including when the settings dialog is dismissed.
4. The preview iframe often blocks `localStorage` and fullscreen. Test those on the live site or a normal browser tab.
5. Bump the footer version on every user-visible change.
6. Never put the Ambient Weather keys in `index.html`, git, or a chat summary.

## Widgets

| Key | Title | Default size | Default refresh |
|---|---|---|---|
| news | News | 2x1 | 10 min |
| local | Local News | 1x1 | 10 min |
| intl | International | 1x1 | 10 min |
| sports | Sports | 1x1 | 60 sec |
| sportnews | Sports News | 1x1 | 10 min |
| weather | Weather | 1x1 | 5 min |
| ambient | Home Station | 2x1 | 60 sec |
| stocks | Stocks | 1x1 | 60 sec |
| markets | Business | 1x2 | 10 min |
| clocks | World Clocks | 1x1 | 15 sec |
| tech | Tech Wire | 1x1 | 5 min |
| headlines | Headlines | 2x1 | 10 min |
| motive | Motivation | 1x1 | 10 min |

Sizes the user can pick: 1x1, 2x1, 1x2, 2x2, 1x3, 3x1, 3x2, 2x3, 3x3. Default canvas is fixed **6 columns by 3 rows**. Auto mode chooses columns from the window. Packing is greedy (`packWidgets`): a size that does not fit steps down, then 1x1 widgets grow into empty cells. Per-widget zoom is 50–100% or auto. Drag-and-drop order is in Settings, not arrow buttons.

Rotation default is **10 seconds**. World clocks default to **15 seconds**. News older than **24 hours** is hidden (that age is a setting). Live sports scores stay pinned, at most 3, and only when one rotating row still fits. Favorite teams are listed before the rest of a league, and “rest of league” is per league. A favorite with no live game still shows the next game inside 7 days, plus a final from the last 36 hours. Live scores refresh every 30 seconds. Records show under the team name when ESPN has them.

## Data sources (no paid keys except the weather station)

- News, local, international, headlines: RSS, mostly via `https://proxy.cors.dev/` and `https://corsproxy.io/?`. Outlets include Fox, CNN, and Reuters. Google News RSS was dropped because it returned 503s.
- Sports scores and logos: ESPN public scoreboard JSON.
- Weather: Open-Meteo forecast plus air quality. Default place is Los Angeles. Includes hourly, 5-day, alerts, wind, sunrise/sunset arch, and moon phase.
- Home station: Ambient Weather WS-2000 through the Worker. The browser never sees the default keys.
- Stocks: Yahoo Finance chart, `range=1d&interval=5m&includePrePost=true`. Worker `/api/quote` is the backup.
- Business news: CNBC. Earnings: Nasdaq public calendar, proxied by `/api/earnings`.
- Tech wire: Hacker News.
- Motivation: built-in quotes (Jewish, Christian, Muslim, Hindu, Buddhist, Sikh, secular). All on by default.
- Refreshes run only while `document.visibilityState === 'visible'`.

## Stock hours (v120, important)

US equities on Nasdaq and NYSE Arca went to **23/5** on Sunday, December 6, 2026. Not 24 hours. Session labels, in `America/New_York`:

- Overnight: Sunday 9:00 p.m. through Friday 8:00 p.m., except the other sessions below
- Pre: 4:00 a.m.–9:30 a.m.
- Open: 9:30 a.m.–4:00 p.m.
- After: 4:00 p.m.–8:00 p.m.
- Paused: 8:00–9:00 p.m. weeknights (no refresh)
- Closed: Friday 8:00 p.m. through Sunday 9:00 p.m. (no refresh)

Open uses the widget’s refresh setting (default 60 seconds). Pre, After, and Overnight use at least 5 minutes. The quote change stays versus the prior official close. The green/red sparkline stays versus the regular-session open, not the first premarket print. Yahoo’s public 1-day chart still starts at 4:00 a.m. ET, so the line covers premarket through after-hours; 9:00 p.m. overnight bars appear only when Yahoo includes them.

## Weather station keys

Cloudflare Worker secrets, already set on `my-dashboard`:

- `AMBIENT_APPLICATION_KEY`
- `AMBIENT_API_KEY`

`GET /api/ambient` with no extra headers uses those secrets and returns readings only (no key, no MAC). Settings → Feeds has two password fields. If both are filled, the browser sends `x-ambient-app-key` and `x-ambient-api-key` and the Worker uses that station instead. Empty fields keep the default station. Custom responses are `cache-control: private`.

The old keys were typed into the previous chat. They are **not** in git. Treat them as shared and rotate them in Ambient Weather, then update the two Cloudflare secrets. Do not paste the key values into the new chat.

## Worker routes

- `GET /api/ambient` — station readings
- `GET /api/quote?symbol=AAPL` — Yahoo chart JSON
- `GET /api/earnings?date=YYYY-MM-DD` — Nasdaq earnings JSON
- anything else — `env.ASSETS`

CORS allows `*` and the two Ambient headers.

## Behavior the user cares about

- Full screen button in the header uses the Fullscreen API. The preview frame may block it.
- Stock charts sit on the same row as the quote, share one width, and shrink instead of stretching flat. Green above the regular open, red below.
- Rain, drizzle, and storm icons are inline SVGs with light rain strokes. The emoji raindrops disappeared on the dark tiles.
- Headline images use `object-fit: contain` (do not crop). A wide headline puts the image beside the text. Summary text stays visible.
- World clocks: analog face plus large digital time, sunrise/sunset arc, moon phase at night. If they do not fit, they rotate. Day clocks are white-on-blue; night clocks stay light-on-dark.
- News pages advance by a full page, not one story. Images that fail stay hidden instead of a gray box. Source and time show on news, local, international, tech, and headlines.
- Layout must not clip the last item. If it does not fit, it goes to the next rotation page. Rotation dots stay bottom-aligned.
- Zoom minimum is 50%.

## Preview quirk

The in-chat preview can keep showing an old footer version until the user selects **App Preview** and refreshes. If the footer is not `v120`, they are not looking at this build.

## What not to redo

- Do not go back to Google News RSS.
- Do not store the station keys in the page or the repo.
- Do not turn the weekend or the 8:00–9:00 p.m. ET pause into a fast stock poll.
- Do not crop headline photos.
- Do not replace the page-at-a-time news rotation with a one-line advance.

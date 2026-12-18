# Team Pulse

A live team board: everyone sets Available, Busy or Away with a short note, and every open screen updates at once through Server-Sent Events.

**Live app:** Add your Render URL here once deployed (e.g. `https://your-app.onrender.com`)

**Built for:** Workora Full Stack Development, Task 5 (Team Availability Tracker)

![Screenshot of the app](screenshot.png)

## What it does

- Set your status and a note of up to 80 characters
- Every open screen updates within a second, with no reload (Server-Sent Events)
- Reconnects by itself and catches up after a dropped connection
- Counts by status and team, and filters by status and team
- Clear badges that say the status in words as well as colour

## Start it on your computer

1. Install Node.js 22 or newer.
2. In this folder, run `npm install`.
3. Run `npm run dev` and open http://localhost:3000.
4. To put every status back as it was, stop the server and run `npm run reset`.

## API

| Method | Address | What it does |
|---|---|---|
| GET | /api/members?status=&team= | The team, A to Z, optionally filtered. 400 for an unknown value |
| PATCH | /api/members/:id/status | Changes `{ status, note }`. Answers 200, 400 or 404 |
| GET | /api/summary | Counts by status and by team |
| GET | /api/events | A Server-Sent Events stream: `event: status` for every change |

Every error comes back as JSON: `{ "error": "what went wrong" }`.

## How I checked it

- `npm run check` runs check-api.mjs against the running server (add a URL to test the live app).
- `schema.sql` documents the relational PostgreSQL table and `CHECK` constraints matching the API rules.
- Tested two browser tabs side by side to confirm instant Server-Sent Events sync across windows without reloading, combined status + team filtering, 80-character note limits, 375px mobile stacking, and automatic SSE reconnection after a server restart.

## What this project taught me

Using Server-Sent Events (`EventSource` + `text/event-stream`) kept real-time updates simple without needing WebSockets or extra dependencies, since updates flow one way from server to open dashboards. The trickiest part was ensuring SSE headers flush immediately (`res.flushHeaders()`, `X-Accel-Buffering: no`), cleaning up closed connections, and catching up on missed changes on the `open` reconnect event. Next, I would back `store.js` with PostgreSQL using `schema.sql` so updates persist across server restarts.

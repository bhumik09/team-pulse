// Team Pulse: who is available, busy or away right now. Every open page updates the moment someone
// changes their status. Start it with "npm run dev", then open http://localhost:3000

const path = require('node:path');
const express = require('express');
const { createStore } = require('./store');

const app = express();
const PORT = process.env.PORT || 3000;

const STATUSES = ['available', 'busy', 'away'];
// The seed says how many minutes ago each person last changed their status; turn that into a time.
const SEED = require('./data/members.seed.json').map(({ minutesAgo, ...m }) => (
  { ...m, updatedAt: new Date(Date.now() - minutesAgo * 60000).toISOString() }));
const TEAMS = [...new Set(SEED.map((m) => m.team))];
const members = createStore(path.join(__dirname, 'data', 'members.json'), SEED);

app.use(express.json({ limit: '10kb' }));
app.use(express.static(path.join(__dirname, 'public')));

function cleanText(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

const byName = (a, b) => a.name.localeCompare(b.name);

// ------------------------------------------------------------------ live updates (Server-Sent Events)
const clients = new Set();                   // every open GET /api/events connection

// Send one message to every open page (done). The page listens for it by its event name.
function broadcast(event, data) {
  const message = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of clients) res.write(message);
}

// Every 25 seconds, send a comment line to every open page (done). Some hosts close a connection that
// stays silent for a minute or so; this keeps it open. Pages ignore comment lines.
setInterval(() => {
  for (const res of clients) res.write(': still here\n\n');
}, 25000);

// GET /api/events: a connection that stays open, so the server can send updates as they happen.
app.get('/api/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  res.write('retry: 3000\n\n');
  clients.add(res);

  req.on('close', () => {
    clients.delete(res);
  });
});

// ------------------------------------------------------------------ the API
// GET /api/members?status=busy&team=Design: the team, A to Z.
app.get('/api/members', (req, res) => {
  const { status, team } = req.query;
  if (status !== undefined && !STATUSES.includes(status)) {
    return res.status(400).json({ error: `Unknown status. Allowed values: ${STATUSES.join(', ')}.` });
  }
  if (team !== undefined && !TEAMS.includes(team)) {
    return res.status(400).json({ error: `Unknown team. Allowed values: ${TEAMS.join(', ')}.` });
  }

  let list = members.all();
  if (status) list = list.filter((m) => m.status === status);
  if (team) list = list.filter((m) => m.team === team);
  res.json(list.sort(byName));
});

// PATCH /api/members/:id/status: change one person's status. Send { status, note }.
app.patch('/api/members/:id/status', (req, res) => {
  const { status, note } = req.body ?? {};
  if (!STATUSES.includes(status)) {
    return res.status(400).json({ error: `Status must be one of: ${STATUSES.join(', ')}.` });
  }
  const cleanedNote = cleanText(note);
  if (cleanedNote.length > 80) {
    return res.status(400).json({ error: 'Note must be 80 characters or fewer.' });
  }

  const list = members.all();
  const member = list.find((m) => m.id === req.params.id);
  if (!member) {
    return res.status(404).json({ error: 'Team member not found.' });
  }

  member.status = status;
  member.note = cleanedNote;
  member.updatedAt = new Date().toISOString();
  members.save(list);
  broadcast('status', member);
  res.json(member);
});

// GET /api/summary: how many people are in each status, overall and per team.
app.get('/api/summary', (req, res) => {
  const list = members.all();
  const counts = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  for (const m of list) {
    if (counts[m.status] !== undefined) counts[m.status] += 1;
  }

  const teams = TEAMS.map((team) => {
    const inTeam = list.filter((m) => m.team === team);
    const available = inTeam.filter((m) => m.status === 'available').length;
    return { team, available, total: inTeam.length };
  });

  res.json({
    total: list.length,
    ...counts,
    teams,
  });
});

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'There is no API route at this address.' });
});

app.use((err, req, res, next) => {
  const status = err.status || err.statusCode || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Something went wrong on the server.' : err.message });
});

app.listen(PORT, () => {
  console.log(`Team Pulse is running at http://localhost:${PORT}`);
});

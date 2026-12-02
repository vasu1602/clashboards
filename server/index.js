import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import { fetchClanByTag, verifyAndFetchPlayer } from './cocClient.js';
import { getDemoPlayerSummaries } from './demoData.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const envPath = path.join(rootDir, '.env');
const distDir = path.join(rootDir, 'dist');

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(cors());
app.use(express.json());

function writeEnvToken(token) {
  let lines = [];
  if (fs.existsSync(envPath)) {
    lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  }
  let updated = false;
  const nextLines = lines
    .filter((line, idx) => !(idx === lines.length - 1 && line === ''))
    .map((line) => {
      if (line.startsWith('COC_API_TOKEN=')) {
        updated = true;
        return `COC_API_TOKEN=${token}`;
      }
      return line;
    });

  if (!updated) {
    nextLines.push(`COC_API_TOKEN=${token}`);
  }
  if (!nextLines.some((l) => l.startsWith('PORT='))) {
    nextLines.push(`PORT=${PORT}`);
  }
  fs.writeFileSync(envPath, `${nextLines.join('\n')}\n`, 'utf8');
  process.env.COC_API_TOKEN = token;
}

app.get('/api/health', (_req, res) => {
  const hasToken = Boolean(process.env.COC_API_TOKEN?.trim());
  res.json({
    ok: true,
    mode: hasToken ? 'live' : 'demo',
    demoPlayers: getDemoPlayerSummaries(),
  });
});

app.get('/api/config/public-ip', async (_req, res) => {
  try {
    const response = await fetch('https://api.ipify.org?format=json', {
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) throw new Error('Could not resolve public IP');
    const data = await response.json();
    res.json({ ip: data.ip || null });
  } catch {
    res.json({ ip: null });
  }
});

app.post('/api/config/token', async (req, res) => {
  const token = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
  if (!token) {
    return res.status(400).json({ error: 'Please paste a Supercell Developer API token.' });
  }

  // Quick validation probe against Clash of Clans /locations endpoint (lightweight, works with any valid developer key)
  try {
    const probe = await fetch('https://api.clashofclans.com/v1/locations?limit=1', {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(8000),
    });

    if (!probe.ok) {
      let reason = `Supercell API rejected this key (${probe.status})`;
      try {
        const body = await probe.json();
        if (body?.message) reason = body.message;
        else if (body?.reason) reason = body.reason;
      } catch {
        // ignore parse failure
      }
      return res.status(probe.status).json({
        error: `${reason}. Make sure the key is copied completely and your current public IPv4 is whitelisted on developer.clashofclans.com.`,
      });
    }
  } catch (err) {
    return res.status(502).json({
      error: `Could not reach api.clashofclans.com to validate token: ${err.message}`,
    });
  }

  writeEnvToken(token);
  return res.json({ ok: true, mode: 'live' });
});

app.delete('/api/config/token', (_req, res) => {
  writeEnvToken('');
  res.json({ ok: true, mode: 'demo' });
});

app.get('/api/demo/players', (_req, res) => {
  res.json({ players: getDemoPlayerSummaries() });
});

app.post('/api/players/verify', async (req, res) => {
  try {
    const { tag, apiToken } = req.body || {};
    const result = await verifyAndFetchPlayer(tag, apiToken);
    res.json(result);
  } catch (err) {
    const status = err.status || 500;
    res.status(status).json({
      error: err.message || 'Verification failed',
      isDemoMissing: Boolean(err.isDemoMissing),
    });
  }
});

app.get('/api/clans/:tag', async (req, res) => {
  try {
    const result = await fetchClanByTag(req.params.tag);
    res.json(result);
  } catch (err) {
    const status = err.status || 500;
    res.status(status).json({
      error: err.message || 'Failed to fetch clan details',
    });
  }
});

// Serve built Vite frontend in production if dist/ exists
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  const mode = process.env.COC_API_TOKEN?.trim() ? 'LIVE API' : 'DEMO MODE';
  console.log(`[CoC Tracker API] Running on http://localhost:${PORT} (${mode})`);
});

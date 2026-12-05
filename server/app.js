import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import {
  fetchClanByTag,
  fetchClanRankings,
  fetchPlayerRankings,
  fetchRankingMetadata,
  fetchTownHallRankings,
  getCocApiBase,
  getCocApiToken,
  searchClans,
  verifyAndFetchPlayer,
} from './cocClient.js';
import { getDemoPlayerSummaries } from './demoData.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const envPath = path.join(rootDir, '.env');

function isHostedReadOnly() {
  return Boolean(
    process.env.VERCEL || process.env.DISABLE_TOKEN_CONFIG === 'true'
  );
}

function writeEnvToken(token) {
  let lines = [];
  if (fs.existsSync(envPath)) {
    lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  }
  let updated = false;
  const port = Number(process.env.PORT) || 3001;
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
    nextLines.push(`PORT=${port}`);
  }
  fs.writeFileSync(envPath, `${nextLines.join('\n')}\n`, 'utf8');
  process.env.COC_API_TOKEN = token;
}

export default function createApiApp() {
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    const hasToken = Boolean(getCocApiToken());
    let apiBaseHost = 'api.clashofclans.com';
    try {
      apiBaseHost = new URL(getCocApiBase()).hostname;
    } catch {
      apiBaseHost = 'invalid';
    }
    res.json({
      ok: true,
      mode: hasToken ? 'live' : 'demo',
      canConfigureToken: !isHostedReadOnly(),
      apiBaseHost,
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
    if (isHostedReadOnly()) {
      return res.status(403).json({
        error:
          'API token configuration is managed in the server Environment Variables.',
      });
    }

    const token = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
    if (!token) {
      return res
        .status(400)
        .json({ error: 'Please paste a Supercell Developer API token.' });
    }

    const cocApiBase = getCocApiBase();
    try {
      const probe = await fetch(`${cocApiBase}/locations?limit=1`, {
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
        error: `Could not reach Clash of Clans API to validate token: ${err.message}`,
      });
    }

    writeEnvToken(token);
    return res.json({ ok: true, mode: 'live' });
  });

  app.delete('/api/config/token', (_req, res) => {
    if (isHostedReadOnly()) {
      return res.status(403).json({
        error:
          'API token configuration is managed in the server Environment Variables.',
      });
    }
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

  app.get('/api/clans', async (req, res) => {
    try {
      const q = req.query.q ?? req.query.name ?? req.query.tag ?? '';
      const result = await searchClans(q);
      res.json(result);
    } catch (err) {
      const status = err.status || 500;
      res.status(status).json({
        error: err.message || 'Clan search failed',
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

  app.get('/api/rankings/meta', async (req, res) => {
    try {
      const force = req.query.refresh === '1' || req.query.refresh === 'true';
      const result = await fetchRankingMetadata(force);
      res.json(result);
    } catch (err) {
      const status = err.status || 500;
      res.status(status).json({
        error: err.message || 'Failed to fetch Clash of Clans season metadata',
      });
    }
  });

  app.get('/api/rankings/players', async (req, res) => {
    try {
      const result = await fetchPlayerRankings({
        locationId: req.query.locationId,
        mode: req.query.mode,
        limit: req.query.limit,
        forceRefresh: req.query.refresh === '1' || req.query.refresh === 'true',
      });
      res.json(result);
    } catch (err) {
      const status = err.status || 500;
      res.status(status).json({
        error: err.message || 'Failed to fetch top player rankings',
      });
    }
  });

  app.get('/api/rankings/clans', async (req, res) => {
    try {
      const result = await fetchClanRankings({
        locationId: req.query.locationId,
        mode: req.query.mode,
        limit: req.query.limit,
        forceRefresh: req.query.refresh === '1' || req.query.refresh === 'true',
      });
      res.json(result);
    } catch (err) {
      const status = err.status || 500;
      res.status(status).json({
        error: err.message || 'Failed to fetch top clan rankings',
      });
    }
  });

  app.get('/api/rankings/townhalls', async (req, res) => {
    try {
      const result = await fetchTownHallRankings({
        locationId: req.query.locationId,
        forceRefresh: req.query.refresh === '1' || req.query.refresh === 'true',
      });
      res.json(result);
    } catch (err) {
      const status = err.status || 500;
      res.status(status).json({
        error: err.message || 'Failed to fetch Town Hall rankings',
      });
    }
  });

  return app;
}

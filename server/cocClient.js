import https from 'node:https';
import { DEMO_PLAYERS, sanitizeDemoPlayer } from './demoData.js';

function cleanEnvValue(raw) {
  if (typeof raw !== 'string') return '';
  return raw
    .trim()
    .replace(/^["']|["']$/g, '')
    .replace(/^(?:Value|Token|Key|URL)\s*:\s*/i, '')
    .trim();
}

export function getCocApiToken() {
  return cleanEnvValue(process.env.COC_API_TOKEN || '').replace(/[\r\n]/g, '');
}

export function getCocApiBase() {
  let custom = cleanEnvValue(process.env.COC_API_BASE || '');
  if (!custom) return 'https://api.clashofclans.com/v1';

  // Ensure scheme exists if user pasted domain without https://
  if (!/^https?:\/\//i.test(custom)) {
    custom = `https://${custom}`;
  }
  custom = custom.replace(/\/+$/, '');

  // Ensure /v1 suffix if user pasted bare proxy origin
  try {
    const parsed = new URL(custom);
    if (parsed.pathname === '' || parsed.pathname === '/') {
      parsed.pathname = '/v1';
    }
    return parsed.toString().replace(/\/+$/, '');
  } catch {
    return custom;
  }
}

function cocRequest(urlStr, { method = 'GET', headers = {}, body = null } = {}) {
  return new Promise((resolve, reject) => {
    let url;
    try {
      url = new URL(urlStr);
    } catch {
      const err = new Error(
        `Invalid Clash of Clans API base URL configured (${urlStr}). Expected https://cocproxy.royaleapi.dev/v1 or https://api.clashofclans.com/v1.`
      );
      err.status = 500;
      reject(err);
      return;
    }

    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(url.hostname)) {
      const err = new Error(
        `COC_API_BASE must be the proxy URL (https://cocproxy.royaleapi.dev/v1), not the raw IP address (${url.hostname}).`
      );
      err.status = 500;
      reject(err);
      return;
    }

    const reqHeaders = {
      'User-Agent': 'ClashBoards/1.0',
      ...headers,
    };
    if (body) {
      reqHeaders['Content-Length'] = Buffer.byteLength(body);
    }

    const req = https.request(
      {
        protocol: url.protocol,
        hostname: url.hostname,
        port: url.port || 443,
        path: `${url.pathname}${url.search}`,
        method,
        headers: reqHeaders,
        family: 4,
        timeout: 10000,
      },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          const status = res.statusCode || 500;
          resolve({
            ok: status >= 200 && status < 300,
            status,
            async json() {
              return JSON.parse(text);
            },
            async text() {
              return text;
            },
          });
        });
      }
    );

    req.on('timeout', () => {
      req.destroy(new Error(`Request timed out connecting to ${url.hostname}`));
    });

    req.on('error', (cause) => {
      const code = cause?.code ? `${cause.code}: ` : '';
      const err = new Error(
        `Upstream API connection failed (${url.hostname}): ${code}${cause?.message || 'network error'}`
      );
      err.status = 502;
      reject(err);
    });

    if (body) req.write(body);
    req.end();
  });
}

/**
 * Normalize a player tag so it always starts with '#' and is uppercase.
 */
export function normalizeTag(rawTag) {
  if (!rawTag || typeof rawTag !== 'string') return '';
  const cleaned = rawTag.trim().toUpperCase().replace(/^#+/, '');
  return cleaned ? `#${cleaned}` : '';
}

export function isValidTagFormat(tag) {
  return /^#[0-9A-Z]{3,15}$/.test(tag);
}

async function parseCocError(response, fallback) {
  let reason = fallback || `Clash of Clans API returned ${response.status}`;
  try {
    const body = await response.json();
    if (body?.message) reason = body.message;
    else if (body?.reason) reason = body.reason;
  } catch {
    // ignore JSON parse failure
  }
  return reason;
}

/**
 * Look up a Clash of Clans player by #TAG.
 * If an in-game API token is provided, also verify ownership via /verifytoken.
 */
export async function verifyAndFetchPlayer(rawTag, rawPlayerApiToken = '') {
  const tag = normalizeTag(rawTag);
  if (!isValidTagFormat(tag)) {
    const err = new Error('Please check your Player Tag and try again (example: #2PP).');
    err.status = 400;
    throw err;
  }

  const playerApiToken =
    typeof rawPlayerApiToken === 'string' ? rawPlayerApiToken.trim() : '';

  const serverBearerToken = getCocApiToken();

  // Demo Mode when no Supercell Developer Bearer Token is configured
  if (!serverBearerToken) {
    const demo = DEMO_PLAYERS[tag];
    if (!demo) {
      const err = new Error(
        `Player ${tag} was not found in Demo Mode. Use one of the demo tags (#2PP, #9Q8V2L0P, #Y8L0G2CR, #P0LY9V8Q) or set COC_API_TOKEN in .env for live Clash of Clans accounts.`
      );
      err.status = 404;
      err.isDemoMissing = true;
      throw err;
    }

    if (playerApiToken && playerApiToken.toUpperCase() !== demo.verifyToken.toUpperCase()) {
      const err = new Error(
        `Invalid API token for ${tag}. Please recheck and re-enter the token (Demo token: ${demo.verifyToken}).`
      );
      err.status = 401;
      throw err;
    }

    return {
      source: 'demo',
      verified: Boolean(playerApiToken),
      player: sanitizeDemoPlayer(demo),
    };
  }

  const encodedTag = encodeURIComponent(tag);
  const cocApiBase = getCocApiBase();

  // Optional Step 1: Verify the player's in-game API token if supplied
  if (playerApiToken) {
    const verifyRes = await cocRequest(
      `${cocApiBase}/players/${encodedTag}/verifytoken`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${serverBearerToken}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ token: playerApiToken }),
      }
    );

    if (!verifyRes.ok) {
      const reason = await parseCocError(verifyRes);
      const err = new Error(
        verifyRes.status === 404
          ? `Player ${tag} was not found. Please recheck your Player Tag.`
          : verifyRes.status === 403
            ? `Server API key rejected (403): ${reason}. Check your key in .env.`
            : verifyRes.status === 503
              ? 'Clash of Clans servers are currently in maintenance. Please try again shortly.'
              : reason
      );
      err.status = verifyRes.status;
      throw err;
    }

    const verifyBody = await verifyRes.json();
    if (verifyBody?.status !== 'ok') {
      const err = new Error(
        `Invalid API token for ${tag}. Please recheck or re-enter your API token.`
      );
      err.status = 401;
      throw err;
    }
  }

  // Step 2: Fetch player profile
  const playerRes = await cocRequest(`${cocApiBase}/players/${encodedTag}`, {
    headers: {
      Authorization: `Bearer ${serverBearerToken}`,
      Accept: 'application/json',
    },
  });

  if (!playerRes.ok) {
    const reason = await parseCocError(playerRes);
    const err = new Error(
      playerRes.status === 404
        ? `Player ${tag} was not found. Please recheck your Player Tag.`
        : playerRes.status === 403
          ? `Server API key rejected (403): ${reason}.`
          : playerRes.status === 503
            ? 'Clash of Clans servers are currently in maintenance. Please try again shortly.'
            : reason
    );
    err.status = playerRes.status;
    throw err;
  }

  const player = await playerRes.json();
  return { source: 'live', verified: Boolean(playerApiToken), player };
}

/**
 * Look up a Clash of Clans clan profile by #TAG.
 */
export async function fetchClanByTag(rawTag) {
  const tag = normalizeTag(rawTag);
  if (!isValidTagFormat(tag)) {
    const err = new Error('Invalid Clan Tag format.');
    err.status = 400;
    throw err;
  }

  const serverBearerToken = getCocApiToken();

  if (!serverBearerToken) {
    const matchPlayer = Object.values(DEMO_PLAYERS).find(
      (p) => p.clan?.tag?.toUpperCase() === tag
    );
    if (!matchPlayer) {
      const err = new Error(`Clan ${tag} was not found in Demo Mode.`);
      err.status = 404;
      throw err;
    }

    return {
      source: 'demo',
      clan: {
        tag: matchPlayer.clan.tag,
        name: matchPlayer.clan.name,
        type: 'inviteOnly',
        description: `${matchPlayer.clan.name} — active Clan Wars, CWL, and Clan Capital contributors.`,
        location: { name: 'International', isCountry: false },
        badgeUrls: matchPlayer.clan.badgeUrls || null,
        clanLevel: matchPlayer.clan.clanLevel || 20,
        clanPoints: 48250,
        clanCapitalPoints: 3120,
        capitalLeague: { name: 'Master League III' },
        warLeague: { name: 'Crystal League I' },
        warFrequency: 'always',
        warWinStreak: 4,
        warWins: 214,
        warTies: 3,
        warLosses: 88,
        isWarLogPublic: true,
        requiredTrophies: 3000,
        requiredTownhallLevel: 13,
        members: 42,
        labels: matchPlayer.labels || [],
        memberList: [
          {
            tag: matchPlayer.tag,
            name: matchPlayer.name,
            role: matchPlayer.role,
            townHallLevel: matchPlayer.townHallLevel,
            trophies: matchPlayer.trophies,
            donations: matchPlayer.donations || 0,
            donationsReceived: matchPlayer.donationsReceived || 0,
            clanRank: 1,
          },
        ],
      },
    };
  }

  const encodedTag = encodeURIComponent(tag);
  const cocApiBase = getCocApiBase();
  const clanRes = await cocRequest(`${cocApiBase}/clans/${encodedTag}`, {
    headers: {
      Authorization: `Bearer ${serverBearerToken}`,
      Accept: 'application/json',
    },
  });

  if (!clanRes.ok) {
    const reason = await parseCocError(clanRes);
    const err = new Error(
      clanRes.status === 404
        ? `Clan ${tag} was not found.`
        : clanRes.status === 503
          ? 'Clash of Clans servers are currently in maintenance. Please try again shortly.'
          : reason
    );
    err.status = clanRes.status;
    throw err;
  }

  const clan = await clanRes.json();
  return { source: 'live', clan };
}

/**
 * Search Clash of Clans clans by name or #TAG.
 */
export async function searchClans(rawQuery) {
  const query = typeof rawQuery === 'string' ? rawQuery.trim() : '';
  if (!query) {
    const err = new Error('Please enter a clan name or #TAG to search.');
    err.status = 400;
    throw err;
  }

  const serverBearerToken = getCocApiToken();
  const startsWithHash = query.startsWith('#');
  const candidateTag = normalizeTag(query);
  const hasValidTagShape = isValidTagFormat(candidateTag);

  if (!serverBearerToken) {
    const seen = new Set();
    const demoClans = [];
    for (const p of Object.values(DEMO_PLAYERS)) {
      if (!p.clan?.tag || seen.has(p.clan.tag)) continue;
      seen.add(p.clan.tag);
      const matchName = p.clan.name.toLowerCase().includes(query.toLowerCase());
      const matchTag = p.clan.tag.toUpperCase().includes(candidateTag.replace('#', ''));
      if (matchName || matchTag) {
        demoClans.push({
          tag: p.clan.tag,
          name: p.clan.name,
          type: 'inviteOnly',
          location: { name: 'International' },
          badgeUrls: p.clan.badgeUrls || null,
          clanLevel: p.clan.clanLevel || 20,
          clanPoints: 48250,
          warLeague: { name: 'Crystal League I' },
          warWins: 214,
          members: 42,
        });
      }
    }
    return { source: 'demo', items: demoClans };
  }

  // Exact #TAG lookup if explicitly prefixed with #
  if (startsWithHash) {
    if (!hasValidTagShape) {
      const err = new Error('Please enter a valid Clan Tag (example: #2LRQL9LJR).');
      err.status = 400;
      throw err;
    }
    const exact = await fetchClanByTag(candidateTag);
    return { source: 'live', items: exact.clan ? [exact.clan] : [] };
  }

  if (query.length < 3) {
    const err = new Error(
      'Enter at least 3 characters to search by clan name, or start with # for a clan tag.'
    );
    err.status = 400;
    throw err;
  }

  const cocApiBase = getCocApiBase();
  const tasks = [
    cocRequest(`${cocApiBase}/clans?name=${encodeURIComponent(query)}&limit=20`, {
      headers: {
        Authorization: `Bearer ${serverBearerToken}`,
        Accept: 'application/json',
      },
    }),
  ];

  // If query has no spaces and matches tag characters, also probe exact #TAG match
  const couldBeRawTag = !/\s/.test(query) && hasValidTagShape;
  if (couldBeRawTag) {
    tasks.push(fetchClanByTag(candidateTag).catch(() => null));
  }

  const [nameRes, exactRes] = await Promise.all(tasks);
  if (!nameRes.ok) {
    const reason = await parseCocError(nameRes);
    const err = new Error(
      nameRes.status === 503
        ? 'Clash of Clans servers are currently in maintenance. Please try again shortly.'
        : reason
    );
    err.status = nameRes.status;
    throw err;
  }

  const body = await nameRes.json();
  const nameItems = Array.isArray(body?.items) ? body.items : [];
  const items = [];
  const seenTags = new Set();

  if (exactRes?.clan) {
    items.push(exactRes.clan);
    seenTags.add(exactRes.clan.tag);
  }
  for (const clan of nameItems) {
    if (clan?.tag && !seenTags.has(clan.tag)) {
      items.push(clan);
      seenTags.add(clan.tag);
    }
  }

  return { source: 'live', items };
}

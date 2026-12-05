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
        agent: cocHttpsAgent,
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

// ── Seasonal & Live Rankings (Top Players, Top Clans, Townhalls) ──

const LIVE_RANKINGS_TTL_MS = 5 * 60 * 1000;
const LOCATIONS_TTL_MS = 24 * 60 * 60 * 1000;
const CLAN_BADGE_TTL_MS = 30 * 60 * 1000;
const LEGEND_LEAGUE_ID = '29000022';

const cocHttpsAgent = new https.Agent({
  keepAlive: true,
  maxSockets: 40,
  keepAliveMsecs: 30000,
});

const rankingsState = {
  latestArchiveId: '',
  metaCache: null,
  locationsCache: null,
  dataCache: new Map(),
  clanBadges: new Map(),
  inflight: new Map(),
  thEpochs: new Map(),
};

function rememberClanBadge(tag, badgeUrls) {
  if (!tag || !badgeUrls?.small) return;
  if (rankingsState.clanBadges.size > 1500) {
    const firstKey = rankingsState.clanBadges.keys().next().value;
    if (firstKey) rankingsState.clanBadges.delete(firstKey);
  }
  rankingsState.clanBadges.set(tag, {
    badgeUrls,
    fetchedAt: Date.now(),
  });
}

function getCachedClanBadge(tag) {
  if (!tag) return null;
  const entry = rankingsState.clanBadges.get(tag);
  if (!entry) return null;
  if (Date.now() - entry.fetchedAt > CLAN_BADGE_TTL_MS) {
    rankingsState.clanBadges.delete(tag);
    return null;
  }
  return entry.badgeUrls;
}

async function runWithPool(items, concurrency, worker) {
  let idx = 0;
  const count = Math.min(concurrency, items.length);
  await Promise.all(
    Array.from({ length: count }, async () => {
      while (idx < items.length) {
        const current = items[idx++];
        await worker(current);
      }
    })
  );
}

function sanitizeLocationId(raw) {
  const clean = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (!clean || clean === 'global') return 'global';
  return /^\d{1,12}$/.test(clean) ? clean : 'global';
}

function formatSeasonLabel(seasonId) {
  if (!seasonId || seasonId === 'live') {
    const now = new Date();
    const label = now.toLocaleString('en-US', {
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    });
    return `Live Season (${label})`;
  }

  // Format v2-2026-11-23T05:00:00Z or 2025-10
  const v2Match = /^v2-(\d{4}-\d{2}-\d{2})T/i.exec(seasonId);
  if (v2Match) {
    const date = new Date(`${v2Match[1]}T00:00:00Z`);
    if (!Number.isNaN(date.getTime())) {
      const monthYear = date.toLocaleString('en-US', {
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      });
      const day = date.getUTCDate();
      return `${monthYear} Season (Start ${date.toLocaleString('en-US', {
        month: 'short',
        timeZone: 'UTC',
      })} ${day})`;
    }
  }

  const ymMatch = /^(\d{4})-(\d{2})$/.exec(seasonId);
  if (ymMatch) {
    const date = new Date(`${ymMatch[1]}-${ymMatch[2]}-01T00:00:00Z`);
    if (!Number.isNaN(date.getTime())) {
      return `${date.toLocaleString('en-US', {
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      })} Season`;
    }
  }

  return seasonId;
}

async function cocAuthGet(path) {
  const token = getCocApiToken();
  if (!token) {
    const err = new Error('Server API token not configured.');
    err.status = 401;
    throw err;
  }
  const base = getCocApiBase();
  const res = await cocRequest(`${base}${path}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    },
  });
  if (!res.ok) {
    const reason = await parseCocError(res);
    const err = new Error(
      res.status === 503
        ? 'Clash of Clans servers are currently in maintenance. Please try again shortly.'
        : reason
    );
    err.status = res.status;
    throw err;
  }
  return res.json();
}

function clearLiveRankingsCacheOnSeasonChange(newLatestArchiveId) {
  if (!newLatestArchiveId) return;
  if (
    rankingsState.latestArchiveId &&
    rankingsState.latestArchiveId !== newLatestArchiveId
  ) {
    for (const key of rankingsState.dataCache.keys()) {
      if (key.includes(':live:') || key.startsWith('th:')) {
        rankingsState.dataCache.delete(key);
      }
    }
  }
  rankingsState.latestArchiveId = newLatestArchiveId;
}

function getCachedRanking(key, ttlMs) {
  const entry = rankingsState.dataCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.fetchedAt > ttlMs) {
    rankingsState.dataCache.delete(key);
    return null;
  }
  return entry.payload;
}

function setCachedRanking(key, payload) {
  if (rankingsState.dataCache.size > 80) {
    const firstKey = rankingsState.dataCache.keys().next().value;
    if (firstKey) rankingsState.dataCache.delete(firstKey);
  }
  rankingsState.dataCache.set(key, { fetchedAt: Date.now(), payload });
}

export async function fetchRankingMetadata(forceRefresh = false) {
  const token = getCocApiToken();
  const liveSeasonLabel = formatSeasonLabel('live');

  if (!token) {
    return {
      source: 'demo',
      liveSeasonLabel,
      latestArchiveId: 'demo-season',
      locations: [{ id: 'global', name: 'Global', isCountry: false }],
      seasons: [{ id: 'live', label: liveSeasonLabel, isLive: true }],
      refreshedAt: new Date().toISOString(),
    };
  }

  if (
    !forceRefresh &&
    rankingsState.metaCache &&
    Date.now() - rankingsState.metaCache.fetchedAt < LIVE_RANKINGS_TTL_MS
  ) {
    return rankingsState.metaCache.payload;
  }

  const hasFreshLocations =
    rankingsState.locationsCache &&
    Date.now() - rankingsState.locationsCache.fetchedAt < LOCATIONS_TTL_MS;

  const [locBody, seasonsBody] = await Promise.all([
    hasFreshLocations ? Promise.resolve(null) : cocAuthGet('/locations'),
    cocAuthGet(`/leagues/${LEGEND_LEAGUE_ID}/seasons`).catch(() => ({
      items: [],
    })),
  ]);

  let locations;
  if (hasFreshLocations) {
    locations = rankingsState.locationsCache.locations;
  } else {
    const rawLocations = Array.isArray(locBody?.items) ? locBody.items : [];
    const countries = rawLocations
      .filter((l) => l && l.isCountry && l.name)
      .sort((a, b) => a.name.localeCompare(b.name));
    const regions = rawLocations
      .filter((l) => l && !l.isCountry && l.name)
      .sort((a, b) => a.name.localeCompare(b.name));

    locations = [
      { id: 'global', name: 'Global', isCountry: false },
      ...countries.map((l) => ({
        id: String(l.id),
        name: l.name,
        countryCode: l.countryCode || '',
        isCountry: true,
      })),
      ...regions.map((l) => ({
        id: String(l.id),
        name: l.name,
        isCountry: false,
      })),
    ];
    rankingsState.locationsCache = { fetchedAt: Date.now(), locations };
  }

  const rawSeasons = Array.isArray(seasonsBody?.items) ? seasonsBody.items : [];
  const latestArchiveId = rawSeasons.length
    ? String(rawSeasons[rawSeasons.length - 1].id || '')
    : '';

  clearLiveRankingsCacheOnSeasonChange(latestArchiveId);

  const payload = {
    source: 'live',
    liveSeasonLabel,
    latestArchiveId,
    locations,
    seasons: [{ id: 'live', label: liveSeasonLabel, isLive: true }],
    refreshedAt: new Date().toISOString(),
  };

  rankingsState.metaCache = { fetchedAt: Date.now(), payload };
  return payload;
}

export async function fetchPlayerRankings({
  locationId = 'global',
  mode = 'home',
  limit = 100,
  forceRefresh = false,
} = {}) {
  const safeLocation = sanitizeLocationId(locationId);
  const safeMode = mode === 'builder' ? 'builder' : 'home';
  const safeLimit = Math.min(200, Math.max(20, Number(limit) || 100));

  const token = getCocApiToken();
  if (!token) {
    const items = Object.values(DEMO_PLAYERS)
      .sort((a, b) => (b.trophies || 0) - (a.trophies || 0))
      .map((p, idx) => ({
        rank: idx + 1,
        previousRank: idx + 1,
        tag: p.tag,
        name: p.name,
        expLevel: p.expLevel,
        trophies: safeMode === 'builder' ? p.builderBaseTrophies || 0 : p.trophies || 0,
        builderBaseTrophies: p.builderBaseTrophies || 0,
        attackWins: p.attackWins || 0,
        defenseWins: p.defenseWins || 0,
        clan: p.clan || null,
        league: p.league || null,
        leagueTier: p.leagueTier || null,
        townHallLevel: p.townHallLevel,
      }));
    return {
      source: 'demo',
      locationId: safeLocation,
      mode: safeMode,
      season: 'live',
      seasonLabel: formatSeasonLabel('live'),
      latestArchiveId: 'demo-season',
      items,
      refreshedAt: new Date().toISOString(),
    };
  }

  const cacheKey = `players:${safeLocation}:${safeMode}:live:${safeLimit}`;

  if (!forceRefresh) {
    const cached = getCachedRanking(cacheKey, LIVE_RANKINGS_TTL_MS);
    if (cached) return cached;
  }

  const meta = await fetchRankingMetadata(false);

  const segment =
    safeMode === 'builder' ? 'players-builder-base' : 'players';
  const [body] = await Promise.all([
    cocAuthGet(
      `/locations/${safeLocation}/rankings/${segment}?limit=${safeLimit}`
    ),
    // Pre-populate real clan badges from cached/live top 200 clans (CoC player rankings returns placeholder red/white shields)
    fetchClanRankings({
      locationId: safeLocation,
      mode: safeMode === 'builder' ? 'builder' : 'home',
      limit: 200,
      forceRefresh: false,
    }).catch(() => null),
  ]);

  const rawItems = Array.isArray(body?.items) ? body.items : [];
  const missingClanTags = Array.from(
    new Set(
      rawItems
        .map((p) => p?.clan?.tag)
        .filter((tag) => tag && !getCachedClanBadge(tag))
    )
  );

  if (missingClanTags.length > 0) {
    await runWithPool(missingClanTags, 25, async (clanTag) => {
      const clanDetail = await cocAuthGet(
        `/clans/${encodeURIComponent(clanTag)}`
      ).catch(() => null);
      if (clanDetail?.tag && clanDetail?.badgeUrls) {
        rememberClanBadge(clanDetail.tag, clanDetail.badgeUrls);
      }
    });
  }

  const items = rawItems.map((item) =>
    item?.clan?.tag
      ? {
          ...item,
          clan: {
            ...item.clan,
            badgeUrls:
              getCachedClanBadge(item.clan.tag) || item.clan.badgeUrls || null,
          },
        }
      : item
  );

  const payload = {
    source: 'live',
    locationId: safeLocation,
    mode: safeMode,
    season: 'live',
    seasonLabel: meta.liveSeasonLabel,
    latestArchiveId: meta.latestArchiveId,
    items,
    refreshedAt: new Date().toISOString(),
  };

  setCachedRanking(cacheKey, payload);
  return payload;
}

export async function fetchClanRankings({
  locationId = 'global',
  mode = 'home',
  limit = 100,
  forceRefresh = false,
} = {}) {
  const safeLocation = sanitizeLocationId(locationId);
  const safeMode =
    mode === 'builder' || mode === 'capital' ? mode : 'home';
  const safeLimit = Math.min(200, Math.max(20, Number(limit) || 100));

  const token = getCocApiToken();
  if (!token) {
    const seen = new Set();
    const items = [];
    for (const p of Object.values(DEMO_PLAYERS)) {
      if (!p.clan?.tag || seen.has(p.clan.tag)) continue;
      seen.add(p.clan.tag);
      items.push({
        rank: items.length + 1,
        previousRank: items.length + 1,
        tag: p.clan.tag,
        name: p.clan.name,
        badgeUrls: p.clan.badgeUrls || null,
        clanLevel: p.clan.clanLevel || 20,
        members: 42,
        clanPoints: 48250,
        clanBuilderBasePoints: 39100,
        clanCapitalPoints: 3420,
        location: { name: 'International' },
      });
    }
    return {
      source: 'demo',
      locationId: safeLocation,
      mode: safeMode,
      season: 'live',
      seasonLabel: formatSeasonLabel('live'),
      latestArchiveId: 'demo-season',
      items,
      refreshedAt: new Date().toISOString(),
    };
  }

  const cacheKey = `clans:${safeLocation}:${safeMode}:${safeLimit}`;
  if (!forceRefresh) {
    const cached = getCachedRanking(cacheKey, LIVE_RANKINGS_TTL_MS);
    if (cached) return cached;
  }

  const meta = await fetchRankingMetadata(false);

  const segmentMap = {
    home: 'clans',
    builder: 'clans-builder-base',
    capital: 'capitals',
  };

  const body = await cocAuthGet(
    `/locations/${safeLocation}/rankings/${segmentMap[safeMode]}?limit=${safeLimit}`
  );

  const items = Array.isArray(body?.items) ? body.items : [];
  for (const clan of items) {
    if (clan?.tag && clan?.badgeUrls) {
      rememberClanBadge(clan.tag, clan.badgeUrls);
    }
  }

  const payload = {
    source: 'live',
    locationId: safeLocation,
    mode: safeMode,
    season: 'live',
    seasonLabel: meta.liveSeasonLabel,
    latestArchiveId: meta.latestArchiveId,
    items,
    refreshedAt: new Date().toISOString(),
  };

  setCachedRanking(cacheKey, payload);
  return payload;
}

function buildTownHallPayload(
  playerMap,
  meta,
  safeLocation,
  { deepPending = false } = {}
) {
  const byTh = new Map();
  for (const player of playerMap.values()) {
    if (!byTh.has(player.townHallLevel)) {
      byTh.set(player.townHallLevel, []);
    }
    byTh.get(player.townHallLevel).push(player);
  }

  const townHalls = Array.from(byTh.entries())
    .sort((a, b) => b[0] - a[0])
    .map(([level, list]) => {
      list.sort(
        (a, b) =>
          (b.trophies || 0) - (a.trophies || 0) ||
          (b.donations || 0) - (a.donations || 0) ||
          (b.expLevel || 0) - (a.expLevel || 0)
      );
      return {
        level,
        count: list.length,
        topTrophies: list[0]?.trophies || 0,
        players: list.slice(0, 100),
      };
    });

  return {
    source: 'live',
    locationId: safeLocation,
    season: 'live',
    seasonLabel: meta.liveSeasonLabel,
    latestArchiveId: meta.latestArchiveId,
    deepPending,
    townHalls,
    refreshedAt: new Date().toISOString(),
  };
}

function addClanRosterToMap(detail, clan, playerMap) {
  if (detail?.tag && (detail.badgeUrls || clan.badgeUrls)) {
    rememberClanBadge(detail.tag, detail.badgeUrls || clan.badgeUrls);
  }
  const members = Array.isArray(detail?.memberList) ? detail.memberList : [];
  for (const m of members) {
    if (!m?.tag) continue;
    const th = Number(m.townHallLevel) || 0;
    if (!th) continue;
    if (!playerMap.has(m.tag)) {
      playerMap.set(m.tag, {
        tag: m.tag,
        name: m.name,
        townHallLevel: th,
        expLevel: m.expLevel || 0,
        trophies: m.trophies || 0,
        donations: m.donations || 0,
        clan: {
          tag: detail.tag,
          name: detail.name,
          badgeUrls: detail.badgeUrls || clan.badgeUrls || null,
        },
        leagueTier: m.leagueTier || null,
        seasonRank: null,
      });
    }
  }
}

export async function fetchTownHallRankings({
  locationId = 'global',
  forceRefresh = false,
} = {}) {
  const safeLocation = sanitizeLocationId(locationId);
  const token = getCocApiToken();

  if (!token) {
    const byTh = new Map();
    for (const p of Object.values(DEMO_PLAYERS)) {
      const th = Number(p.townHallLevel) || 0;
      if (!th) continue;
      if (!byTh.has(th)) byTh.set(th, []);
      byTh.get(th).push({
        tag: p.tag,
        name: p.name,
        townHallLevel: th,
        trophies: p.trophies || 0,
        donations: p.donations || 0,
        expLevel: p.expLevel || 0,
        clan: p.clan || null,
        leagueTier: p.leagueTier || null,
      });
    }
    const townHalls = Array.from(byTh.entries())
      .sort((a, b) => b[0] - a[0])
      .map(([level, list]) => {
        list.sort((a, b) => (b.trophies || 0) - (a.trophies || 0));
        return {
          level,
          count: list.length,
          topTrophies: list[0]?.trophies || 0,
          players: list,
        };
      });
    return {
      source: 'demo',
      locationId: safeLocation,
      season: 'live',
      seasonLabel: formatSeasonLabel('live'),
      latestArchiveId: 'demo-season',
      deepPending: false,
      townHalls,
      refreshedAt: new Date().toISOString(),
    };
  }

  const cacheKey = `th:${safeLocation}:live`;
  if (!forceRefresh) {
    const cached = getCachedRanking(cacheKey, LIVE_RANKINGS_TTL_MS);
    if (cached) return cached;
  }

  if (rankingsState.inflight.has(cacheKey)) {
    return rankingsState.inflight.get(cacheKey);
  }

  const task = (async () => {
    const epoch = (rankingsState.thEpochs.get(safeLocation) || 0) + 1;
    rankingsState.thEpochs.set(safeLocation, epoch);

    const meta = await fetchRankingMetadata(false);
    const playerMap = new Map();

    // Stage 1 (Fast Core): top 15 players + top 35 clans per leaderboard (~100 clans via 25-worker pool)
    const [playerListRes, homeRes, capRes, bbRes] = await Promise.all([
      fetchPlayerRankings({
        locationId: safeLocation,
        mode: 'home',
        limit: 20,
        forceRefresh,
      }).catch(() => ({ items: [] })),
      fetchClanRankings({
        locationId: safeLocation,
        mode: 'home',
        limit: 160,
        forceRefresh,
      }).catch(() => ({ items: [] })),
      fetchClanRankings({
        locationId: safeLocation,
        mode: 'capital',
        limit: 160,
        forceRefresh,
      }).catch(() => ({ items: [] })),
      fetchClanRankings({
        locationId: safeLocation,
        mode: 'builder',
        limit: 160,
        forceRefresh,
      }).catch(() => ({ items: [] })),
    ]);

    const stage1Clans = new Map();
    const stage2Clans = new Map();
    const addStage = (items, stage1Limit) => {
      (items || []).forEach((c, idx) => {
        if (!c?.tag) return;
        if (idx < stage1Limit) {
          if (!stage1Clans.has(c.tag)) stage1Clans.set(c.tag, c);
        } else if (!stage1Clans.has(c.tag) && !stage2Clans.has(c.tag)) {
          stage2Clans.set(c.tag, c);
        }
      });
    };
    addStage(homeRes.items, 30);
    addStage(capRes.items, 30);
    addStage(bbRes.items, 30);

    const topPlayers = (playerListRes.items || []).slice(0, 15);
    const stage1Work = [
      ...topPlayers.map((entry) => ({ kind: 'player', entry })),
      ...Array.from(stage1Clans.values()).map((clan) => ({
        kind: 'clan',
        clan,
      })),
    ];

    await runWithPool(stage1Work, 25, async (job) => {
      if (job.kind === 'player') {
        const entry = job.entry;
        const detail = await cocAuthGet(
          `/players/${encodeURIComponent(entry.tag)}`
        ).catch(() => null);
        const th = Number(detail?.townHallLevel) || 0;
        if (!th) return;
        if (detail?.clan?.tag && detail?.clan?.badgeUrls) {
          rememberClanBadge(detail.clan.tag, detail.clan.badgeUrls);
        }
        const resolvedClan = detail?.clan || entry.clan || null;
        playerMap.set(entry.tag, {
          tag: entry.tag,
          name: entry.name || detail.name,
          townHallLevel: th,
          expLevel: detail?.expLevel ?? entry.expLevel ?? 0,
          trophies: entry.trophies ?? detail?.trophies ?? 0,
          donations: detail?.donations ?? 0,
          clan: resolvedClan
            ? {
                ...resolvedClan,
                badgeUrls:
                  getCachedClanBadge(resolvedClan.tag) ||
                  resolvedClan.badgeUrls ||
                  null,
              }
            : null,
          leagueTier: entry.leagueTier || detail?.leagueTier || null,
          seasonRank: entry.rank || null,
        });
      } else {
        const detail = await cocAuthGet(
          `/clans/${encodeURIComponent(job.clan.tag)}`
        ).catch(() => null);
        if (detail) addClanRosterToMap(detail, job.clan, playerMap);
      }
    });

    const stage2List = Array.from(stage2Clans.values());
    const fastPayload = buildTownHallPayload(playerMap, meta, safeLocation, {
      deepPending: stage2List.length > 0,
    });
    setCachedRanking(cacheKey, fastPayload);

    // Stage 2 (Background Deep Enrichment): scan remaining clans without blocking UI
    if (stage2List.length > 0) {
      runWithPool(stage2List, 25, async (clan) => {
        if (rankingsState.thEpochs.get(safeLocation) !== epoch) return;
        const detail = await cocAuthGet(
          `/clans/${encodeURIComponent(clan.tag)}`
        ).catch(() => null);
        if (detail && rankingsState.thEpochs.get(safeLocation) === epoch) {
          addClanRosterToMap(detail, clan, playerMap);
        }
      })
        .then(() => {
          if (rankingsState.thEpochs.get(safeLocation) !== epoch) return;
          const deepPayload = buildTownHallPayload(
            playerMap,
            meta,
            safeLocation,
            { deepPending: false }
          );
          setCachedRanking(cacheKey, deepPayload);
        })
        .catch(() => {
          // keep fastPayload cached on background error
        });
    }

    return fastPayload;
  })();

  rankingsState.inflight.set(cacheKey, task);
  try {
    return await task;
  } finally {
    rankingsState.inflight.delete(cacheKey);
  }
}

import { DEMO_PLAYERS, sanitizeDemoPlayer } from './demoData.js';

export function getCocApiBase() {
  const custom = process.env.COC_API_BASE?.trim();
  return (custom || 'https://api.clashofclans.com/v1').replace(/\/+$/, '');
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

  const serverBearerToken = process.env.COC_API_TOKEN?.trim();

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
    const verifyRes = await fetch(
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
  const playerRes = await fetch(`${cocApiBase}/players/${encodedTag}`, {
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

  const serverBearerToken = process.env.COC_API_TOKEN?.trim();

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
  const clanRes = await fetch(`${cocApiBase}/clans/${encodedTag}`, {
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

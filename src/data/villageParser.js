import upgradeData from './upgradeData.js';
import {
  COC_HERO_IDS,
  COC_PET_IDS,
  COC_SPELL_IDS,
  COC_TROOP_IDS,
} from './cocExportIds.js';

function resolveHallMax(record, hallLevel, currentLevel, targetMode) {
  const levels = record?.levels || [];
  if (!levels.length) return currentLevel;
  const globalMax = levels[levels.length - 1].l;
  if (targetMode === 'global') return Math.max(currentLevel, globalMax);

  let cap = null;
  for (const entry of levels) {
    if (entry.th <= hallLevel) {
      cap = entry.l;
    }
  }
  return Math.max(currentLevel, cap ?? globalMax);
}

function parseVillageSection(
  buildingEntries,
  trapEntries,
  targetVillage,
  hallLevel,
  targetMode
) {
  const defenses = [];
  const armyAndResources = [];
  const traps = [];
  const wallBuckets = new Map();
  const seenCounts = new Map();

  for (const entry of buildingEntries || []) {
    const id = String(entry.data);
    const record = upgradeData.buildings[id];
    if (!record) continue;
    const recVillage = record.village === 'builderBase' ? 'builderBase' : 'home';
    if (recVillage !== targetVillage) continue;

    const maxLevel = resolveHallMax(record, hallLevel, entry.lvl || 1, targetMode);
    if (record.type === 'Wall') {
      const lvl = Number(entry.lvl) || 1;
      const cnt = Number(entry.cnt) || 1;
      wallBuckets.set(lvl, (wallBuckets.get(lvl) || 0) + cnt);
      continue;
    }

    if (record.levels.length <= 1) continue;

    const count = Number(entry.cnt) || 1;
    for (let i = 0; i < count; i += 1) {
      const idx = (seenCounts.get(record.name) || 0) + 1;
      seenCounts.set(record.name, idx);
      const item = {
        id: entry.data,
        name: record.name,
        displayName: count > 1 || idx > 1 ? `${record.name} #${idx}` : record.name,
        level: Number(entry.lvl) || 1,
        maxLevel,
        apiMaxLevel: record.levels[record.levels.length - 1].l,
        itemKind: 'building',
        village: targetVillage,
        buildingType: record.type,
      };
      if (record.type === 'Defense') {
        defenses.push(item);
      } else {
        armyAndResources.push(item);
      }
    }
  }

  const trapCounts = new Map();
  for (const entry of trapEntries || []) {
    const id = String(entry.data);
    const record = upgradeData.traps[id];
    if (!record) continue;
    const recVillage = record.village === 'builderBase' ? 'builderBase' : 'home';
    if (recVillage !== targetVillage) continue;

    const maxLevel = resolveHallMax(record, hallLevel, entry.lvl || 1, targetMode);
    const count = Number(entry.cnt) || 1;
    for (let i = 0; i < count; i += 1) {
      const idx = (trapCounts.get(record.name) || 0) + 1;
      trapCounts.set(record.name, idx);
      traps.push({
        id: entry.data,
        name: record.name,
        displayName: count > 1 || idx > 1 ? `${record.name} #${idx}` : record.name,
        level: Number(entry.lvl) || 1,
        maxLevel,
        apiMaxLevel: record.levels[record.levels.length - 1].l,
        itemKind: 'trap',
        village: targetVillage,
      });
    }
  }

  const wallRecord = Object.values(upgradeData.buildings).find(
    (b) => b.type === 'Wall' && (b.village === 'builderBase' ? 'builderBase' : 'home') === targetVillage
  );
  const walls = [];
  if (wallRecord && wallBuckets.size > 0) {
    const sortedWallLevels = [...wallBuckets.entries()].sort((a, b) => a[0] - b[0]);
    for (const [lvl, cnt] of sortedWallLevels) {
      const maxLevel = resolveHallMax(wallRecord, hallLevel, lvl, targetMode);
      walls.push({
        id: wallRecord.id,
        name: wallRecord.name,
        displayName: `${cnt}× Walls (Level ${lvl})`,
        level: lvl,
        maxLevel,
        apiMaxLevel: wallRecord.levels[wallRecord.levels.length - 1].l,
        count: cnt,
        itemKind: 'building',
        village: targetVillage,
        buildingType: 'Wall',
      });
    }
  }

  return { defenses, armyAndResources, traps, walls };
}

/**
 * Parse Clash of Clans' in-game "Export Village Data" JSON into separate
 * Home Village and Builder Base structure lists.
 */
export function parseVillageExportJson(
  rawText,
  expectedTag,
  townHallLevel,
  targetMode = 'th',
  builderHallLevel = 1
) {
  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error(
      'Invalid JSON. In Clash of Clans, go to Settings → More Settings → Export Village Data, then paste the copied JSON.'
    );
  }

  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.buildings)) {
    throw new Error(
      'This JSON does not look like a Clash of Clans village export (missing buildings list).'
    );
  }

  if (
    expectedTag &&
    parsed.tag &&
    parsed.tag.toUpperCase() !== expectedTag.toUpperCase()
  ) {
    throw new Error(
      `This village export belongs to ${parsed.tag}, not ${expectedTag}.`
    );
  }

  const home = parseVillageSection(
    parsed.buildings,
    parsed.traps,
    'home',
    townHallLevel,
    targetMode
  );

  const builderBase = parseVillageSection(
    parsed.buildings2 || parsed.buildings,
    parsed.traps2 || parsed.traps,
    'builderBase',
    builderHallLevel || 1,
    targetMode
  );

  const rawTs = Number(parsed.timestamp);
  const timestampMs = rawTs
    ? rawTs < 1e12
      ? rawTs * 1000
      : rawTs
    : Date.now();

  const activeUpgrades = extractActiveUpgrades(parsed, timestampMs);

  return {
    tag: parsed.tag || expectedTag,
    timestamp: timestampMs,
    defenses: home.defenses,
    armyAndResources: home.armyAndResources,
    traps: home.traps,
    walls: home.walls,
    builderBase,
    activeUpgrades,
  };
}

function lookupLevelDuration(record, fromLevel, toLevel, isStructure) {
  if (!record?.levels?.length) return 0;
  const targetL = isStructure ? toLevel : fromLevel;
  const found = record.levels.find((entry) => entry.l === targetL);
  return Number(found?.t) || 0;
}

function makeActiveItem({
  id,
  name,
  itemKind,
  village,
  categoryLabel,
  fromLevel,
  toLevel,
  timerSeconds,
  timestampMs,
  totalDurationSeconds,
  iconLevel,
}) {
  const safeTimer = Math.max(0, Math.round(Number(timerSeconds) || 0));
  return {
    id,
    name,
    itemKind,
    village,
    categoryLabel,
    fromLevel,
    toLevel,
    level: iconLevel,
    timerSeconds: safeTimer,
    totalDurationSeconds: Math.max(safeTimer, Number(totalDurationSeconds) || 0),
    completesAt: timestampMs + safeTimer * 1000,
  };
}

function extractActiveUpgrades(parsed, timestampMs) {
  const homeBuilders = [];
  const homeLab = [];
  const homePets = [];
  const builderBuilders = [];
  const builderLab = [];

  let homeBuilderHuts = 0;

  for (const entry of parsed.buildings || []) {
    const idNum = Number(entry.data);
    if (idNum === 1000015 || idNum === 1000064) {
      homeBuilderHuts += Math.max(1, Number(entry.cnt) || 1);
    }

    const timer = Number(entry.timer) || 0;
    if (timer <= 0) continue;

    const record = upgradeData.buildings[String(entry.data)];
    const recVillage = record?.village === 'builderBase' ? 'builderBase' : 'home';
    const fromLevel = Number(entry.lvl) || 0;
    const toLevel = fromLevel + 1;
    const targetList = recVillage === 'builderBase' ? builderBuilders : homeBuilders;

    targetList.push(
      makeActiveItem({
        id: entry.data,
        name: record?.name || `Building #${entry.data}`,
        itemKind: 'building',
        village: recVillage,
        categoryLabel: record?.type || 'Building',
        fromLevel,
        toLevel,
        timerSeconds: timer,
        timestampMs,
        totalDurationSeconds: lookupLevelDuration(record, fromLevel, toLevel, true),
        iconLevel: Math.max(1, fromLevel || 1),
      })
    );
  }

  for (const entry of parsed.traps || []) {
    const timer = Number(entry.timer) || 0;
    if (timer <= 0) continue;
    const record = upgradeData.traps[String(entry.data)];
    const recVillage = record?.village === 'builderBase' ? 'builderBase' : 'home';
    const fromLevel = Number(entry.lvl) || 0;
    const toLevel = fromLevel + 1;
    const targetList = recVillage === 'builderBase' ? builderBuilders : homeBuilders;

    targetList.push(
      makeActiveItem({
        id: entry.data,
        name: record?.name || `Trap #${entry.data}`,
        itemKind: 'trap',
        village: recVillage,
        categoryLabel: 'Trap',
        fromLevel,
        toLevel,
        timerSeconds: timer,
        timestampMs,
        totalDurationSeconds: lookupLevelDuration(record, fromLevel, toLevel, true),
        iconLevel: Math.max(1, fromLevel || 1),
      })
    );
  }

  const collectHeroes = (list, defaultVillage) => {
    for (const entry of list || []) {
      const timer = Number(entry.timer) || 0;
      if (timer <= 0) continue;
      const meta = COC_HERO_IDS[Number(entry.data)];
      const name = entry.name || meta?.name || `Hero #${entry.data}`;
      const village = meta?.village || defaultVillage;
      const record = upgradeData.heroes[name];
      const fromLevel = Number(entry.lvl) || 0;
      const toLevel = fromLevel + 1;
      const targetList = village === 'builderBase' ? builderBuilders : homeBuilders;

      targetList.push(
        makeActiveItem({
          id: entry.data,
          name,
          itemKind: village === 'builderBase' ? 'builderHero' : 'hero',
          village,
          categoryLabel: 'Hero',
          fromLevel,
          toLevel,
          timerSeconds: timer,
          timestampMs,
          totalDurationSeconds: lookupLevelDuration(record, fromLevel, toLevel, false),
          iconLevel: Math.max(1, fromLevel || 1),
        })
      );
    }
  };

  collectHeroes(parsed.heroes, 'home');
  collectHeroes(parsed.heroes2, 'builderBase');

  const collectUnits = (list, defaultVillage) => {
    for (const entry of list || []) {
      const timer = Number(entry.timer) || 0;
      if (timer <= 0) continue;
      const meta = COC_TROOP_IDS[Number(entry.data)];
      const name = entry.name || meta?.name || `Troop #${entry.data}`;
      const village = meta?.village || defaultVillage;
      const record =
        upgradeData.troops[`${name}|${village}`] ||
        upgradeData.troops[`${name}|home`] ||
        upgradeData.troops[`${name}|builderBase`];
      const fromLevel = Number(entry.lvl) || 0;
      const toLevel = fromLevel + 1;
      const targetList = village === 'builderBase' ? builderLab : homeLab;

      targetList.push(
        makeActiveItem({
          id: entry.data,
          name,
          itemKind: 'troop',
          village,
          categoryLabel: meta?.roleLabel || 'Troop',
          fromLevel,
          toLevel,
          timerSeconds: timer,
          timestampMs,
          totalDurationSeconds: lookupLevelDuration(record, fromLevel, toLevel, false),
          iconLevel: Math.max(1, fromLevel || 1),
        })
      );
    }
  };

  collectUnits(parsed.units, 'home');
  collectUnits(parsed.siege_machines, 'home');
  collectUnits(parsed.units2, 'builderBase');

  for (const entry of parsed.spells || []) {
    const timer = Number(entry.timer) || 0;
    if (timer <= 0) continue;
    const name = entry.name || COC_SPELL_IDS[Number(entry.data)] || `Spell #${entry.data}`;
    const record = upgradeData.spells[name];
    const fromLevel = Number(entry.lvl) || 0;
    const toLevel = fromLevel + 1;

    homeLab.push(
      makeActiveItem({
        id: entry.data,
        name,
        itemKind: 'spell',
        village: 'home',
        categoryLabel: 'Spell',
        fromLevel,
        toLevel,
        timerSeconds: timer,
        timestampMs,
        totalDurationSeconds: lookupLevelDuration(record, fromLevel, toLevel, false),
        iconLevel: Math.max(1, fromLevel || 1),
      })
    );
  }

  for (const entry of parsed.pets || []) {
    const timer = Number(entry.timer) || 0;
    if (timer <= 0) continue;
    const name = entry.name || COC_PET_IDS[Number(entry.data)] || `Pet #${entry.data}`;
    const record = upgradeData.pets[name];
    const fromLevel = Number(entry.lvl) || 0;
    const toLevel = fromLevel + 1;

    homePets.push(
      makeActiveItem({
        id: entry.data,
        name,
        itemKind: 'pet',
        village: 'home',
        categoryLabel: 'Pet House',
        fromLevel,
        toLevel,
        timerSeconds: timer,
        timestampMs,
        totalDurationSeconds: lookupLevelDuration(record, fromLevel, toLevel, false),
        iconLevel: Math.max(1, fromLevel || 1),
      })
    );
  }

  for (const entry of parsed.buildings2 || []) {
    const timer = Number(entry.timer) || 0;
    if (timer <= 0) continue;
    const record = upgradeData.buildings[String(entry.data)];
    const fromLevel = Number(entry.lvl) || 0;
    const toLevel = fromLevel + 1;

    builderBuilders.push(
      makeActiveItem({
        id: entry.data,
        name: record?.name || `Builder Building #${entry.data}`,
        itemKind: 'building',
        village: 'builderBase',
        categoryLabel: record?.type || 'Builder Base',
        fromLevel,
        toLevel,
        timerSeconds: timer,
        timestampMs,
        totalDurationSeconds: lookupLevelDuration(record, fromLevel, toLevel, true),
        iconLevel: Math.max(1, fromLevel || 1),
      })
    );
  }

  for (const entry of parsed.traps2 || []) {
    const timer = Number(entry.timer) || 0;
    if (timer <= 0) continue;
    const record = upgradeData.traps[String(entry.data)];
    const fromLevel = Number(entry.lvl) || 0;
    const toLevel = fromLevel + 1;

    builderBuilders.push(
      makeActiveItem({
        id: entry.data,
        name: record?.name || `Builder Trap #${entry.data}`,
        itemKind: 'trap',
        village: 'builderBase',
        categoryLabel: 'Builder Trap',
        fromLevel,
        toLevel,
        timerSeconds: timer,
        timestampMs,
        totalDurationSeconds: lookupLevelDuration(record, fromLevel, toLevel, true),
        iconLevel: Math.max(1, fromLevel || 1),
      })
    );
  }

  const bySoonest = (a, b) => a.completesAt - b.completesAt;
  homeBuilders.sort(bySoonest);
  homeLab.sort(bySoonest);
  homePets.sort(bySoonest);
  builderBuilders.sort(bySoonest);
  builderLab.sort(bySoonest);

  return {
    homeBuilders,
    homeLab,
    homePets,
    builderBuilders,
    builderLab,
    totalHomeBuilders: homeBuilderHuts > 0 ? homeBuilderHuts : null,
  };
}

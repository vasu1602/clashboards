import { getStaticMaxLevelAtHall } from './upgradeLookup.js';

// Town Hall & Builder Hall max level tables for Clash of Clans units.
// For a given TH, we find the highest TH key <= player.townHallLevel.
// Results are clamped to [item.level, item.maxLevel] from the live CoC API
// so newly released Town Halls or balance updates never break the UI.

const HERO_MAX_BY_TH = {
  'Barbarian King': { 7: 10, 8: 20, 9: 30, 10: 40, 11: 50, 12: 65, 13: 75, 14: 85, 15: 90, 16: 95, 17: 100, 18: 110, 19: 115 },
  'Archer Queen': { 8: 10, 9: 30, 10: 40, 11: 50, 12: 65, 13: 75, 14: 85, 15: 90, 16: 95, 17: 100, 18: 110, 19: 115 },
  'Minion Prince': { 9: 10, 10: 20, 11: 30, 12: 40, 13: 50, 14: 60, 15: 70, 16: 80, 17: 90, 18: 95, 19: 100 },
  'Grand Warden': { 11: 20, 12: 40, 13: 50, 14: 60, 15: 65, 16: 70, 17: 75, 18: 85, 19: 90 },
  'Royal Champion': { 13: 25, 14: 30, 15: 35, 16: 40, 17: 45, 18: 55, 19: 60 },
};

const BUILDER_HERO_MAX_BY_BH = {
  'Battle Machine': { 5: 5, 6: 10, 7: 15, 8: 25, 9: 30, 10: 35 },
  'Battle Copter': { 8: 25, 9: 30, 10: 35 },
};

const BUILDER_TROOP_CAP_BY_BH = {
  2: 4,
  3: 6,
  4: 8,
  5: 10,
  6: 12,
  7: 14,
  8: 16,
  9: 18,
  10: 20,
};

// Blacksmith caps by TH: BS1(TH8)=9, BS2(TH9)=12, BS3(TH10)=12, BS4(TH11)=15,
// BS5(TH12)=15, BS6(TH13)=18, BS7(TH14)=21, BS8(TH15)=24, BS9(TH16+)=27.
const EQUIPMENT_COMMON_CAP_BY_TH = { 8: 9, 9: 12, 10: 12, 11: 15, 12: 15, 13: 18, 14: 18 };
const EQUIPMENT_EPIC_CAP_BY_TH = { 8: 9, 9: 12, 10: 12, 11: 15, 12: 15, 13: 18, 14: 21, 15: 24, 16: 27 };

const HOME_UNIT_MAX_BY_TH = {
  // Elixir Troops
  Barbarian: { 3: 2, 5: 3, 7: 4, 8: 5, 9: 6, 10: 7, 11: 8, 12: 9, 13: 9, 14: 10, 15: 11, 16: 12 },
  Archer: { 3: 2, 5: 3, 7: 4, 8: 5, 9: 6, 10: 7, 11: 8, 12: 9, 13: 9, 14: 10, 15: 11, 16: 12, 17: 13 },
  Giant: { 3: 2, 5: 3, 7: 4, 8: 5, 9: 6, 10: 7, 11: 8, 12: 9, 13: 10, 14: 10, 15: 11, 16: 12, 17: 13 },
  Goblin: { 3: 2, 5: 3, 7: 4, 8: 5, 9: 6, 10: 7, 11: 7, 12: 8, 13: 8, 14: 9 },
  'Wall Breaker': { 3: 2, 5: 3, 7: 4, 8: 5, 9: 5, 10: 6, 11: 7, 12: 8, 13: 9, 14: 10, 15: 11, 16: 12, 17: 13 },
  Balloon: { 4: 2, 6: 3, 7: 4, 8: 5, 9: 6, 10: 7, 11: 7, 12: 8, 13: 9, 14: 10, 15: 10, 16: 11, 17: 12 },
  Wizard: { 5: 2, 6: 3, 7: 4, 8: 5, 9: 6, 10: 7, 11: 8, 12: 9, 13: 10, 14: 10, 15: 11, 16: 12, 17: 13 },
  Healer: { 6: 1, 7: 2, 8: 3, 9: 4, 10: 4, 11: 5, 12: 5, 13: 6, 14: 7, 15: 8, 16: 9, 17: 10 },
  Dragon: { 7: 2, 8: 3, 9: 4, 10: 5, 11: 6, 12: 7, 13: 8, 14: 9, 15: 10, 16: 11, 17: 12 },
  'P.E.K.K.A': { 8: 3, 9: 4, 10: 6, 11: 7, 12: 8, 13: 9, 14: 9, 15: 10, 16: 11, 17: 12 },
  'Baby Dragon': { 9: 2, 10: 4, 11: 5, 12: 6, 13: 7, 14: 8, 15: 9, 16: 10, 17: 11 },
  Miner: { 10: 3, 11: 5, 12: 6, 13: 7, 14: 8, 15: 9, 16: 10, 17: 11 },
  'Electro Dragon': { 11: 2, 12: 3, 13: 4, 14: 5, 15: 6, 16: 7, 17: 8 },
  Yeti: { 12: 2, 13: 3, 14: 4, 15: 5, 16: 6 },
  'Dragon Rider': { 13: 2, 14: 3, 15: 3, 16: 4, 17: 5 },
  'Electro Titan': { 14: 2, 15: 3, 16: 4 },
  'Root Rider': { 15: 2, 16: 3, 17: 4 },
  Thrower: { 16: 2, 17: 3 },

  // Dark Elixir Troops
  Minion: { 7: 2, 8: 4, 9: 5, 10: 6, 11: 7, 12: 8, 13: 9, 14: 10, 15: 11, 16: 12, 17: 13 },
  'Hog Rider': { 7: 2, 8: 4, 9: 5, 10: 6, 11: 7, 12: 9, 13: 10, 14: 11, 15: 12, 16: 13, 17: 14 },
  Valkyrie: { 8: 2, 9: 4, 10: 5, 11: 6, 12: 7, 13: 8, 14: 9, 15: 10, 16: 11 },
  Golem: { 8: 2, 9: 4, 10: 5, 11: 7, 12: 9, 13: 10, 14: 11, 15: 12, 16: 13, 17: 14 },
  Witch: { 9: 2, 10: 3, 11: 4, 12: 5, 13: 5, 14: 6, 15: 6, 16: 7 },
  'Lava Hound': { 9: 2, 10: 3, 11: 4, 12: 5, 13: 6, 14: 6, 15: 7 },
  Bowler: { 10: 2, 11: 3, 12: 4, 13: 5, 14: 6, 15: 7, 16: 8, 17: 9 },
  'Ice Golem': { 11: 3, 12: 5, 13: 5, 14: 6, 15: 7, 16: 8 },
  Headhunter: { 12: 2, 13: 3, 14: 3, 15: 3, 16: 4 },
  'Apprentice Warden': { 13: 2, 14: 3, 15: 4 },
  Druid: { 14: 2, 15: 3, 16: 4, 17: 5 },

  // Siege Machines
  'Wall Wrecker': { 12: 3, 13: 4, 14: 4, 15: 5, 16: 5, 17: 6 },
  'Battle Blimp': { 12: 3, 13: 4, 14: 4, 15: 5, 16: 5, 17: 6 },
  'Stone Slammer': { 12: 3, 13: 4, 14: 4, 15: 5, 16: 5, 17: 6 },
  'Siege Barracks': { 13: 3, 14: 4, 15: 5, 16: 5, 17: 6 },
  'Log Launcher': { 13: 3, 14: 4, 15: 5, 16: 5, 17: 6 },
  'Flame Flinger': { 14: 3, 15: 4, 16: 5, 17: 6 },
  'Battle Drill': { 15: 3, 16: 4, 17: 5, 18: 6 },
  'Troop Launcher': { 16: 3, 17: 4 },

  // Hero Pets
  'L.A.S.S.I': { 14: 10, 15: 15 },
  'Electro Owl': { 14: 10, 15: 10, 16: 15 },
  'Mighty Yak': { 14: 10, 15: 15 },
  Unicorn: { 14: 10 },
  Frosty: { 15: 10 },
  Diggy: { 15: 10 },
  'Poison Lizard': { 15: 10 },
  Phoenix: { 15: 10 },
  'Spirit Fox': { 16: 10 },
  'Angry Jelly': { 16: 10 },
  Sneezy: { 17: 10 },

  // Elixir Spells
  'Lightning Spell': { 5: 4, 7: 4, 8: 5, 9: 6, 10: 7, 11: 8, 12: 9, 13: 9, 14: 10, 15: 11, 16: 11, 17: 12 },
  'Healing Spell': { 6: 3, 7: 4, 8: 5, 9: 6, 10: 7, 11: 7, 12: 8, 13: 8, 14: 9, 15: 10, 16: 10, 17: 11 },
  'Rage Spell': { 7: 4, 8: 5, 9: 5, 10: 5, 11: 5, 12: 6, 13: 6, 14: 6, 15: 6 },
  'Jump Spell': { 9: 2, 10: 3, 11: 3, 12: 3, 13: 4, 14: 4, 15: 5 },
  'Freeze Spell': { 9: 2, 10: 5, 11: 6, 12: 7, 13: 7, 14: 7, 15: 7 },
  'Clone Spell': { 10: 3, 11: 4, 12: 5, 13: 6, 14: 7, 15: 8 },
  'Invisibility Spell': { 11: 2, 12: 3, 13: 4, 14: 4 },
  'Recall Spell': { 13: 2, 14: 3, 15: 4, 16: 5, 17: 6 },
  'Revive Spell': { 15: 2, 16: 3, 17: 4 },

  // Dark Spells
  'Poison Spell': { 8: 2, 9: 3, 10: 4, 11: 5, 12: 6, 13: 7, 14: 8, 15: 9, 16: 10, 17: 11 },
  'Earthquake Spell': { 8: 2, 9: 3, 10: 4, 11: 5, 12: 5, 13: 5, 14: 5 },
  'Haste Spell': { 9: 2, 10: 4, 11: 5, 12: 5, 13: 5, 14: 5, 15: 6 },
  'Skeleton Spell': { 9: 1, 10: 3, 11: 4, 12: 5, 13: 7, 14: 7, 15: 8 },
  'Bat Spell': { 10: 3, 11: 4, 12: 5, 13: 5, 14: 6, 15: 6, 16: 7 },
  'Overgrowth Spell': { 12: 2, 14: 2, 15: 3, 16: 4 },
};

function lookupCapAtHall(table, hallLevel) {
  if (!table || !hallLevel) return null;
  const keys = Object.keys(table)
    .map(Number)
    .sort((a, b) => a - b);

  let matchedCap = null;
  for (const k of keys) {
    if (k <= hallLevel) {
      matchedCap = table[k];
    }
  }
  return matchedCap;
}

/**
 * Resolve the effective max level for an item at the player's current Town Hall
 * (or Builder Hall for builderBase units).
 * When `targetMode === 'global'`, returns the raw API maxLevel.
 */
export function getTownHallMaxLevel(
  item,
  categoryType,
  townHallLevel,
  builderHallLevel,
  targetMode = 'th'
) {
  const apiMax = Number(item.maxLevel) || Number(item.level) || 1;
  const currentLvl = Number(item.level) || 0;

  if (targetMode === 'global') {
    return apiMax;
  }

  const targetHall =
    categoryType === 'builderHero' || categoryType === 'builderTroop'
      ? builderHallLevel
      : townHallLevel;

  // Prefer extracted ClashKing static data TH requirement when available
  const itemKindMap = {
    hero: 'hero',
    builderHero: 'builderHero',
    equipment: 'equipment',
    homeTroop: 'troop',
    builderTroop: 'troop',
    spell: 'spell',
  };
  const staticCap = getStaticMaxLevelAtHall(
    { ...item, itemKind: item.itemKind || itemKindMap[categoryType] },
    targetHall
  );
  if (staticCap != null) {
    return Math.max(currentLvl, Math.min(staticCap, apiMax));
  }

  let cap = null;

  if (categoryType === 'builderHero') {
    cap = lookupCapAtHall(BUILDER_HERO_MAX_BY_BH[item.name], builderHallLevel);
  } else if (categoryType === 'builderTroop') {
    cap = lookupCapAtHall(BUILDER_TROOP_CAP_BY_BH, builderHallLevel);
  } else if (categoryType === 'hero') {
    cap = lookupCapAtHall(HERO_MAX_BY_TH[item.name], townHallLevel);
  } else if (categoryType === 'equipment') {
    const table =
      item.rarity === 'Epic' ? EQUIPMENT_EPIC_CAP_BY_TH : EQUIPMENT_COMMON_CAP_BY_TH;
    cap = lookupCapAtHall(table, townHallLevel);
  } else {
    cap = lookupCapAtHall(HOME_UNIT_MAX_BY_TH[item.name], townHallLevel);
  }

  if (cap == null) {
    return apiMax;
  }

  // Never go below player's actual current level or above API's global max
  return Math.max(currentLvl, Math.min(cap, apiMax));
}

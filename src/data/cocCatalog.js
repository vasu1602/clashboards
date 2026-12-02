import { getTownHallMaxLevel } from './thMaxLevels.js';
import { getEquipmentRarity } from './upgradeLookup.js';

const SIEGE_MACHINES = new Set([
  'Wall Wrecker',
  'Battle Blimp',
  'Stone Slammer',
  'Siege Barracks',
  'Log Launcher',
  'Flame Flinger',
  'Battle Drill',
  'Troop Launcher',
]);

const HERO_PETS = new Set([
  'L.A.S.S.I',
  'Electro Owl',
  'Mighty Yak',
  'Unicorn',
  'Frosty',
  'Diggy',
  'Poison Lizard',
  'Phoenix',
  'Spirit Fox',
  'Angry Jelly',
  'Sneezy',
]);

const DARK_ELIXIR_TROOPS = new Set([
  'Minion',
  'Hog Rider',
  'Valkyrie',
  'Golem',
  'Witch',
  'Lava Hound',
  'Bowler',
  'Ice Golem',
  'Headhunter',
  'Apprentice Warden',
  'Druid',
]);

const DARK_SPELLS = new Set([
  'Poison Spell',
  'Earthquake Spell',
  'Haste Spell',
  'Skeleton Spell',
  'Bat Spell',
  'Overgrowth Spell',
]);

const EPIC_EQUIPMENT = new Set([
  'Giant Gauntlet',
  'Spiky Ball',
  'Frozen Arrow',
  'Magic Mirror',
  'Fireball',
  'Rocket Spear',
  'Lavaloon Puppet',
  'Electro Boots',
  'Snake Bracelet',
  'Action Figure',
]);

const SUPER_TROOPS = new Set([
  'Super Barbarian',
  'Super Archer',
  'Super Wall Breaker',
  'Super Giant',
  'Sneaky Goblin',
  'Super Miner',
  'Rocket Balloon',
  'Inferno Dragon',
  'Super Valkyrie',
  'Super Witch',
  'Ice Hound',
  'Super Bowler',
  'Super Dragon',
  'Super Wizard',
  'Super Minion',
  'Super Hog Rider',
  'Super Yeti',
]);

function isSuperTroop(name) {
  return SUPER_TROOPS.has(name) || /^Super\s+/i.test(name || '');
}

export function formatRole(role) {
  switch (role) {
    case 'leader':
      return 'Leader';
    case 'coLeader':
      return 'Co-Leader';
    case 'admin':
      return 'Elder';
    case 'member':
      return 'Member';
    default:
      return role || 'Member';
  }
}

export function formatNumber(value) {
  if (value == null) return '0';
  return Number(value).toLocaleString();
}

export function formatCompact(value) {
  if (value == null) return '0';
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(2)}B`;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return String(value);
}

export function categorizePlayerUnits(player, targetMode = 'th') {
  const th = Number(player.townHallLevel) || 1;
  const bh = Number(player.builderHallLevel) || 1;

  const withEffectiveMax = (item, categoryType, itemKind) => ({
    ...item,
    itemKind,
    apiMaxLevel: item.maxLevel,
    maxLevel: getTownHallMaxLevel(item, categoryType, th, bh, targetMode),
  });

  const heroesHome = (player.heroes || [])
    .filter((h) => h.village !== 'builderBase')
    .map((h) => withEffectiveMax(h, 'hero', 'hero'));

  const heroesBuilder = (player.heroes || [])
    .filter((h) => h.village === 'builderBase')
    .map((h) => withEffectiveMax(h, 'builderHero', 'builderHero'));

  const heroEquipment = (player.heroEquipment || []).map((eq) => {
    const staticRarity = getEquipmentRarity(eq.name);
    const withRarity = {
      ...eq,
      rarity: staticRarity || (EPIC_EQUIPMENT.has(eq.name) ? 'Epic' : 'Common'),
    };
    return withEffectiveMax(withRarity, 'equipment', 'equipment');
  });

  const homeTroops = (player.troops || [])
    .filter((t) => t.village !== 'builderBase' && !isSuperTroop(t.name))
    .map((t) =>
      withEffectiveMax(t, 'homeTroop', HERO_PETS.has(t.name) ? 'pet' : 'troop')
    );

  const builderTroops = (player.troops || [])
    .filter((t) => t.village === 'builderBase')
    .map((t) => withEffectiveMax(t, 'builderTroop', 'troop'));

  const elixirTroops = [];
  const darkTroops = [];
  const siegeMachines = [];
  const pets = [];

  for (const troop of homeTroops) {
    if (HERO_PETS.has(troop.name)) {
      pets.push(troop);
    } else if (SIEGE_MACHINES.has(troop.name)) {
      siegeMachines.push(troop);
    } else if (DARK_ELIXIR_TROOPS.has(troop.name)) {
      darkTroops.push(troop);
    } else {
      elixirTroops.push(troop);
    }
  }

  const allSpells = (player.spells || [])
    .filter((s) => s.village !== 'builderBase')
    .map((s) => withEffectiveMax(s, 'spell', 'spell'));
  const elixirSpells = allSpells.filter((s) => !DARK_SPELLS.has(s.name));
  const darkSpells = allSpells.filter((s) => DARK_SPELLS.has(s.name));

  return {
    heroesHome,
    heroesBuilder,
    heroEquipment,
    elixirTroops,
    darkTroops,
    siegeMachines,
    pets,
    builderTroops,
    elixirSpells,
    darkSpells,
    achievements: player.achievements || [],
  };
}

export function calcGroupProgress(items) {
  if (!items || items.length === 0) {
    return { current: 0, max: 0, percent: 0, maxedCount: 0, totalCount: 0 };
  }
  let current = 0;
  let max = 0;
  let maxedCount = 0;

  for (const item of items) {
    const lvl = Number(item.level) || 0;
    const maxLvl = Number(item.maxLevel) || lvl || 1;
    current += lvl;
    max += maxLvl;
    if (lvl >= maxLvl) maxedCount += 1;
  }

  const percent = max > 0 ? Math.round((current / max) * 100) : 0;
  return {
    current,
    max,
    percent,
    maxedCount,
    totalCount: items.length,
  };
}

export function calcOverallHomeProgress(categories) {
  const homeItems = [
    ...categories.heroesHome,
    ...categories.heroEquipment,
    ...categories.elixirTroops,
    ...categories.darkTroops,
    ...categories.siegeMachines,
    ...categories.pets,
    ...categories.elixirSpells,
    ...categories.darkSpells,
  ];
  return calcGroupProgress(homeItems);
}

/**
 * Automatically inspect a verified player's base and compute every item
 * that is still pending to reach max level, grouped by category.
 */
export function analyzePendingUpgrades(categories) {
  const groupDefs = [
    { key: 'heroesHome', title: 'Home Heroes', items: categories.heroesHome, fillClass: 'fill-gold', village: 'home' },
    { key: 'heroEquipment', title: 'Hero Equipment', items: categories.heroEquipment, fillClass: 'fill-sky', village: 'home' },
    { key: 'elixirTroops', title: 'Elixir Troops', items: categories.elixirTroops, fillClass: 'fill-elixir', village: 'home' },
    { key: 'darkTroops', title: 'Dark Elixir Troops', items: categories.darkTroops, fillClass: 'fill-dark', village: 'home' },
    { key: 'siegeMachines', title: 'Siege Machines', items: categories.siegeMachines, fillClass: 'fill-gold', village: 'home' },
    { key: 'pets', title: 'Hero Pets', items: categories.pets, fillClass: 'fill-emerald', village: 'home' },
    { key: 'elixirSpells', title: 'Elixir Spells', items: categories.elixirSpells, fillClass: 'fill-elixir', village: 'home' },
    { key: 'darkSpells', title: 'Dark Spells', items: categories.darkSpells, fillClass: 'fill-dark', village: 'home' },
    {
      key: 'builderBase',
      title: 'Builder Base Units',
      items: [...categories.heroesBuilder, ...categories.builderTroops],
      fillClass: 'fill-sky',
      village: 'builderBase',
    },
  ];

  const categoryStats = [];
  const allPendingItems = [];
  const allMaxedItems = [];

  let homePendingCount = 0;
  let homeTotalCount = 0;
  let homeLevelsRemaining = 0;
  let totalLevelsRemaining = 0;
  let totalCurrentLevels = 0;
  let totalMaxLevels = 0;

  for (const def of groupDefs) {
    const stats = calcGroupProgress(def.items);
    const pendingItems = (def.items || [])
      .filter((item) => (Number(item.level) || 0) < (Number(item.maxLevel) || 0))
      .map((item) => ({
        ...item,
        category: def.title,
        fillClass: def.fillClass,
        remainingLevels: (Number(item.maxLevel) || 0) - (Number(item.level) || 0),
      }))
      .sort((a, b) => a.remainingLevels - b.remainingLevels);

    const maxedItems = (def.items || [])
      .filter((item) => (Number(item.level) || 0) >= (Number(item.maxLevel) || 1))
      .map((item) => ({
        ...item,
        category: def.title,
        fillClass: def.fillClass,
      }));

    const levelsRemaining = Math.max(0, stats.max - stats.current);
    totalLevelsRemaining += levelsRemaining;
    totalCurrentLevels += stats.current;
    totalMaxLevels += stats.max;

    if (def.village === 'home') {
      homePendingCount += pendingItems.length;
      homeTotalCount += stats.totalCount;
      homeLevelsRemaining += levelsRemaining;
    }

    allPendingItems.push(...pendingItems);
    allMaxedItems.push(...maxedItems);

    categoryStats.push({
      key: def.key,
      title: def.title,
      village: def.village,
      fillClass: def.fillClass,
      pendingCount: pendingItems.length,
      maxedCount: stats.maxedCount,
      totalCount: stats.totalCount,
      levelsRemaining,
      percent: stats.percent,
      pendingItems,
    });
  }

  const totalCount = allPendingItems.length + allMaxedItems.length;
  const overallPercent =
    totalMaxLevels > 0 ? Math.round((totalCurrentLevels / totalMaxLevels) * 100) : 0;

  return {
    pendingCount: allPendingItems.length,
    maxedCount: allMaxedItems.length,
    totalCount,
    totalLevelsRemaining,
    overallPercent,
    homePendingCount,
    homeTotalCount,
    homeLevelsRemaining,
    allPendingItems,
    allMaxedItems,
    categoryStats,
  };
}

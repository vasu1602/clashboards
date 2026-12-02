import upgradeData from './upgradeData.js';

export function getUpgradeRecord(item) {
  if (!item) return null;

  if (item.itemKind === 'building') {
    if (item.id && upgradeData.buildings[String(item.id)]) {
      return upgradeData.buildings[String(item.id)];
    }
    return (
      Object.values(upgradeData.buildings).find(
        (b) => b.name === item.name && b.village === (item.village || 'home')
      ) || null
    );
  }

  if (item.itemKind === 'trap') {
    if (item.id && upgradeData.traps[String(item.id)]) {
      return upgradeData.traps[String(item.id)];
    }
    return (
      Object.values(upgradeData.traps).find(
        (t) => t.name === item.name && t.village === (item.village || 'home')
      ) || null
    );
  }

  if (!item.name) return null;

  if (item.itemKind === 'equipment') {
    return upgradeData.equipment[item.name] || null;
  }
  if (item.itemKind === 'hero' || item.itemKind === 'builderHero') {
    return upgradeData.heroes[item.name] || null;
  }
  if (item.itemKind === 'pet') {
    return upgradeData.pets[item.name] || null;
  }
  if (item.itemKind === 'spell') {
    return upgradeData.spells[item.name] || null;
  }

  const village = item.village === 'builderBase' ? 'builderBase' : 'home';
  return (
    upgradeData.troops[`${item.name}|${village}`] ||
    upgradeData.troops[`${item.name}|home`] ||
    upgradeData.troops[`${item.name}|builderBase`] ||
    null
  );
}

export function getEquipmentRarity(name) {
  return upgradeData.equipment[name]?.rarity || null;
}

export function getStaticMaxLevelAtHall(item, hallLevel) {
  const record = getUpgradeRecord(item);
  if (!record?.levels?.length || !hallLevel) return null;

  let maxAllowed = null;
  for (const entry of record.levels) {
    if (entry.th <= hallLevel) {
      maxAllowed = entry.l;
    }
  }
  return maxAllowed;
}

export function formatDuration(seconds) {
  const total = Math.round(Number(seconds) || 0);
  if (total <= 0) return 'Instant';

  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);

  const parts = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (days === 0 && minutes > 0) parts.push(`${minutes}m`);
  return parts.join(' ') || 'Instant';
}

function applyGoldPass(value, goldPassPercent) {
  const pct = Number(goldPassPercent) || 0;
  if (pct <= 0) return value;
  return Math.round(value * (1 - pct / 100));
}

/**
 * Compute remaining upgrade steps, resource totals, and upgrade duration
 * from `item.level` up to `item.maxLevel`.
 */
export function getRemainingUpgradeDetails(item, goldPassPercent = 0) {
  const currentLevel = Number(item.level) || 0;
  const targetLevel = Number(item.maxLevel) || currentLevel;
  const record = getUpgradeRecord(item);
  const isEquipment = item.itemKind === 'equipment';
  const isStructure = item.itemKind === 'building' || item.itemKind === 'trap';

  if (!record || currentLevel >= targetLevel) {
    return {
      isEquipment,
      resource: record?.res || '',
      hasData: Boolean(record),
      steps: [],
      totalCost: 0,
      totalTimeSeconds: 0,
      totalShiny: 0,
      totalGlowy: 0,
      totalStarry: 0,
    };
  }

  const levelMap = new Map(record.levels.map((entry) => [entry.l, entry]));
  const steps = [];
  let totalCost = 0;
  let totalTimeSeconds = 0;
  let totalShiny = 0;
  let totalGlowy = 0;
  let totalStarry = 0;
  const countMultiplier = Number(item.count) || 1;

  if (isStructure) {
    // Buildings & traps store build cost/time on the target level entry (l === toLevel)
    for (let toLvl = currentLevel + 1; toLvl <= targetLevel; toLvl += 1) {
      const entry = levelMap.get(toLvl);
      const cost = applyGoldPass((entry?.c || 0) * countMultiplier, goldPassPercent);
      const timeSeconds = applyGoldPass(
        (entry?.t || 0) * countMultiplier,
        goldPassPercent
      );
      totalCost += cost;
      totalTimeSeconds += timeSeconds;
      steps.push({
        fromLevel: toLvl - 1,
        toLevel: toLvl,
        cost,
        timeSeconds,
        missing: !entry,
      });
    }
  } else {
    for (let lvl = currentLevel; lvl < targetLevel; lvl += 1) {
      const entry = levelMap.get(lvl);
      if (isEquipment) {
        // Equipment ores are not discounted by Gold Pass
        const shiny = entry?.s || 0;
        const glowy = entry?.g || 0;
        const starry = entry?.st || 0;
        totalShiny += shiny;
        totalGlowy += glowy;
        totalStarry += starry;
        steps.push({
          fromLevel: lvl,
          toLevel: lvl + 1,
          shiny,
          glowy,
          starry,
          timeSeconds: 0,
          missing: !entry,
        });
      } else {
        const cost = applyGoldPass(entry?.c || 0, goldPassPercent);
        const timeSeconds = applyGoldPass(entry?.t || 0, goldPassPercent);
        totalCost += cost;
        totalTimeSeconds += timeSeconds;
        steps.push({
          fromLevel: lvl,
          toLevel: lvl + 1,
          cost,
          timeSeconds,
          missing: !entry,
        });
      }
    }
  }

  return {
    isEquipment,
    resource: record.res || 'Elixir',
    hasData: true,
    steps,
    totalCost,
    totalTimeSeconds,
    totalShiny,
    totalGlowy,
    totalStarry,
  };
}

/**
 * Compute overall time-based upgrade progress and Hero's Journey stats
 * across all unlocked items for the selected TH/Global target.
 */
export function getAccountTimeAndHeroSummary(
  categories,
  goldPassPercent = 0,
  villageData = null
) {
  const timedItems = [
    ...categories.heroesHome,
    ...categories.elixirTroops,
    ...categories.darkTroops,
    ...categories.siegeMachines,
    ...categories.pets,
    ...categories.elixirSpells,
    ...categories.darkSpells,
    ...categories.heroesBuilder,
    ...categories.builderTroops,
  ];

  let completedTimeSeconds = 0;
  let totalTimeSeconds = 0;

  for (const item of timedItems) {
    const record = getUpgradeRecord(item);
    if (!record?.levels?.length) continue;

    const currentLevel = Number(item.level) || 0;
    const maxLevel = Number(item.maxLevel) || currentLevel;

    for (const entry of record.levels) {
      if (entry.l >= maxLevel) break;
      const t = applyGoldPass(Number(entry.t) || 0, goldPassPercent);
      totalTimeSeconds += t;
      if (entry.l < currentLevel) {
        completedTimeSeconds += t;
      }
    }
  }

  if (villageData) {
    const structures = [
      ...(villageData.defenses || []),
      ...(villageData.armyAndResources || []),
      ...(villageData.traps || []),
      ...(villageData.builderBase?.defenses || []),
      ...(villageData.builderBase?.armyAndResources || []),
      ...(villageData.builderBase?.traps || []),
    ];
    for (const st of structures) {
      const record = getUpgradeRecord(st);
      if (!record?.levels?.length) continue;
      const currentLevel = Number(st.level) || 0;
      const maxLevel = Number(st.maxLevel) || currentLevel;

      for (const entry of record.levels) {
        if (entry.l > maxLevel) break;
        const t = applyGoldPass(Number(entry.t) || 0, goldPassPercent);
        totalTimeSeconds += t;
        if (entry.l <= currentLevel) {
          completedTimeSeconds += t;
        }
      }
    }
  }

  const remainingTimeSeconds = Math.max(0, totalTimeSeconds - completedTimeSeconds);
  const timePercent =
    totalTimeSeconds > 0
      ? Number(((completedTimeSeconds / totalTimeSeconds) * 100).toFixed(2))
      : 100;

  // Hero's Journey (Home Heroes)
  let heroCurrentLevels = 0;
  let heroMaxLevels = 0;
  let nextHeroUpgrade = null;

  for (const hero of categories.heroesHome || []) {
    const lvl = Number(hero.level) || 0;
    const maxLvl = Number(hero.maxLevel) || lvl;
    heroCurrentLevels += lvl;
    heroMaxLevels += maxLvl;

    if (lvl < maxLvl) {
      const record = getUpgradeRecord(hero);
      const entry = record?.levels?.find((e) => e.l === lvl);
      if (entry) {
        const candidate = {
          heroName: hero.name,
          nextLevel: lvl + 1,
          cost: applyGoldPass(entry.c || 0, goldPassPercent),
          resource: record.res || 'Dark Elixir',
          timeSeconds: applyGoldPass(entry.t || 0, goldPassPercent),
        };
        if (!nextHeroUpgrade || candidate.cost < nextHeroUpgrade.cost) {
          nextHeroUpgrade = candidate;
        }
      }
    }
  }

  return {
    completedTimeSeconds,
    totalTimeSeconds,
    remainingTimeSeconds,
    timePercent,
    heroCurrentLevels,
    heroMaxLevels,
    heroLevelsRemaining: Math.max(0, heroMaxLevels - heroCurrentLevels),
    nextHeroUpgrade,
  };
}

/**
 * Aggregate total remaining resources, ores, and queue times across all pending upgrades.
 */
export function getTotalRemainingPlanner(
  categories,
  goldPassPercent = 0,
  builderCount = 5,
  villageData = null
) {
  const totals = {
    Elixir: 0,
    'Dark Elixir': 0,
    Gold: 0,
    'Builder Elixir': 0,
    'Builder Gold': 0,
    shinyOre: 0,
    glowyOre: 0,
    starryOre: 0,
    builderQueueSeconds: 0,
    labQueueSeconds: 0,
    petQueueSeconds: 0,
    builderBaseQueueSeconds: 0,
  };

  const addItem = (item, queueKey) => {
    const details = getRemainingUpgradeDetails(item, goldPassPercent);
    if (!details.hasData) return;

    if (details.isEquipment) {
      totals.shinyOre += details.totalShiny;
      totals.glowyOre += details.totalGlowy;
      totals.starryOre += details.totalStarry;
      return;
    }

    if (details.totalCost > 0 && totals[details.resource] != null) {
      totals[details.resource] += details.totalCost;
    }
    if (queueKey && details.totalTimeSeconds > 0) {
      totals[queueKey] += details.totalTimeSeconds;
    }
  };

  for (const h of categories.heroesHome || []) addItem(h, 'builderQueueSeconds');
  for (const p of categories.pets || []) addItem(p, 'petQueueSeconds');
  for (const e of categories.heroEquipment || []) addItem(e, null);
  for (const t of [
    ...(categories.elixirTroops || []),
    ...(categories.darkTroops || []),
    ...(categories.siegeMachines || []),
    ...(categories.elixirSpells || []),
    ...(categories.darkSpells || []),
  ]) {
    addItem(t, 'labQueueSeconds');
  }
  for (const b of [
    ...(categories.heroesBuilder || []),
    ...(categories.builderTroops || []),
  ]) {
    addItem(b, 'builderBaseQueueSeconds');
  }

  if (villageData) {
    for (const st of [
      ...(villageData.defenses || []),
      ...(villageData.armyAndResources || []),
      ...(villageData.traps || []),
      ...(villageData.walls || []),
    ]) {
      addItem(st, 'builderQueueSeconds');
    }
    for (const bbSt of [
      ...(villageData.builderBase?.defenses || []),
      ...(villageData.builderBase?.armyAndResources || []),
      ...(villageData.builderBase?.traps || []),
      ...(villageData.builderBase?.walls || []),
    ]) {
      addItem(bbSt, 'builderBaseQueueSeconds');
    }
  }

  const safeBuilders = Math.max(1, Number(builderCount) || 5);
  return {
    ...totals,
    calendarBuilderSeconds: Math.ceil(totals.builderQueueSeconds / safeBuilders),
  };
}

function summarizeGroupTimeAndLevels(items, includeStructures = false) {
  let completedTimeSeconds = 0;
  let totalTimeSeconds = 0;
  let currentLevels = 0;
  let maxLevels = 0;

  for (const item of items || []) {
    const lvl = Number(item.level) || 0;
    const maxLvl = Number(item.maxLevel) || lvl;
    const mult = Number(item.count) || 1;
    currentLevels += lvl * mult;
    maxLevels += maxLvl * mult;

    const record = getUpgradeRecord(item);
    if (!record?.levels?.length || item.itemKind === 'equipment') continue;

    const isStructure =
      includeStructures ||
      item.itemKind === 'building' ||
      item.itemKind === 'trap';

    for (const entry of record.levels) {
      if (isStructure) {
        if (entry.l > maxLvl) break;
        const t = (Number(entry.t) || 0) * mult;
        totalTimeSeconds += t;
        if (entry.l <= lvl) completedTimeSeconds += t;
      } else {
        if (entry.l >= maxLvl) break;
        const t = Number(entry.t) || 0;
        totalTimeSeconds += t;
        if (entry.l < lvl) completedTimeSeconds += t;
      }
    }
  }

  const timePercent =
    totalTimeSeconds > 0
      ? Number(((completedTimeSeconds / totalTimeSeconds) * 100).toFixed(2))
      : maxLevels > 0
        ? Number(((currentLevels / maxLevels) * 100).toFixed(2))
        : 100;

  const levelPercent =
    maxLevels > 0 ? Number(((currentLevels / maxLevels) * 100).toFixed(2)) : 100;

  return {
    completedTimeSeconds,
    totalTimeSeconds,
    timePercent,
    currentLevels,
    maxLevels,
    levelPercent,
  };
}

/**
 * Compute per-category progress (by upgrade time and by level counts)
 * for the "Progress at Town Hall X" section.
 */
export function getCategoryProgressBreakdown(
  categories,
  builderHallLevel = 1,
  villageData = null
) {
  const troopsItems = [
    ...(categories.elixirTroops || []),
    ...(categories.darkTroops || []),
    ...(categories.siegeMachines || []),
  ];
  const heroesItems = [...(categories.heroesHome || [])];
  const petsItems = [...(categories.pets || [])];
  const spellsItems = [
    ...(categories.elixirSpells || []),
    ...(categories.darkSpells || []),
  ];
  const equipmentItems = [...(categories.heroEquipment || [])];
  const builderItems = [
    ...(categories.heroesBuilder || []),
    ...(categories.builderTroops || []),
    ...(villageData?.builderBase?.defenses || []),
    ...(villageData?.builderBase?.armyAndResources || []),
    ...(villageData?.builderBase?.traps || []),
  ];

  const rows = [
    {
      key: 'troops',
      title: 'Troops',
      iconUrl: 'https://assets.clashk.ing/troops/barbarian/icon.webp',
      supportsTime: true,
      ...summarizeGroupTimeAndLevels(troopsItems),
    },
    {
      key: 'heroes',
      title: 'Heroes',
      iconUrl: 'https://assets.clashk.ing/heroes/barbarian_king/icon.webp',
      supportsTime: true,
      ...summarizeGroupTimeAndLevels(heroesItems),
    },
    {
      key: 'pets',
      title: 'Pets',
      iconUrl: 'https://assets.clashk.ing/buildings/home-village/pet_house/level_1.webp',
      supportsTime: true,
      ...summarizeGroupTimeAndLevels(petsItems),
    },
    {
      key: 'spells',
      title: 'Spells',
      iconUrl: 'https://assets.clashk.ing/spells/lightning_spell.webp',
      supportsTime: true,
      ...summarizeGroupTimeAndLevels(spellsItems),
    },
    {
      key: 'equipment',
      title: 'Hero Equipment',
      iconUrl: 'https://assets.clashk.ing/equipment/giant_gauntlet.webp',
      supportsTime: false,
      ...summarizeGroupTimeAndLevels(equipmentItems),
    },
    {
      key: 'builderBase',
      title: 'Builder Base',
      iconUrl: `https://assets.clashk.ing/buildings/builder-base/builder_hall/level_${Math.max(1, Number(builderHallLevel) || 1)}.webp`,
      supportsTime: true,
      subtitlePrefix: `Builder Hall ${builderHallLevel || 1}`,
      ...summarizeGroupTimeAndLevels(builderItems, true),
    },
  ];

  if (villageData) {
    const homeBuildings = [
      ...(villageData.defenses || []),
      ...(villageData.armyAndResources || []),
      ...(villageData.traps || []),
    ];
    if (homeBuildings.length > 0) {
      rows.push({
        key: 'buildings',
        title: 'Buildings & Traps',
        iconUrl: 'https://assets.clashk.ing/buildings/home-village/cannon/level_1.webp',
        supportsTime: true,
        ...summarizeGroupTimeAndLevels(homeBuildings, true),
      });
    }
    if (villageData.walls?.length > 0) {
      rows.push({
        key: 'walls',
        title: 'Walls',
        iconUrl: 'https://assets.clashk.ing/buildings/home-village/wall/level_1.webp',
        supportsTime: false,
        ...summarizeGroupTimeAndLevels(villageData.walls, true),
      });
    }
  }

  return rows;
}

/**
 * Group identical structures (e.g. multiple Cannons, Archer Towers, Traps, or Walls)
 * by building type and bucket their copies by current level, computing step-by-step
 * upgrade costs, times, and remaining totals per level bucket and overall group.
 */
export function groupStructuresByName(items, goldPassPercent = 0) {
  if (!items || items.length === 0) return [];

  const groupMap = new Map();

  for (const item of items) {
    const key = `${item.village || 'home'}:${item.id || item.name}`;
    let group = groupMap.get(key);
    if (!group) {
      group = {
        key,
        id: item.id,
        name: item.name,
        itemKind: item.itemKind,
        village: item.village || 'home',
        buildingType: item.buildingType,
        maxLevel: Number(item.maxLevel) || Number(item.level) || 1,
        apiMaxLevel: Number(item.apiMaxLevel) || Number(item.maxLevel) || 1,
        totalCopies: 0,
        maxedCopies: 0,
        currentLevelsSum: 0,
        maxLevelsSum: 0,
        copyLevels: [],
        bucketsMap: new Map(),
        highestLevel: 0,
        repItem: item,
      };
      groupMap.set(key, group);
    }

    const copies = Math.max(1, Number(item.count) || 1);
    const lvl = Number(item.level) || 1;
    const maxLvl = Number(item.maxLevel) || lvl;

    group.totalCopies += copies;
    if (lvl >= maxLvl) {
      group.maxedCopies += copies;
    }
    group.maxLevel = Math.max(group.maxLevel, maxLvl);
    group.currentLevelsSum += lvl * copies;
    group.maxLevelsSum += maxLvl * copies;

    if (lvl >= group.highestLevel) {
      group.highestLevel = lvl;
      group.repItem = { ...item, level: lvl, count: 1 };
    }

    if (group.copyLevels.length < 30 && copies <= 30) {
      for (let i = 0; i < copies; i += 1) {
        group.copyLevels.push(lvl);
      }
    }

    let bucket = group.bucketsMap.get(lvl);
    if (!bucket) {
      bucket = {
        level: lvl,
        maxLevel: maxLvl,
        copies: 0,
        sampleItem: { ...item, level: lvl, maxLevel: maxLvl, count: 1 },
      };
      group.bucketsMap.set(lvl, bucket);
    }
    bucket.copies += copies;
  }

  const groups = [];
  for (const group of groupMap.values()) {
    const sortedLevels = [...group.bucketsMap.values()].sort(
      (a, b) => b.level - a.level
    );

    let groupTotalCost = 0;
    let groupTotalTimeSeconds = 0;
    let groupRemainingLevels = 0;
    let resource = '';

    const levelRows = sortedLevels.map((bucket) => {
      const details = getRemainingUpgradeDetails(
        bucket.sampleItem,
        goldPassPercent
      );
      if (!resource && details.resource) {
        resource = details.resource;
      }
      const perCopyCost = details.totalCost || 0;
      const perCopyTimeSeconds = details.totalTimeSeconds || 0;
      const rowTotalCost = perCopyCost * bucket.copies;
      const rowTotalTimeSeconds = perCopyTimeSeconds * bucket.copies;
      const levelsPerCopy = details.steps.length;

      groupTotalCost += rowTotalCost;
      groupTotalTimeSeconds += rowTotalTimeSeconds;
      groupRemainingLevels += levelsPerCopy * bucket.copies;

      return {
        level: bucket.level,
        maxLevel: bucket.maxLevel,
        copies: bucket.copies,
        sampleItem: bucket.sampleItem,
        isMaxed: bucket.level >= bucket.maxLevel,
        resource: details.resource || resource,
        steps: details.steps,
        nextStep: details.steps[0] || null,
        levelsPerCopy,
        rowTotalCost,
        rowTotalTimeSeconds,
      };
    });

    const isMaxed =
      group.totalCopies > 0 && group.currentLevelsSum >= group.maxLevelsSum;
    const rawPct =
      group.maxLevelsSum > 0
        ? (group.currentLevelsSum / group.maxLevelsSum) * 100
        : 100;
    const clampedPct = isMaxed ? 100 : Math.min(99.99, Math.max(0, rawPct));
    const percentLabel = isMaxed
      ? '100%'
      : `${(Math.floor(clampedPct * 100) / 100).toFixed(2)}%`;

    const levelChips =
      group.buildingType !== 'Wall' && group.totalCopies <= 12
        ? [...group.copyLevels].sort((a, b) => b - a).map((lvl, idx) => ({
            key: `${idx}-${lvl}`,
            text: String(lvl),
            isMaxed: lvl >= group.maxLevel,
          }))
        : levelRows.map((row) => ({
            key: `lvl-${row.level}`,
            text: `Lv${row.level} ×${row.copies}`,
            isMaxed: row.isMaxed,
          }));

    groups.push({
      key: group.key,
      id: group.id,
      name: group.name,
      itemKind: group.itemKind,
      village: group.village,
      buildingType: group.buildingType,
      maxLevel: group.maxLevel,
      totalCopies: group.totalCopies,
      maxedCopies: group.maxedCopies,
      currentLevelsSum: group.currentLevelsSum,
      maxLevelsSum: group.maxLevelsSum,
      remainingLevels: groupRemainingLevels,
      totalCost: groupTotalCost,
      totalTimeSeconds: groupTotalTimeSeconds,
      resource,
      isMaxed,
      percent: clampedPct,
      percentLabel,
      repItem: group.repItem,
      levelChips,
      levelRows,
    });
  }

  // Show buildings/traps with remaining upgrades first, keeping order within each group
  return groups.sort((a, b) => Number(a.isMaxed) - Number(b.isMaxed));
}

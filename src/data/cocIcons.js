const ASSETS_BASE = 'https://assets.clashk.ing';

/**
 * Normalize unit/item names using ClashKingAssets naming convention:
 * lowercase, spaces -> underscores, strip periods, question marks, apostrophes.
 */
export function toAssetSlug(name) {
  if (!name || typeof name !== 'string') return '';
  return name
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[.?’']/g, '');
}

/**
 * Resolve icon URL on ClashKingAssets CDN for any Clash of Clans unit, hero,
 * pet, hero equipment, or spell.
 */
export function getItemIconUrl(name, itemKind, item = null) {
  const slug = toAssetSlug(name);
  if (!slug) return '';

  switch (itemKind) {
    case 'hero':
    case 'builderHero':
      return `${ASSETS_BASE}/heroes/${slug}/icon.webp`;
    case 'pet':
      return `${ASSETS_BASE}/pets/${slug}/icon.webp`;
    case 'equipment':
      return `${ASSETS_BASE}/equipment/${slug}.webp`;
    case 'spell':
      return `${ASSETS_BASE}/spells/${slug}.webp`;
    case 'building': {
      const folder = item?.village === 'builderBase' ? 'builder-base' : 'home-village';
      const lvl = Math.max(1, Number(item?.level) || 1);
      return `${ASSETS_BASE}/buildings/${folder}/${slug}/level_${lvl}.webp`;
    }
    case 'trap': {
      const folder = item?.village === 'builderBase' ? 'builder-base' : 'home-village';
      const lvl = Math.max(1, Number(item?.level) || 1);
      return `${ASSETS_BASE}/traps/${folder}/${slug}/level_${lvl}.webp`;
    }
    case 'troop':
    default:
      return `${ASSETS_BASE}/troops/${slug}/icon.webp`;
  }
}

export function getTownHallIconUrl(townHallLevel) {
  const lvl = Number(townHallLevel);
  if (!lvl || lvl < 1) return '';
  return `${ASSETS_BASE}/buildings/home-village/town_hall/level_${lvl}.webp`;
}

export function getBuilderHallIconUrl(builderHallLevel) {
  const lvl = Math.max(1, Number(builderHallLevel) || 1);
  return `${ASSETS_BASE}/buildings/builder-base/builder_hall/level_${lvl}.webp`;
}

const RESOURCE_FILE_MAP = {
  'Shiny Ore': 'shiny_ore.webp',
  'Glowy Ore': 'glowy_ore.webp',
  'Starry Ore': 'starry_ore.webp',
  Elixir: 'elixir.webp',
  'Dark Elixir': 'dark_elixir.webp',
  Gold: 'gold.webp',
  'Builder Elixir': 'builder_elixir.webp',
  'Builder Gold': 'builder_gold.webp',
};

export function getResourceIconUrl(resourceName) {
  const file = RESOURCE_FILE_MAP[resourceName];
  if (file) return `${ASSETS_BASE}/resources/${file}`;
  const slug = toAssetSlug(resourceName);
  return slug ? `${ASSETS_BASE}/resources/${slug}.webp` : '';
}

export function getPlayerLabelIconUrl(labelName) {
  const slug = toAssetSlug(labelName);
  return slug ? `${ASSETS_BASE}/player_labels/${slug}.webp` : '';
}

export const HERO_BACKDROP_URLS = [
  `${ASSETS_BASE}/clashking/landscapes/cwl-landscape.webp`,
  `${ASSETS_BASE}/landscape/dragon-landscape.png`,
  `${ASSETS_BASE}/clashking/landscapes/legend-landscape.webp`,
  `${ASSETS_BASE}/clashking/landscapes/clan-capital-landscape.webp`,
  `${ASSETS_BASE}/clashking/landscapes/clan-landscape.webp`,
  `${ASSETS_BASE}/clashking/landscapes/builder-landscape.webp`,
  `${ASSETS_BASE}/clashking/landscapes/achievement-landscape.webp`,
  `${ASSETS_BASE}/clashking/landscapes/war-landscape.webp`,
  `${ASSETS_BASE}/clashking/headers/clan-clearing-v5-dark.webp`,
  `${ASSETS_BASE}/clashking/headers/legends-pekka-classic-v1.webp`,
  `${ASSETS_BASE}/clashking/headers/library-barbarians.webp`,
  `${ASSETS_BASE}/clashking/headers/player-electro-dragon-quiet-v3.webp`,
  `${ASSETS_BASE}/clashking/headers/assets-goblin-v2.webp`,
  `${ASSETS_BASE}/clashking/headers/todo/builder-meeting.jpg`,
];

export const HERO_BACKDROP_URL = HERO_BACKDROP_URLS[0];

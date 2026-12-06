import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Calculator,
  CheckCircle2,
  ChevronDown,
  Clock,
  Flame,
  KeyRound,
  Loader2,
  Minus,
  Plus,
  ShieldCheck,
} from 'lucide-react';
import { getResourceIconUrl } from '../data/cocIcons.js';
import upgradeData from '../data/upgradeData.js';
import {
  getRemainingUpgradeDetails,
  getStaticMaxLevelAtHall,
} from '../data/upgradeLookup.js';
import { VillageJsonForm } from './VillageImportModal.jsx';

const EVENT_OPTIONS = [
  { id: 'none', label: 'No Event' },
  { id: 'massTroops', label: 'Mass Troops' },
  { id: 'resourceFest', label: 'Resource Fest' },
];

const HOURS_OPTIONS = [
  { id: '1', label: '1H', value: 1 },
  { id: '2', label: '2H', value: 2 },
  { id: '3', label: '3H', value: 3 },
  { id: '4', label: '4H', value: 4 },
  { id: 'more', label: 'More', value: null },
];

const RESOURCE_FEST_RATES = [200, 300];

const DEFAULT_LEAGUE_ID = 105000014; // Valkyrie League 14
const DEFAULT_ATTACK_SECONDS = 50;

const WALL_RECORD = Object.values(upgradeData.buildings).find(
  (b) => b.type === 'Wall' && b.village !== 'builderBase'
);
const WALL_GLOBAL_MAX_LEVEL =
  WALL_RECORD?.levels?.[WALL_RECORD.levels.length - 1]?.l || 19;

const TH_WALL_TOTAL_COUNT = {
  1: 0,
  2: 25,
  3: 50,
  4: 75,
  5: 100,
  6: 125,
  7: 175,
  8: 225,
  9: 250,
  10: 275,
  11: 300,
  12: 300,
  13: 300,
  14: 325,
  15: 325,
  16: 325,
  17: 325,
  18: 325,
};

const SINGLE_STORAGE_CAP_BY_LEVEL = {
  1: 1500,
  2: 3000,
  3: 6000,
  4: 12000,
  5: 25000,
  6: 45000,
  7: 100000,
  8: 225000,
  9: 450000,
  10: 850000,
  11: 1750000,
  12: 2500000,
  13: 3000000,
  14: 4000000,
  15: 5000000,
  16: 5250000,
  17: 5500000,
  18: 6000000,
  19: 6500000,
};

const TH_SINGLE_MAX_STORAGE = {
  1: 2500,
  2: 14000,
  3: 100000,
  4: 250000,
  5: 500000,
  6: 1000000,
  7: 2000000,
  8: 4000000,
  9: 8000000,
  10: 10000000,
  11: 12000000,
  12: 14000000,
  13: 18000000,
  14: 22000000,
  15: 23000000,
  16: 24000000,
  17: 29000000,
  18: 31000000,
};

const RANKED_LEAGUES = [
  { id: 105000000, name: 'Unranked', shortName: 'Unranked', bonusEach: 0, darkElixir: 0, icon: 'https://api-assets.clashofclans.com/leaguetiers/125/yyYo5DUFeFBZvmMEQh0ZxvG-1sUOZ_S3kDMB7RllXX0.png' },
  { id: 105000001, name: 'Skeleton League 1', shortName: 'Skeleton 1', bonusEach: 12000, darkElixir: 0, icon: 'https://api-assets.clashofclans.com/leaguetiers/125/CiSJYHyhMuloCpIIJ3n5-xCnRWrEd9vcq_zu6Ahkl3o.png' },
  { id: 105000002, name: 'Skeleton League 2', shortName: 'Skeleton 2', bonusEach: 18000, darkElixir: 0, icon: 'https://api-assets.clashofclans.com/leaguetiers/125/CmM-Tihn6ojPGJstmTK_HC-QairrpYLyRhdKhQjkacQ.png' },
  { id: 105000003, name: 'Skeleton League 3', shortName: 'Skeleton 3', bonusEach: 26000, darkElixir: 0, icon: 'https://api-assets.clashofclans.com/leaguetiers/125/YMnWU25Xs2SvtAkVS2WDDbcUQY-PTfCK9OSvCKJnwJU.png' },
  { id: 105000004, name: 'Barbarian League 4', shortName: 'Barbarian 4', bonusEach: 36000, darkElixir: 0, icon: 'https://api-assets.clashofclans.com/leaguetiers/125/CoTrW7nhyiNIDCI4WHUK-0BuhOxibwd_tfASdtmMWFE.png' },
  { id: 105000005, name: 'Barbarian League 5', shortName: 'Barbarian 5', bonusEach: 48000, darkElixir: 120, icon: 'https://api-assets.clashofclans.com/leaguetiers/125/7Alm6gwA1lYoRn5m8vrXAfbTKIK2fFU7OxfYhYwWJYM.png' },
  { id: 105000006, name: 'Barbarian League 6', shortName: 'Barbarian 6', bonusEach: 60000, darkElixir: 240, icon: 'https://api-assets.clashofclans.com/leaguetiers/125/pQHVG1p0IboE8Ggp0U1YR7U8dWhVn4YSS1zSPH61F0I.png' },
  { id: 105000007, name: 'Archer League 7', shortName: 'Archer 7', bonusEach: 75000, darkElixir: 360, icon: 'https://api-assets.clashofclans.com/leaguetiers/125/x1c7byHQmOHQVKGxAn1sqOW2XOCzTYW-e6OKjq-FBco.png' },
  { id: 105000008, name: 'Archer League 8', shortName: 'Archer 8', bonusEach: 90000, darkElixir: 480, icon: 'https://api-assets.clashofclans.com/leaguetiers/125/lzneKpnJ_ADL1Xb1rceH7-svqRN1UaLnI7ldd8BbyxI.png' },
  { id: 105000009, name: 'Archer League 9', shortName: 'Archer 9', bonusEach: 105000, darkElixir: 600, icon: 'https://api-assets.clashofclans.com/leaguetiers/125/ieEdz9Mqbo7g9iJfXwTnIh7Iwz-37aPEmWma1ENEwXE.png' },
  { id: 105000010, name: 'Wizard League 10', shortName: 'Wizard 10', bonusEach: 125000, darkElixir: 750, icon: 'https://api-assets.clashofclans.com/leaguetiers/125/3kJYaYpDwKF8AEkwRLkm-947_t2mAhpEQcZJYulPPIA.png' },
  { id: 105000011, name: 'Wizard League 11', shortName: 'Wizard 11', bonusEach: 140000, darkElixir: 880, icon: 'https://api-assets.clashofclans.com/leaguetiers/125/XazuJHG2wjBq39KEA4g4hh1nKJQwVO0fRoVDPHvWwAY.png' },
  { id: 105000012, name: 'Wizard League 12', shortName: 'Wizard 12', bonusEach: 160000, darkElixir: 1000, icon: 'https://api-assets.clashofclans.com/leaguetiers/125/A_ZoGbh1g8wYRWygsQ_wMgbVz8GXvvfavKwlSx8C8PQ.png' },
  { id: 105000013, name: 'Valkyrie League 13', shortName: 'Valkyrie 13', bonusEach: 175000, darkElixir: 1150, icon: 'https://api-assets.clashofclans.com/leaguetiers/125/6BwmbzkNm6p2unZonTauFQ_683uNl4NYtoOXJmEs78c.png' },
  { id: 105000014, name: 'Valkyrie League 14', shortName: 'Valkyrie 14', bonusEach: 190000, darkElixir: 1300, icon: 'https://api-assets.clashofclans.com/leaguetiers/125/7AbbZbiV6whmfa6CZtqt6Ml4NgFH1B-UqCxc59ziqfk.png' },
  { id: 105000015, name: 'Valkyrie League 15', shortName: 'Valkyrie 15', bonusEach: 205000, darkElixir: 1450, icon: 'https://api-assets.clashofclans.com/leaguetiers/125/vT-0ssHYx5zJbBbbjB5NHPXnlHk76MDxJmG7iKmghc4.png' },
  { id: 105000016, name: 'Witch League 16', shortName: 'Witch 16', bonusEach: 220000, darkElixir: 1600, icon: 'https://api-assets.clashofclans.com/leaguetiers/125/a3zg3PSqri2WrWD8tGzKs0hJ5OrND1Rx1SJ45f5O0gE.png' },
  { id: 105000017, name: 'Witch League 17', shortName: 'Witch 17', bonusEach: 235000, darkElixir: 1750, icon: 'https://api-assets.clashofclans.com/leaguetiers/125/3mEMvpajLceJ3EKu7u_JIh_cOEsT7wyh701zum9hqCY.png' },
  { id: 105000018, name: 'Witch League 18', shortName: 'Witch 18', bonusEach: 245000, darkElixir: 1850, icon: 'https://api-assets.clashofclans.com/leaguetiers/125/GeLamlTvRYNnZp5lEW64pyaORN30rCdrxTjU7oJoTN8.png' },
  { id: 105000019, name: 'Golem League 19', shortName: 'Golem 19', bonusEach: 255000, darkElixir: 1950, icon: 'https://api-assets.clashofclans.com/leaguetiers/125/yS8XBv_a_SNtCpcofsWMFaojRNwO504Py7HyDCBCjYU.png' },
  { id: 105000020, name: 'Golem League 20', shortName: 'Golem 20', bonusEach: 268000, darkElixir: 2050, icon: 'https://api-assets.clashofclans.com/leaguetiers/125/uizNRh8glQZuAbLdCa-EQSf3oJnge3nqoXHjtQ6O8pw.png' },
  { id: 105000021, name: 'Golem League 21', shortName: 'Golem 21', bonusEach: 280000, darkElixir: 2150, icon: 'https://api-assets.clashofclans.com/leaguetiers/125/WkqDvnK0CXI-Nc0TNTKG_fSuzRYoLRC54HFOdMCxVTI.png' },
  { id: 105000022, name: 'P.E.K.K.A League 22', shortName: 'P.E.K.K.A 22', bonusEach: 290000, darkElixir: 2250, icon: 'https://api-assets.clashofclans.com/leaguetiers/125/iTWXPUUFQy0uEb7NDpMTyzGMFOJvlC4SLAqlHYgC8do.png' },
  { id: 105000023, name: 'P.E.K.K.A League 23', shortName: 'P.E.K.K.A 23', bonusEach: 300000, darkElixir: 2350, icon: 'https://api-assets.clashofclans.com/leaguetiers/125/0eDMQmsiZ0gs8xzViGfVETnYjwzgELTKwYhH3izevT4.png' },
  { id: 105000024, name: 'P.E.K.K.A League 24', shortName: 'P.E.K.K.A 24', bonusEach: 310000, darkElixir: 2450, icon: 'https://api-assets.clashofclans.com/leaguetiers/125/vxV7LI0votsz0_n-8lW-Lag96D5HwKsEgEk_7247zC4.png' },
  { id: 105000025, name: 'Titan League 25', shortName: 'Titan 25', bonusEach: 320000, darkElixir: 2550, icon: 'https://api-assets.clashofclans.com/leaguetiers/125/JLqVXdNkAGjD_yqMRDgu9KK-hDrulNPjsKU4EugHqX8.png' },
  { id: 105000026, name: 'Titan League 26', shortName: 'Titan 26', bonusEach: 330000, darkElixir: 2650, icon: 'https://api-assets.clashofclans.com/leaguetiers/125/yIfqSgrhiYRcuMbAPCoeCj1FTmfylCLxnrAljEZc8K0.png' },
  { id: 105000027, name: 'Titan League 27', shortName: 'Titan 27', bonusEach: 340000, darkElixir: 2750, icon: 'https://api-assets.clashofclans.com/leaguetiers/125/1AhObOl55grQIWnGmn1J9qMWq5pmRA3aBObfYkQEjko.png' },
  { id: 105000028, name: 'Dragon League 28', shortName: 'Dragon 28', bonusEach: 350000, darkElixir: 2850, icon: 'https://api-assets.clashofclans.com/leaguetiers/125/YCZ7O_3_c8eCBYvX-92qiWeLc6Md6eNJ5A8O-2vUg7I.png' },
  { id: 105000029, name: 'Dragon League 29', shortName: 'Dragon 29', bonusEach: 360000, darkElixir: 2950, icon: 'https://api-assets.clashofclans.com/leaguetiers/125/DIMeRH3N4lrNObA3zAmk_eUin8nvNeLR89qYznnA--s.png' },
  { id: 105000030, name: 'Dragon League 30', shortName: 'Dragon 30', bonusEach: 370000, darkElixir: 3050, icon: 'https://api-assets.clashofclans.com/leaguetiers/125/g7m9aF8YoYj9b0olPsyT4eUIxyYEmkqr53wYxWmzpE4.png' },
  { id: 105000031, name: 'Electro League 31', shortName: 'Electro 31', bonusEach: 380000, darkElixir: 3150, icon: 'https://api-assets.clashofclans.com/leaguetiers/125/qVORiRguZ-xMq8L0g7rE1-rZuiA-lKlI8VKuMndRy4w.png' },
  { id: 105000032, name: 'Electro League 32', shortName: 'Electro 32', bonusEach: 390000, darkElixir: 3250, icon: 'https://api-assets.clashofclans.com/leaguetiers/125/iX8uNhG6jBcQATWFS8a0gtidGy9O1PRYtXZZMTtUK3U.png' },
  { id: 105000033, name: 'Electro League 33', shortName: 'Electro 33', bonusEach: 400000, darkElixir: 3350, icon: 'https://api-assets.clashofclans.com/leaguetiers/125/VFqkaQimExWtSmIf9PC8WEpj4Vd58oLjPWyZqfVb5VE.png' },
  { id: 105000034, name: 'Legend League III', shortName: 'Legend III', bonusEach: 410000, darkElixir: 3450, icon: 'https://api-assets.clashofclans.com/leaguetiers/125/BvEu_UE53UzADvTRiU9AdyOrlvb1RqvBmMau_uX6xm0.png' },
  { id: 105000035, name: 'Legend League II', shortName: 'Legend II', bonusEach: 425000, darkElixir: 3550, icon: 'https://api-assets.clashofclans.com/leaguetiers/125/2fQPjjBJCXzHdYY8Eul4DQUBB232Bhiw5KPv6TOLMgQ.png' },
  { id: 105000036, name: 'Legend League I', shortName: 'Legend I', bonusEach: 440000, darkElixir: 3650, icon: 'https://api-assets.clashofclans.com/leaguetiers/125/s5Y12RDRg7tgznd2RwU9kgLbedC5Not4peiHfOaWfJo.png' },
];

const LOOT_THRESHOLD_TIERS = [
  {
    id: '500k',
    label: '500K+',
    searchSeconds: 3,
    avgEach: 620_000,
    subtext: '3s search · ~620K each',
    callout:
      'Instant ~3s matches mean almost zero waiting in the clouds, though ~620K gold and elixir per raid requires many more total attacks.',
  },
  {
    id: '750k',
    label: '750K+',
    searchSeconds: 3,
    avgEach: 880_000,
    subtext: '3s search · ~880K each',
    callout:
      'Still an instant ~3s search per raid while raising your average haul to ~880K gold and elixir each attack.',
  },
  {
    id: '1m',
    label: '1M+',
    searchSeconds: 3,
    avgEach: 1_150_000,
    subtext: '3s search · ~1.15M each',
    callout:
      'Pulls ~1.15M gold and elixir per raid while keeping searches fast at ~3s — no extra Nexting penalty.',
  },
  {
    id: '1.5m',
    label: '1.5M+',
    searchSeconds: 8,
    avgEach: 1_750_000,
    subtext: '8s search · ~1.75M each',
    callout:
      'Hits the sweet spot: ~8s of searching yields ~1.75M gold and elixir each, delivering the highest loot per minute of any filter.',
  },
  {
    id: '2m',
    label: '2M+',
    searchSeconds: 28,
    avgEach: 2_200_000,
    subtext: '28s search · ~2.2M each',
    callout:
      'Waiting for 2M+ bases stretches searches to ~28s per raid instead of ~8s at 1.5M+. Extra Next time outweighs the bump in loot.',
  },
  {
    id: '2.5m',
    label: '2.5M+',
    searchSeconds: 58,
    avgEach: 2_750_000,
    subtext: '58s search · ~2.75M each',
    callout:
      'At ~58s search per raid, nearly half your session is spent tapping Next in the clouds despite larger per-raid payouts.',
  },
  {
    id: '3m',
    label: '3M+',
    searchSeconds: 110,
    avgEach: 3_300_000,
    subtext: '110s search · ~3.3M each',
    callout:
      'Holding out for 3M+ bases takes ~110s of searching every raid — cloud time dominates total wall farming duration.',
  },
];

function formatCompactK(amount) {
  if (!amount) return '0';
  if (amount >= 1000) {
    const k = amount / 1000;
    return Number.isInteger(k) ? `${k}K` : `${k.toFixed(1)}K`;
  }
  return String(amount);
}

function formatLootPerBase(amount) {
  if (amount < 1_000_000) {
    return `${Math.round(amount / 1000)}K`;
  }
  const m = amount / 1_000_000;
  return `${Number(m.toFixed(2))}M`;
}

function formatResourceAmount(amount) {
  const safe = Math.max(0, Number(amount) || 0);
  if (safe === 0) return '0';
  if (safe >= 1_000_000_000) {
    return `${Number((safe / 1_000_000_000).toFixed(2))}B`;
  }
  if (safe >= 1_000_000) {
    return `${Number((safe / 1_000_000).toFixed(1))}M`;
  }
  if (safe >= 1_000) {
    return `${Math.round(safe / 1_000)}K`;
  }
  return String(Math.round(safe));
}

function formatDurationHM(totalSeconds) {
  if (!totalSeconds || totalSeconds <= 0) return '0m';
  if (totalSeconds < 60) return `${Math.max(1, Math.round(totalSeconds))}s`;
  const mins = Math.max(1, Math.round(totalSeconds / 60));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h <= 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

function computeManualWallTotalCost(count, fromLevel, toLevel) {
  const safeCount = Math.max(0, Math.trunc(Number(count) || 0));
  const from = Math.max(1, Math.trunc(Number(fromLevel) || 1));
  const to = Math.max(from, Math.trunc(Number(toLevel) || from));
  if (!WALL_RECORD || safeCount <= 0 || from >= to) return 0;

  let perWallCost = 0;
  for (let lvl = from + 1; lvl <= to; lvl += 1) {
    const entry = WALL_RECORD.levels.find((e) => e.l === lvl);
    perWallCost += Number(entry?.c) || 0;
  }
  return perWallCost * safeCount;
}

function resolveCombinedStorageCapacity(villageData, townHallLevel) {
  const th = Math.max(1, Math.min(18, Number(townHallLevel) || 16));
  const fallbackCombined = 2 * (TH_SINGLE_MAX_STORAGE[th] || 24_000_000);

  if (!villageData?.armyAndResources?.length) {
    return { combinedCapacity: fallbackCombined, singleResourceCapacity: fallbackCombined / 2, isExact: false };
  }

  let goldSum = 0;
  let elixirSum = 0;
  let hasGold = false;
  let hasElixir = false;

  for (const item of villageData.armyAndResources) {
    const cap = SINGLE_STORAGE_CAP_BY_LEVEL[Number(item.level) || 1] || 0;
    if (item.name === 'Gold Storage') {
      goldSum += cap;
      hasGold = true;
    } else if (item.name === 'Elixir Storage') {
      elixirSum += cap;
      hasElixir = true;
    }
  }

  if (!hasGold && !hasElixir) {
    return { combinedCapacity: fallbackCombined, singleResourceCapacity: fallbackCombined / 2, isExact: false };
  }

  const thOwnSingle =
    th >= 17 ? 5_000_000 : th >= 11 ? 2_000_000 : th >= 8 ? 1_000_000 : 500_000;
  const goldCap = (hasGold ? goldSum : fallbackCombined / 2 - thOwnSingle) + thOwnSingle;
  const elixirCap = (hasElixir ? elixirSum : fallbackCombined / 2 - thOwnSingle) + thOwnSingle;

  return {
    combinedCapacity: goldCap + elixirCap,
    goldCap,
    elixirCap,
    singleResourceCapacity: Math.round((goldCap + elixirCap) / 2),
    isExact: true,
  };
}

function LeagueBonusDropdown({ selectedLeague, onSelectLeague, isFromPlayerVillage }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    function handleOutside(e) {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    function handleKey(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const goldText =
    selectedLeague.bonusEach > 0
      ? `+${formatCompactK(selectedLeague.bonusEach)} gold and elixir each per win`
      : 'No league win bonus';
  const deText =
    selectedLeague.darkElixir > 0
      ? ` · +${formatCompactK(selectedLeague.darkElixir)} dark elixir`
      : '';
  const originText = isFromPlayerVillage ? ' · from your village' : ' · custom league';

  return (
    <div className="wc-league-select" ref={rootRef}>
      <button
        type="button"
        className={`wc-league-trigger ${open ? 'open' : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <img
          src={selectedLeague.icon}
          alt=""
          className="wc-league-badge"
          aria-hidden="true"
        />
        <div className="wc-league-trigger-text">
          <div className="wc-league-title">League Bonus: {selectedLeague.shortName}</div>
          <div className="wc-league-sub">
            {goldText}
            {deText}
            {originText}
          </div>
        </div>
        <ChevronDown
          size={16}
          className={`wc-league-chevron ${open ? 'rotated' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div className="wc-league-menu" role="listbox" aria-label="Select League Bonus">
          {RANKED_LEAGUES.map((league) => {
            const active = league.id === selectedLeague.id;
            return (
              <button
                key={league.id}
                type="button"
                role="option"
                aria-selected={active}
                className={`wc-league-option ${active ? 'active' : ''}`}
                onClick={() => {
                  onSelectLeague(league.id);
                  setOpen(false);
                }}
              >
                <img src={league.icon} alt="" className="wc-league-option-icon" />
                <span className="wc-league-option-name">{league.name}</span>
                <span className="wc-league-option-bonus tabular">
                  {league.bonusEach > 0 ? `+${formatCompactK(league.bonusEach)}` : '0'}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function NumberStepper({
  value,
  min,
  max,
  unit,
  ariaLabel,
  inputId,
  onChange,
}) {
  const [draft, setDraft] = useState(() => String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  function clamp(num) {
    if (Number.isNaN(num)) return min;
    return Math.min(max, Math.max(min, Math.trunc(num)));
  }

  return (
    <div className="wc-stepper-unit">
      <div className="wc-stepper-group" role="group" aria-label={ariaLabel}>
        <button
          type="button"
          className="wc-step-btn"
          onClick={() => onChange(clamp(value - 1))}
          disabled={value <= min}
          aria-label={`Decrease ${ariaLabel}`}
        >
          <Minus size={14} aria-hidden="true" />
        </button>

        <input
          id={inputId}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          value={draft}
          onChange={(e) => {
            const raw = e.target.value;
            setDraft(raw);
            if (raw.trim() === '') return;
            const parsed = Number(raw);
            if (!Number.isNaN(parsed) && parsed >= min && parsed <= max) {
              onChange(Math.trunc(parsed));
            }
          }}
          onBlur={() => {
            const next = clamp(draft.trim() === '' ? min : Number(draft));
            setDraft(String(next));
            onChange(next);
          }}
          className="wc-step-input tabular"
          aria-label={ariaLabel}
        />

        <button
          type="button"
          className="wc-step-btn"
          onClick={() => onChange(clamp(value + 1))}
          disabled={value >= max}
          aria-label={`Increase ${ariaLabel}`}
        >
          <Plus size={14} aria-hidden="true" />
        </button>
      </div>
      <span className="wc-step-suffix">{unit}</span>
    </div>
  );
}

export default function WallCalculatorView({
  player,
  isVerified = false,
  verifyLoading = false,
  verifyError = '',
  onVerifyWithToken,
  villageData = null,
  villageError = '',
  onImportVillage,
  onClearVillage,
  maxTargetMode = 'th',
}) {
  // Section 1 state
  const [selectedEvent, setSelectedEvent] = useState('massTroops');
  const [eventDays, setEventDays] = useState(0);
  const [eventHours, setEventHours] = useState(11);
  const [resourceBoost, setResourceBoost] = useState(200);

  const [hoursPreset, setHoursPreset] = useState('2');
  const [customHours, setCustomHours] = useState(5);

  // In-between token verification & wall source state
  const [inlineToken, setInlineToken] = useState('');
  const townHallLevel = Math.max(2, Number(player?.townHallLevel) || 16);
  const thMaxWallLevel = useMemo(() => {
    if (maxTargetMode === 'global') return WALL_GLOBAL_MAX_LEVEL;
    return (
      getStaticMaxLevelAtHall(
        { name: 'Wall', itemKind: 'building', village: 'home' },
        townHallLevel
      ) || 17
    );
  }, [townHallLevel, maxTargetMode]);

  const thWallCountCap = TH_WALL_TOTAL_COUNT[townHallLevel] || 325;
  const [manualWallCount, setManualWallCount] = useState(() =>
    Math.min(100, TH_WALL_TOTAL_COUNT[Math.max(2, Number(player?.townHallLevel) || 16)] || 325)
  );
  const [manualFromLevel, setManualFromLevel] = useState(() =>
    Math.max(1, (thMaxWallLevel || 17) - 1)
  );
  const [manualToLevel, setManualToLevel] = useState(() => thMaxWallLevel || 17);

  useEffect(() => {
    setManualFromLevel(Math.max(1, thMaxWallLevel - 1));
    setManualToLevel(thMaxWallLevel);
    setManualWallCount((prev) => Math.min(prev, thWallCountCap));
  }, [thMaxWallLevel, thWallCountCap, player?.tag]);

  const effectiveHoursPerDay = useMemo(() => {
    if (hoursPreset === 'more') {
      const parsed = Number(customHours);
      if (Number.isNaN(parsed) || parsed <= 0) return 1;
      return Math.min(24, Math.max(1, parsed));
    }
    return Number(hoursPreset) || 1;
  }, [hoursPreset, customHours]);

  // Section 2 state (Right: Loot to Search For + Left: 6-Metric Raid Breakdown)
  const playerLeague = useMemo(() => {
    const id = player?.leagueTier?.id;
    const name = player?.leagueTier?.name;
    return (
      RANKED_LEAGUES.find((l) => l.id === id) ||
      RANKED_LEAGUES.find((l) => l.name === name) ||
      null
    );
  }, [player?.leagueTier?.id, player?.leagueTier?.name]);

  const [selectedLeagueId, setSelectedLeagueId] = useState(
    () => playerLeague?.id ?? DEFAULT_LEAGUE_ID
  );
  const [selectedThresholdId, setSelectedThresholdId] = useState('1.5m');
  const [attackSecondsInput, setAttackSecondsInput] = useState(DEFAULT_ATTACK_SECONDS);

  useEffect(() => {
    if (playerLeague?.id) {
      setSelectedLeagueId(playerLeague.id);
    }
  }, [playerLeague?.id, player?.tag]);

  const activeLeague = useMemo(
    () =>
      RANKED_LEAGUES.find((l) => l.id === selectedLeagueId) ||
      RANKED_LEAGUES.find((l) => l.id === DEFAULT_LEAGUE_ID) ||
      RANKED_LEAGUES[0],
    [selectedLeagueId]
  );

  const isFromPlayerVillage = Boolean(
    playerLeague && activeLeague.id === playerLeague.id
  );

  const villageWallStats = useMemo(() => {
    if (!villageData?.walls?.length) return null;
    let totalCost = 0;
    let totalCount = 0;
    let remainingCount = 0;
    let maxedCount = 0;
    const pendingBuckets = [];

    for (const wallGroup of villageData.walls) {
      const count = Number(wallGroup.count) || 0;
      const lvl = Number(wallGroup.level) || 1;
      const maxLvl = Number(wallGroup.maxLevel) || thMaxWallLevel;
      const details = getRemainingUpgradeDetails(wallGroup, 0);
      totalCost += details.totalCost;
      totalCount += count;
      if (lvl < maxLvl) {
        remainingCount += count;
        pendingBuckets.push({ level: lvl, maxLevel: maxLvl, count, cost: details.totalCost });
      } else {
        maxedCount += count;
      }
    }

    return {
      totalCost,
      totalCount,
      remainingCount,
      maxedCount,
      pendingBuckets,
    };
  }, [villageData?.walls, thMaxWallLevel]);

  const usingExactVillageWalls = Boolean(villageWallStats);

  const activeWallPlan = useMemo(() => {
    if (usingExactVillageWalls && villageWallStats) {
      return {
        isExact: true,
        totalWallCost: villageWallStats.totalCost,
        remainingCount: villageWallStats.remainingCount,
        totalCount: villageWallStats.totalCount,
        summaryText:
          villageWallStats.remainingCount > 0
            ? `${villageWallStats.remainingCount} of ${villageWallStats.totalCount} walls left to Lv ${thMaxWallLevel}`
            : `All ${villageWallStats.totalCount} walls are maxed at Lv ${thMaxWallLevel}!`,
      };
    }

    const safeFrom = Math.min(manualFromLevel, manualToLevel);
    const totalCost = computeManualWallTotalCost(
      manualWallCount,
      safeFrom,
      manualToLevel
    );
    return {
      isExact: false,
      totalWallCost: totalCost,
      remainingCount: safeFrom < manualToLevel ? manualWallCount : 0,
      totalCount: thWallCountCap,
      summaryText: `${manualWallCount} walls · Lv ${safeFrom} → Lv ${manualToLevel}`,
    };
  }, [
    usingExactVillageWalls,
    villageWallStats,
    manualWallCount,
    manualFromLevel,
    manualToLevel,
    thMaxWallLevel,
    thWallCountCap,
  ]);

  const storageInfo = useMemo(
    () => resolveCombinedStorageCapacity(villageData, townHallLevel),
    [villageData, townHallLevel]
  );

  const lootMultiplier =
    selectedEvent === 'resourceFest' ? resourceBoost / 100 : 1;
  const effectiveAttackSeconds = useMemo(() => {
    const base = Math.max(15, Math.min(180, Number(attackSecondsInput) || DEFAULT_ATTACK_SECONDS));
    return selectedEvent === 'massTroops' ? Math.max(15, Math.round(base * 0.8)) : base;
  }, [attackSecondsInput, selectedEvent]);

  const computedTiers = useMemo(() => {
    const wallCostTarget = activeWallPlan.totalWallCost;
    const rows = LOOT_THRESHOLD_TIERS.map((tier) => {
      const effectiveAvgEach = tier.avgEach * lootMultiplier;
      const combinedPerRaid = 2 * (effectiveAvgEach + activeLeague.bonusEach);
      const exactRaids =
        wallCostTarget > 0 ? wallCostTarget / Math.max(1, combinedPerRaid) : 0;
      const raidsNeeded = wallCostTarget > 0 ? Math.ceil(exactRaids) : 0;
      const attackSecondsTotal = raidsNeeded * effectiveAttackSeconds;
      const searchSecondsTotal = raidsNeeded * tier.searchSeconds;
      const totalSeconds = attackSecondsTotal + searchSecondsTotal;
      const totalLeagueBonusCombined = raidsNeeded * 2 * activeLeague.bonusEach;
      const totalLeagueBonusDE = raidsNeeded * activeLeague.darkElixir;

      return {
        ...tier,
        effectiveAvgEach,
        combinedPerRaid,
        exactRaids,
        raidsNeeded,
        attackSecondsTotal,
        searchSecondsTotal,
        totalSeconds,
        totalLeagueBonusCombined,
        totalLeagueBonusDE,
        durationLabel: formatDurationHM(totalSeconds),
        attackDurationLabel: formatDurationHM(attackSecondsTotal),
        searchDurationLabel: formatDurationHM(searchSecondsTotal),
      };
    });

    // Fastest rate is determined strictly by combined loot/sec (independent of 0 wall edge case)
    let fastestId = '1.5m';
    let bestRate = -1;
    for (const tier of rows) {
      const rate =
        tier.combinedPerRaid / Math.max(1, tier.searchSeconds + effectiveAttackSeconds);
      if (rate > bestRate) {
        bestRate = rate;
        fastestId = tier.id;
      }
    }

    return { rows, fastestId };
  }, [
    activeWallPlan.totalWallCost,
    activeLeague.bonusEach,
    activeLeague.darkElixir,
    lootMultiplier,
    effectiveAttackSeconds,
  ]);

  const selectedTierRow = useMemo(
    () =>
      computedTiers.rows.find((row) => row.id === selectedThresholdId) ||
      computedTiers.rows[3] ||
      computedTiers.rows[0],
    [computedTiers.rows, selectedThresholdId]
  );

  const storageFillsExact =
    storageInfo.combinedCapacity > 0
      ? activeWallPlan.totalWallCost / storageInfo.combinedCapacity
      : 0;

  const goldIconUrl = getResourceIconUrl('Gold');
  const elixirIconUrl = getResourceIconUrl('Elixir');

  const jsonExportedLabel = useMemo(() => {
    if (!villageData?.timestamp) return '';
    return new Date(villageData.timestamp).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  }, [villageData?.timestamp]);

  function handleInlineVerify(e) {
    e.preventDefault();
    if (!inlineToken.trim() || !onVerifyWithToken) return;
    onVerifyWithToken(inlineToken.trim());
  }

  return (
    <div className="wc-view">
      <section className="panel" aria-label="Wall Calculator Header">
        <div className="panel-header wc-page-header">
          <div>
            <div className="rankings-kicker-row">
              <span className="rankings-season-pill">
                <Calculator size={13} aria-hidden="true" />
                <span>Wall Calculator</span>
              </span>
            </div>
            <h2 className="panel-title">Wall Upgrade Calculator</h2>
            <p className="panel-sub">
              {player
                ? `Configure your daily farming schedule and active events for ${player.name} (TH${player.townHallLevel}).`
                : 'Configure your daily farming schedule and active Clash of Clans events.'}
            </p>
          </div>
        </div>
      </section>

      {/* Section 1: Event & Daily Play Time */}
      <section className="panel" aria-label="Section 1: Event and Daily Play Time">
        <div className="wc-section-head">
          <span className="wc-section-step tabular">Section 1</span>
          <h3 className="panel-title">Event &amp; Play Schedule</h3>
        </div>

        <div className="wc-two-col">
          {/* Left Side: Events */}
          <div className="wc-field-card">
            <div className="wc-field-label-row">
              <Flame size={15} aria-hidden="true" />
              <span className="wc-field-label">Active Event</span>
            </div>

            <div className="wc-pill-row" role="group" aria-label="Select active event">
              {EVENT_OPTIONS.map((opt) => {
                const isActive = selectedEvent === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className={`wc-choice-btn ${isActive ? 'active' : ''}`}
                    onClick={() => setSelectedEvent(opt.id)}
                    aria-pressed={isActive}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {selectedEvent === 'massTroops' && (
              <div className="wc-subcontrol" aria-label="Mass Troops event duration">
                <span className="wc-subcontrol-label">Event ends in</span>
                <div className="wc-duration-row">
                  <NumberStepper
                    value={eventDays}
                    min={0}
                    max={30}
                    unit="d"
                    ariaLabel="Event days remaining"
                    onChange={setEventDays}
                  />
                  <NumberStepper
                    value={eventHours}
                    min={0}
                    max={23}
                    unit="h"
                    ariaLabel="Event hours remaining"
                    onChange={setEventHours}
                  />
                </div>
              </div>
            )}

            {selectedEvent === 'resourceFest' && (
              <div className="wc-subcontrol" aria-label="Resource Fest bonus rate">
                <span className="wc-subcontrol-label">Resource Fest Bonus</span>
                <div className="wc-pill-row" role="group" aria-label="Choose Resource Fest multiplier">
                  {RESOURCE_FEST_RATES.map((rate) => {
                    const isActive = resourceBoost === rate;
                    return (
                      <button
                        key={rate}
                        type="button"
                        className={`wc-choice-btn tabular ${isActive ? 'active' : ''}`}
                        onClick={() => setResourceBoost(rate)}
                        aria-pressed={isActive}
                      >
                        {rate}%
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Right Side: Hours Played Per Day */}
          <div className="wc-field-card">
            <div className="wc-field-label-row">
              <Clock size={15} aria-hidden="true" />
              <span className="wc-field-label">Hours Play Per Day</span>
            </div>

            <div className="wc-pill-row" role="group" aria-label="Hours played per day">
              {HOURS_OPTIONS.map((opt) => {
                const isActive = hoursPreset === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className={`wc-choice-btn tabular ${isActive ? 'active' : ''}`}
                    onClick={() => setHoursPreset(opt.id)}
                    aria-pressed={isActive}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {hoursPreset === 'more' && (
              <div className="wc-subcontrol" aria-label="Custom daily hours">
                <label htmlFor="wc-custom-hours" className="wc-subcontrol-label">
                  Enter number of hours per day (1–24)
                </label>
                <div className="wc-custom-hours-row">
                  <NumberStepper
                    value={customHours}
                    min={1}
                    max={24}
                    unit="hrs / day"
                    ariaLabel="Custom hours per day"
                    inputId="wc-custom-hours"
                    onChange={setCustomHours}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Live Section 1 Calculated Summary */}
        <div className="wc-summary-strip" aria-label="Section 1 Calculation Summary">
          <div className="wc-summary-cell">
            <span className="kpi-kicker">DAILY PLAY TIME</span>
            <span className="kpi-mid tabular">{effectiveHoursPerDay} hrs / day</span>
          </div>

          <div className="wc-summary-cell">
            <span className="kpi-kicker">ACTIVE EVENT</span>
            <span className="kpi-mid">
              {selectedEvent === 'none' && 'No Event'}
              {selectedEvent === 'massTroops' && `Mass Troops (${eventDays}d ${eventHours}h left)`}
              {selectedEvent === 'resourceFest' && `Resource Fest (${resourceBoost}%)`}
            </span>
          </div>
        </div>
      </section>

      {/* In-Between Wall Data Sync (API Token required + Village JSON + Manual Estimator) */}
      <section className="panel wc-sync-panel" aria-label="Player Wall Data Sync">
        <div className="wc-section-head">
          <span className="wc-section-step tabular">Wall Sync</span>
          <h3 className="panel-title">Remaining Walls to Max</h3>
          {usingExactVillageWalls && (
            <span className="wc-sync-badge">
              <CheckCircle2 size={14} aria-hidden="true" />
              <span>Synced from Village JSON</span>
            </span>
          )}
        </div>

        {!player ? (
          <p className="panel-sub" style={{ marginBottom: 14 }}>
            Load a player in the Player tab first to verify with your In-Game API Token and import exact remaining walls, or adjust the wall estimate below.
          </p>
        ) : !isVerified ? (
          <div className="wc-token-box">
            <div className="wc-token-copy">
              <h4 className="wc-field-title">Verify In-Game API Token for {player.name}</h4>
              <p className="wc-field-sub">
                Enter {player.name}&apos;s Clash of Clans In-Game API Token (Settings → More Settings) to unlock remaining wall tracking from your village.
              </p>
            </div>

            {verifyError && (
              <div className="status-banner error" role="alert" style={{ marginBottom: 0 }}>
                <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                <div>{verifyError}</div>
              </div>
            )}

            <form onSubmit={handleInlineVerify} className="wc-token-form">
              <div className="input-with-icon" style={{ flex: 1, minWidth: 220 }}>
                <KeyRound size={16} className="field-icon" aria-hidden="true" />
                <input
                  type="password"
                  className="verify-input tabular"
                  placeholder="Enter In-Game API Token from CoC Settings"
                  value={inlineToken}
                  onChange={(e) => setInlineToken(e.target.value)}
                  required
                  autoComplete="off"
                />
              </div>
              <button
                type="submit"
                className="btn-primary"
                disabled={verifyLoading || !inlineToken.trim()}
              >
                {verifyLoading ? (
                  <Loader2 size={16} className="spin" aria-hidden="true" />
                ) : (
                  <ShieldCheck size={16} aria-hidden="true" />
                )}
                <span>{verifyLoading ? 'Verifying...' : 'Verify API Token'}</span>
              </button>
            </form>
          </div>
        ) : !villageWallStats ? (
          <div className="wc-token-box">
            <div className="wc-token-copy">
              <h4 className="wc-field-title">API Token Verified — Import Village JSON for Exact Walls</h4>
              <p className="wc-field-sub">
                The Clash of Clans API does not expose individual walls. Upload or paste your exported Village JSON below to load exact remaining walls, or plan with the estimator underneath.
              </p>
            </div>
            <VillageJsonForm
              villageData={villageData}
              villageError={villageError}
              onImportVillage={onImportVillage}
              onClearVillage={onClearVillage}
            />
          </div>
        ) : (
          <div className="wc-synced-walls-bar">
            <div className="wc-synced-walls-meta">
              <div className="wc-field-title tabular">
                {villageWallStats.remainingCount} walls remaining ({villageWallStats.maxedCount} / {villageWallStats.totalCount} maxed)
              </div>
              {jsonExportedLabel && (
                <p className="wc-field-sub" style={{ marginTop: 0 }}>
                  From JSON exported {jsonExportedLabel}.
                </p>
              )}
              <div className="wc-wall-bucket-pills">
                {villageWallStats.pendingBuckets.length > 0 ? (
                  villageWallStats.pendingBuckets.map((b) => (
                    <span key={b.level} className="wc-wall-bucket-chip tabular">
                      {b.count}× Lv {b.level} → {b.maxLevel} ({formatResourceAmount(b.cost)})
                    </span>
                  ))
                ) : (
                  <span className="wc-wall-bucket-chip tabular">
                    All {villageWallStats.totalCount} walls are maxed!
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {!usingExactVillageWalls && (
          <div className="wc-manual-wall-bar" aria-label="Wall count and level estimator">
            <div className="wc-manual-wall-field">
              <span className="wc-subcontrol-label">Walls to upgrade</span>
              <NumberStepper
                value={manualWallCount}
                min={1}
                max={thWallCountCap}
                unit="walls"
                ariaLabel="Remaining walls count"
                onChange={setManualWallCount}
              />
            </div>

            <div className="wc-manual-wall-field">
              <span className="wc-subcontrol-label">Current wall level</span>
              <NumberStepper
                value={manualFromLevel}
                min={1}
                max={Math.max(1, manualToLevel - 1)}
                unit="lv"
                ariaLabel="Current wall level"
                onChange={setManualFromLevel}
              />
            </div>

            <div className="wc-manual-wall-field">
              <span className="wc-subcontrol-label">Target level (TH{townHallLevel} max: {thMaxWallLevel})</span>
              <NumberStepper
                value={manualToLevel}
                min={Math.min(WALL_GLOBAL_MAX_LEVEL, manualFromLevel + 1)}
                max={WALL_GLOBAL_MAX_LEVEL}
                unit="lv"
                ariaLabel="Target wall level"
                onChange={setManualToLevel}
              />
            </div>
          </div>
        )}
      </section>

      {/* Section 2: Raid Breakdown (Left) + Loot to Search For (Right) */}
      <section className="panel" aria-label="Section 2: Raid Breakdown and Loot to Search For">
        <div className="wc-two-col">
          {/* Left Side: 6-Metric Wall Farming Breakdown */}
          <div className="wc-field-card wc-breakdown-card" aria-label="Wall Farming Breakdown">
            <div className="wc-loot-kicker">WALL FARMING BREAKDOWN ({selectedTierRow.label})</div>

            <div className="wc-metrics-list">
              {/* 1. Total Wall Cost */}
              <div className="wc-metric-row">
                <div className="wc-metric-copy">
                  <span className="wc-metric-title">1. Total Wall Cost</span>
                  <span className="wc-metric-sub tabular">
                    Gold or Elixir · {activeWallPlan.summaryText}
                  </span>
                </div>
                <span className="wc-metric-val tabular">
                  {formatResourceAmount(activeWallPlan.totalWallCost)}
                </span>
              </div>

              {/* 2. Raids Needed at Selected Threshold */}
              <div className="wc-metric-row">
                <div className="wc-metric-copy">
                  <span className="wc-metric-title">2. Raids Needed ({selectedTierRow.label})</span>
                  <span className="wc-metric-sub tabular">
                    ~{formatResourceAmount(selectedTierRow.combinedPerRaid)} combined / raid
                  </span>
                </div>
                <span className="wc-metric-val tabular">
                  {selectedTierRow.raidsNeeded.toLocaleString()} raids
                </span>
              </div>

              {/* 3. Total League Bonus Earned */}
              <div className="wc-metric-row">
                <div className="wc-metric-copy">
                  <span className="wc-metric-title">3. League Bonus Earned</span>
                  <span className="wc-metric-sub tabular">
                    +{formatCompactK(activeLeague.bonusEach)} Gold &amp; Elixir/raid
                    {selectedTierRow.totalLeagueBonusDE > 0
                      ? ` · +${formatResourceAmount(selectedTierRow.totalLeagueBonusDE)} DE`
                      : ''}
                  </span>
                </div>
                <span className="wc-metric-val tabular">
                  {formatResourceAmount(selectedTierRow.totalLeagueBonusCombined)}
                </span>
              </div>

              {/* 4. Total Only Attacking Time */}
              <div className="wc-metric-row">
                <div className="wc-metric-copy">
                  <span className="wc-metric-title">4. Only Attacking Time</span>
                  <div className="wc-metric-inline-control">
                    <span className="wc-metric-sub tabular">
                      @ {effectiveAttackSeconds}s/attack{selectedEvent === 'massTroops' ? ' (Mass)' : ''}
                    </span>
                    <div className="wc-mini-stepper" role="group" aria-label="Seconds per attack">
                      <button
                        type="button"
                        className="wc-mini-step-btn"
                        onClick={() => setAttackSecondsInput((v) => Math.max(20, v - 5))}
                        aria-label="Decrease attack seconds"
                      >
                        <Minus size={11} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="wc-mini-step-btn"
                        onClick={() => setAttackSecondsInput((v) => Math.min(180, v + 5))}
                        aria-label="Increase attack seconds"
                      >
                        <Plus size={11} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
                <span className="wc-metric-val tabular">
                  {selectedTierRow.attackDurationLabel}
                </span>
              </div>

              {/* 5. Total Search Time */}
              <div className="wc-metric-row">
                <div className="wc-metric-copy">
                  <span className="wc-metric-title">5. Total Search Time</span>
                  <span className="wc-metric-sub tabular">
                    @ {selectedTierRow.searchSeconds}s search / raid ({selectedTierRow.label})
                  </span>
                </div>
                <span className="wc-metric-val tabular">
                  {selectedTierRow.searchDurationLabel}
                </span>
              </div>

              {/* 6. Storage Fills Needed (Gold + Elixir Combined) */}
              <div className="wc-metric-row">
                <div className="wc-metric-copy">
                  <span className="wc-metric-title">6. Storage Fills (Gold + Elixir)</span>
                  <span className="wc-metric-sub tabular">
                    {Math.ceil(storageFillsExact)} full round{Math.ceil(storageFillsExact) === 1 ? '' : 's'} · {formatResourceAmount(storageInfo.combinedCapacity)} cap
                  </span>
                </div>
                <span className="wc-metric-val tabular">
                  {storageFillsExact > 0 ? `${storageFillsExact.toFixed(1)}×` : '0×'}
                </span>
              </div>
            </div>
          </div>

          {/* Right Side: LOOT TO SEARCH FOR */}
          <div className="wc-field-card wc-loot-card">
            <div className="wc-loot-kicker">LOOT TO SEARCH FOR</div>

            <LeagueBonusDropdown
              selectedLeague={activeLeague}
              onSelectLeague={setSelectedLeagueId}
              isFromPlayerVillage={isFromPlayerVillage}
            />

            <p className="wc-loot-helper">
              Each raid looks for a village with at least this much gold AND elixir. Tap a row to plan with it.
            </p>

            <div className="wc-loot-callout" role="note">
              {selectedTierRow.callout}
            </div>

            <div className="wc-loot-list" role="radiogroup" aria-label="Minimum loot threshold per raid">
              {computedTiers.rows.map((tier) => {
                const isSelected = tier.id === selectedTierRow.id;
                const isFastest = tier.id === computedTiers.fastestId;
                const detailLine =
                  lootMultiplier > 1
                    ? `${tier.searchSeconds}s search · ~${formatLootPerBase(tier.effectiveAvgEach)} each (${resourceBoost}%)`
                    : tier.subtext;

                return (
                  <button
                    key={tier.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    className={`wc-loot-row ${isSelected ? 'active' : ''}`}
                    onClick={() => setSelectedThresholdId(tier.id)}
                  >
                    <div className="wc-loot-row-left">
                      <span className="wc-loot-res-pair" aria-hidden="true">
                        <img src={goldIconUrl} alt="" className="wc-loot-res-icon" />
                        <img src={elixirIconUrl} alt="" className="wc-loot-res-icon" />
                      </span>
                      <div className="wc-loot-row-copy">
                        <div className="wc-loot-row-top">
                          <span className="wc-loot-tier-label">{tier.label}</span>
                          {isFastest && (
                            <span className="wc-fastest-badge">FASTEST</span>
                          )}
                        </div>
                        <span className="wc-loot-row-sub">{detailLine}</span>
                      </div>
                    </div>
                    <span className="wc-loot-row-time tabular">{tier.durationLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

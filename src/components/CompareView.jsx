import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Hash,
  Loader2,
  Search,
} from 'lucide-react';
import { categorizePlayerUnits, formatCompact } from '../data/cocCatalog.js';
import { getTownHallIconUrl } from '../data/cocIcons.js';
import {
  formatDuration,
  getAccountTimeAndHeroSummary,
  getCategoryProgressBreakdown,
} from '../data/upgradeLookup.js';
import ItemIcon from './ItemIcon.jsx';

function buildPlayerBundle(player, targetMode) {
  if (!player) return null;
  const categories = categorizePlayerUnits(player, targetMode);
  const summary = getAccountTimeAndHeroSummary(categories, 0, null);
  const breakdown = getCategoryProgressBreakdown(
    categories,
    player.builderHallLevel,
    null
  );
  const achievementStars = (player.achievements || []).reduce(
    (sum, a) => sum + (Number(a.stars) || 0),
    0
  );
  const maxAchievementStars = (player.achievements || []).length * 3;

  return {
    player,
    categories,
    summary,
    breakdown,
    achievementStars,
    maxAchievementStars,
  };
}

function formatCategorySub(row, metricMode) {
  if (!row || row.maxLevels === 0) return 'Locked at this TH';
  const useTime =
    metricMode === 'time' && row.supportsTime && row.totalTimeSeconds > 0;
  if (useTime) {
    const left = Math.max(
      0,
      (row.totalTimeSeconds || 0) - (row.completedTimeSeconds || 0)
    );
    const label = left === 0 ? 'Maxed' : `${formatDuration(left)} left`;
    return row.key === 'builderBase' ? `${row.subtitlePrefix} · ${label}` : label;
  }
  const lvlsLeft = Math.max(0, (row.maxLevels || 0) - (row.currentLevels || 0));
  const label =
    lvlsLeft === 0
      ? 'Maxed'
      : `${lvlsLeft} lvls left (${row.currentLevels}/${row.maxLevels})`;
  return row.key === 'builderBase' ? `${row.subtitlePrefix} · ${label}` : label;
}

function getCategoryPercent(row, metricMode) {
  const isEmpty = !row || row.maxLevels === 0;
  if (isEmpty) return -1;
  const useTime =
    metricMode === 'time' && row.supportsTime && row.totalTimeSeconds > 0;
  return useTime ? row.timePercent : row.levelPercent;
}

function PlayerCategoryColumn({
  bundle,
  otherBundle,
  metricMode,
}) {
  const { player, breakdown } = bundle;

  return (
    <div className="compare-player-col">
      <div className="compare-col-banner">
        <span className="compare-col-player-name">{player.name}</span>
        <span className="compare-col-tag tabular">
          {player.tag} · TH{player.townHallLevel}
        </span>
      </div>

      <div className="compare-col-items">
        {breakdown.map((row, idx) => {
          const otherRow = otherBundle?.breakdown?.[idx];
          const myPct = getCategoryPercent(row, metricMode);
          const otherPct = getCategoryPercent(otherRow, metricMode);
          const isEmpty = myPct < 0;
          const isMaxed = !isEmpty && myPct >= 100;
          const isAhead = !isEmpty && (otherPct < 0 || myPct > otherPct + 0.01);

          return (
            <div key={row.key} className="compare-col-cat-row">
              <div className="th-progress-icon-wrap compare-cat-icon">
                <img
                  src={row.iconUrl}
                  alt=""
                  className="th-progress-icon"
                  loading="lazy"
                />
              </div>

              <div className="compare-col-cat-body">
                <div className="compare-col-cat-top">
                  <span className="th-progress-name">{row.title}</span>
                  <span
                    className={`compare-col-cat-pct tabular ${
                      isAhead ? 'is-winner' : ''
                    }`}
                  >
                    {isEmpty ? '—' : `${myPct.toFixed(2)}%`}
                  </span>
                </div>

                <div className="progress-track">
                  <div
                    className={`progress-fill ${isMaxed ? 'is-maxed' : ''}`}
                    style={{
                      width: `${isEmpty ? 0 : Math.min(100, Math.max(0, myPct))}%`,
                    }}
                  />
                </div>

                <div className="compare-cat-sub tabular">
                  {formatCategorySub(row, metricMode)}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function PlayerStatsColumn({ player, rows, side }) {
  return (
    <div className="compare-player-col">
      <div className="compare-col-banner">
        <span className="compare-col-player-name">{player.name}</span>
        <span className="compare-col-tag tabular">{player.tag}</span>
      </div>

      <div className="compare-stats-rows">
        {rows.map((stat) => {
          const myVal = side === 'A' ? stat.valA : stat.valB;
          const otherVal = side === 'A' ? stat.valB : stat.valA;
          const myText = side === 'A' ? stat.textA : stat.textB;
          const isWinner = myVal > otherVal;

          return (
            <div key={`${side}-${stat.label}`} className="compare-stat-row tabular">
              <span className="compare-stat-row-label">{stat.label}</span>
              <span
                className={`compare-stat-row-value ${
                  isWinner ? 'is-winner' : ''
                }`}
              >
                {myText}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function CompareSlotCard({
  label,
  tagInput,
  onTagInputChange,
  onLookup,
  loading,
  error,
  bundle,
  bookmarks = [],
}) {
  const [thFailed, setThFailed] = useState(false);
  const player = bundle?.player || null;
  const thUrl = player ? getTownHallIconUrl(player.townHallLevel) : '';

  useEffect(() => {
    setThFailed(false);
  }, [player?.townHallLevel]);

  function handleSubmit(e) {
    e.preventDefault();
    if (!tagInput.trim()) return;
    onLookup(tagInput);
  }

  return (
    <div className="compare-slot-card">
      <div className="compare-slot-head">
        <span className="kpi-kicker">{label}</span>
        {player && (
          <span className="compare-slot-th-badge tabular">
            TH{player.townHallLevel} · BH{player.builderHallLevel || 1}
          </span>
        )}
      </div>

      <form onSubmit={handleSubmit} className="compare-slot-form">
        <div className="input-with-icon compare-slot-input-wrap">
          <Hash size={15} className="field-icon" />
          <input
            type="text"
            className="verify-input compare-tag-input tabular"
            placeholder="Player #TAG (e.g. #QCGYRYU2L)"
            value={tagInput}
            onChange={(e) =>
              onTagInputChange(
                e.target.value.toUpperCase().replace(/[^#0-9A-Z]/g, '')
              )
            }
            autoCapitalize="characters"
            spellCheck={false}
            required
          />
        </div>
        <button
          type="submit"
          className="btn-outline compare-load-btn"
          disabled={loading || !tagInput.trim()}
        >
          {loading ? <Loader2 size={15} className="spin" /> : <Search size={15} />}
          <span>{loading ? 'Loading' : 'Load'}</span>
        </button>
      </form>

      {bookmarks.length > 0 && (
        <div className="compare-quick-tags">
          {bookmarks.slice(0, 4).map((bm) => (
            <button
              key={`${label}-${bm.tag}`}
              type="button"
              className={`compare-quick-chip tabular ${
                player?.tag === bm.tag ? 'active' : ''
              }`}
              onClick={() => {
                onTagInputChange(bm.tag);
                onLookup(bm.tag);
              }}
            >
              {bm.name} ({bm.tag})
            </button>
          ))}
        </div>
      )}

      {error && (
        <div className="status-banner error" style={{ marginTop: 10, marginBottom: 0 }}>
          <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>{error}</div>
        </div>
      )}

      {player && (
        <div className="compare-player-preview">
          <div className="th-emblem" style={{ width: 48, height: 48 }}>
            {thUrl && !thFailed ? (
              <img
                src={thUrl}
                alt={`TH${player.townHallLevel}`}
                className="th-img"
                onError={() => setThFailed(true)}
              />
            ) : (
              <span className="th-fallback tabular">TH{player.townHallLevel}</span>
            )}
          </div>
          <div className="compare-player-meta">
            <div className="compare-player-name-row">
              <span className="compare-player-name">{player.name}</span>
              <span className="compare-player-tag tabular">{player.tag}</span>
            </div>
            <div className="compare-player-sub tabular">
              {player.clan ? player.clan.name : 'No Clan'} · Exp {player.expLevel} ·{' '}
              {bundle.summary.timePercent.toFixed(1)}% account
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const UNIT_TABS = [
  { id: 'all', label: 'All Units' },
  { id: 'heroes', label: 'Heroes' },
  { id: 'pets', label: 'Pets' },
  { id: 'equipment', label: 'Equipment' },
  { id: 'troops', label: 'Troops' },
  { id: 'spells', label: 'Spells' },
  { id: 'builder', label: 'Builder Base' },
];

export default function CompareView({
  initialPlayerA,
  bookmarks = [],
}) {
  const [tagA, setTagA] = useState(() => initialPlayerA?.tag || '');
  const [tagB, setTagB] = useState('');
  const [playerA, setPlayerA] = useState(() => initialPlayerA || null);
  const [playerB, setPlayerB] = useState(null);
  const [loadingA, setLoadingA] = useState(false);
  const [loadingB, setLoadingB] = useState(false);
  const [errorA, setErrorA] = useState('');
  const [errorB, setErrorB] = useState('');
  const [targetMode, setTargetMode] = useState('th');
  const [metricMode, setMetricMode] = useState('time');
  const [unitTab, setUnitTab] = useState('all');
  const [diffOnly, setDiffOnly] = useState(false);

  // If user loads a player in Player tab before visiting Compare (with empty Slot A), sync it once
  useEffect(() => {
    if (!playerA && initialPlayerA) {
      setPlayerA(initialPlayerA);
      setTagA(initialPlayerA.tag);
    }
  }, [initialPlayerA, playerA]);

  async function lookupPlayer(slot, rawTag) {
    const clean = rawTag.trim().toUpperCase().replace(/^#+/, '');
    if (!clean) return;
    const fullTag = `#${clean}`;

    if (slot === 'A') {
      setLoadingA(true);
      setErrorA('');
    } else {
      setLoadingB(true);
      setErrorB('');
    }

    try {
      const res = await fetch('/api/players/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tag: fullTag, apiToken: '' }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Could not load ${fullTag}.`);
      }
      if (slot === 'A') {
        setPlayerA(data.player);
        setTagA(data.player.tag);
      } else {
        setPlayerB(data.player);
        setTagB(data.player.tag);
      }
    } catch (err) {
      if (slot === 'A') {
        setErrorA(err.message || 'Lookup failed.');
      } else {
        setErrorB(err.message || 'Lookup failed.');
      }
    } finally {
      if (slot === 'A') setLoadingA(false);
      else setLoadingB(false);
    }
  }

  const bundleA = useMemo(
    () => buildPlayerBundle(playerA, targetMode),
    [playerA, targetMode]
  );
  const bundleB = useMemo(
    () => buildPlayerBundle(playerB, targetMode),
    [playerB, targetMode]
  );

  const singleStatsRows = useMemo(() => {
    if (!bundleA || !bundleB) return [];
    const a = bundleA.player;
    const b = bundleB.player;

    const leagueA = a.league?.name || a.leagueTier?.name || 'Unranked';
    const leagueB = b.league?.name || b.leagueTier?.name || 'Unranked';

    return [
      {
        label: 'Account Progress',
        valA: bundleA.summary.timePercent,
        valB: bundleB.summary.timePercent,
        textA: `${bundleA.summary.timePercent.toFixed(2)}%`,
        textB: `${bundleB.summary.timePercent.toFixed(2)}%`,
      },
      {
        label: 'Town Hall Level',
        valA: Number(a.townHallLevel) || 0,
        valB: Number(b.townHallLevel) || 0,
        textA: `TH ${a.townHallLevel || 0}`,
        textB: `TH ${b.townHallLevel || 0}`,
      },
      {
        label: 'Builder Hall Level',
        valA: Number(a.builderHallLevel) || 0,
        valB: Number(b.builderHallLevel) || 0,
        textA: `BH ${a.builderHallLevel || 1}`,
        textB: `BH ${b.builderHallLevel || 1}`,
      },
      {
        label: 'Experience Level',
        valA: Number(a.expLevel) || 0,
        valB: Number(b.expLevel) || 0,
        textA: `${a.expLevel || 0}`,
        textB: `${b.expLevel || 0}`,
      },
      {
        label: 'Home Trophies',
        valA: Number(a.trophies) || 0,
        valB: Number(b.trophies) || 0,
        textA: `${Number(a.trophies || 0).toLocaleString()} (${leagueA})`,
        textB: `${Number(b.trophies || 0).toLocaleString()} (${leagueB})`,
      },
      {
        label: 'All-Time Best Trophies',
        valA: Number(a.bestTrophies) || 0,
        valB: Number(b.bestTrophies) || 0,
        textA: Number(a.bestTrophies || 0).toLocaleString(),
        textB: Number(b.bestTrophies || 0).toLocaleString(),
      },
      {
        label: 'Builder Base Trophies',
        valA: Number(a.builderBaseTrophies) || 0,
        valB: Number(b.builderBaseTrophies) || 0,
        textA: Number(a.builderBaseTrophies || 0).toLocaleString(),
        textB: Number(b.builderBaseTrophies || 0).toLocaleString(),
      },
      {
        label: 'War Stars',
        valA: Number(a.warStars) || 0,
        valB: Number(b.warStars) || 0,
        textA: Number(a.warStars || 0).toLocaleString(),
        textB: Number(b.warStars || 0).toLocaleString(),
      },
      {
        label: 'Attack Wins (Season)',
        valA: Number(a.attackWins) || 0,
        valB: Number(b.attackWins) || 0,
        textA: Number(a.attackWins || 0).toLocaleString(),
        textB: Number(b.attackWins || 0).toLocaleString(),
      },
      {
        label: 'Defense Wins (Season)',
        valA: Number(a.defenseWins) || 0,
        valB: Number(b.defenseWins) || 0,
        textA: Number(a.defenseWins || 0).toLocaleString(),
        textB: Number(b.defenseWins || 0).toLocaleString(),
      },
      {
        label: 'Troops Donated (Season)',
        valA: Number(a.donations) || 0,
        valB: Number(b.donations) || 0,
        textA: Number(a.donations || 0).toLocaleString(),
        textB: Number(b.donations || 0).toLocaleString(),
      },
      {
        label: 'Troops Received (Season)',
        valA: Number(a.donationsReceived) || 0,
        valB: Number(b.donationsReceived) || 0,
        textA: Number(a.donationsReceived || 0).toLocaleString(),
        textB: Number(b.donationsReceived || 0).toLocaleString(),
      },
      {
        label: 'Clan Capital Contributions',
        valA: Number(a.clanCapitalContributions) || 0,
        valB: Number(b.clanCapitalContributions) || 0,
        textA: formatCompact(a.clanCapitalContributions || 0),
        textB: formatCompact(b.clanCapitalContributions || 0),
      },
      {
        label: 'Achievement Stars',
        valA: bundleA.achievementStars,
        valB: bundleB.achievementStars,
        textA: `${bundleA.achievementStars} / ${bundleA.maxAchievementStars}`,
        textB: `${bundleB.achievementStars} / ${bundleB.maxAchievementStars}`,
      },
    ];
  }, [bundleA, bundleB]);

  const unitComparisons = useMemo(() => {
    if (!bundleA || !bundleB) return [];

    const buckets = [
      {
        group: 'heroes',
        itemsA: bundleA.categories.heroesHome,
        itemsB: bundleB.categories.heroesHome,
      },
      {
        group: 'pets',
        itemsA: bundleA.categories.pets,
        itemsB: bundleB.categories.pets,
      },
      {
        group: 'equipment',
        itemsA: bundleA.categories.heroEquipment,
        itemsB: bundleB.categories.heroEquipment,
      },
      {
        group: 'troops',
        itemsA: [
          ...bundleA.categories.elixirTroops,
          ...bundleA.categories.darkTroops,
          ...bundleA.categories.siegeMachines,
        ],
        itemsB: [
          ...bundleB.categories.elixirTroops,
          ...bundleB.categories.darkTroops,
          ...bundleB.categories.siegeMachines,
        ],
      },
      {
        group: 'spells',
        itemsA: [
          ...bundleA.categories.elixirSpells,
          ...bundleA.categories.darkSpells,
        ],
        itemsB: [
          ...bundleB.categories.elixirSpells,
          ...bundleB.categories.darkSpells,
        ],
      },
      {
        group: 'builder',
        itemsA: [
          ...bundleA.categories.heroesBuilder,
          ...bundleA.categories.builderTroops,
        ],
        itemsB: [
          ...bundleB.categories.heroesBuilder,
          ...bundleB.categories.builderTroops,
        ],
      },
    ];

    const rows = [];
    for (const bucket of buckets) {
      if (unitTab !== 'all' && unitTab !== bucket.group) continue;
      const mapA = new Map(bucket.itemsA.map((x) => [x.name, x]));
      const mapB = new Map(bucket.itemsB.map((x) => [x.name, x]));
      const names = [...new Set([...mapA.keys(), ...mapB.keys()])];

      for (const name of names) {
        const aItem = mapA.get(name) || null;
        const bItem = mapB.get(name) || null;
        const lvlA = Number(aItem?.level) || 0;
        const lvlB = Number(bItem?.level) || 0;
        if (diffOnly && lvlA === lvlB) continue;

        rows.push({
          key: `${bucket.group}-${name}`,
          name,
          sample: aItem || bItem,
          lvlA,
          maxA: Number(aItem?.maxLevel) || 0,
          lvlB,
          maxB: Number(bItem?.maxLevel) || 0,
          unlockedA: Boolean(aItem),
          unlockedB: Boolean(bItem),
        });
      }
    }
    return rows;
  }, [bundleA, bundleB, unitTab, diffOnly]);

  const bothReady = Boolean(bundleA && bundleB);

  return (
    <div className="compare-page">
      {/* Player Picker Header */}
      <section className="panel compare-picker-panel" aria-label="Compare Players">
        <div className="panel-header" style={{ marginBottom: 16 }}>
          <div>
            <h2 className="panel-title">Compare Players</h2>
            <p className="panel-sub">
              Compare category progress, profile records, and every hero, pet,
              equipment, troop, and spell side by side.
            </p>
          </div>

          <div className="controls-row">
            <div className="segmented-control" role="group" aria-label="Max level basis">
              <button
                type="button"
                className={`segment-btn ${targetMode === 'th' ? 'active' : ''}`}
                onClick={() => setTargetMode('th')}
              >
                Own TH Max
              </button>
              <button
                type="button"
                className={`segment-btn ${targetMode === 'global' ? 'active' : ''}`}
                onClick={() => setTargetMode('global')}
              >
                Full Game Max
              </button>
            </div>
          </div>
        </div>

        <div className="compare-slots-grid">
          <CompareSlotCard
            label="PLAYER A"
            tagInput={tagA}
            onTagInputChange={setTagA}
            onLookup={(t) => lookupPlayer('A', t)}
            loading={loadingA}
            error={errorA}
            bundle={bundleA}
            bookmarks={bookmarks}
          />
          <CompareSlotCard
            label="PLAYER B"
            tagInput={tagB}
            onTagInputChange={setTagB}
            onLookup={(t) => lookupPlayer('B', t)}
            loading={loadingB}
            error={errorB}
            bundle={bundleB}
            bookmarks={bookmarks}
          />
        </div>
      </section>

      {!bothReady ? (
        <section className="panel" aria-label="Compare Empty State">
          <div className="empty-state">
            Load both <strong>Player A</strong> and <strong>Player B</strong> tags
            above to view the full side-by-side comparison.
          </div>
        </section>
      ) : (
        <>
          {/* 1. First Section: All Player A categories under Player A, Player B under Player B */}
          <section
            className="th-progress-panel"
            aria-label="Category Progress Comparison"
          >
            <div className="th-progress-header">
              <h3 className="th-progress-kicker">
                CATEGORY PROGRESS COMPARISON
              </h3>

              <div className="th-metric-tabs" role="tablist" aria-label="Metric mode">
                <button
                  type="button"
                  role="tab"
                  aria-selected={metricMode === 'time'}
                  className={`th-metric-tab ${metricMode === 'time' ? 'active' : ''}`}
                  onClick={() => setMetricMode('time')}
                >
                  BY TIME
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={metricMode === 'levels'}
                  className={`th-metric-tab ${metricMode === 'levels' ? 'active' : ''}`}
                  onClick={() => setMetricMode('levels')}
                >
                  BY LEVELS
                </button>
              </div>
            </div>

            <div className="compare-two-cols">
              <PlayerCategoryColumn
                bundle={bundleA}
                otherBundle={bundleB}
                metricMode={metricMode}
              />
              <PlayerCategoryColumn
                bundle={bundleB}
                otherBundle={bundleA}
                metricMode={metricMode}
              />
            </div>
          </section>

          {/* 2. Profile & Combat Single Stats — Player A column vs Player B column */}
          <section
            className="panel"
            style={{ marginBottom: 24 }}
            aria-label="Profile and Combat Stats Comparison"
          >
            <div className="panel-header">
              <div>
                <h3 className="panel-title">Profile &amp; Combat Stats</h3>
                <p className="panel-sub">
                  Town Hall, trophy, war, donation, and achievement records for
                  each player.
                </p>
              </div>
            </div>

            <div className="compare-two-cols">
              <PlayerStatsColumn
                player={playerA}
                rows={singleStatsRows}
                side="A"
              />
              <PlayerStatsColumn
                player={playerB}
                rows={singleStatsRows}
                side="B"
              />
            </div>
          </section>

          {/* 3. Unit-by-Unit Level Comparison */}
          <section className="panel" aria-label="Unit by Unit Comparison">
            <div className="panel-header">
              <div>
                <h3 className="panel-title">Every Item Level Comparison</h3>
                <p className="panel-sub">
                  Compare every single hero, pet, equipment piece, troop, and spell
                  level.
                </p>
              </div>

              <div className="controls-row">
                <button
                  type="button"
                  className={`btn-outline compare-diff-btn ${diffOnly ? 'active' : ''}`}
                  onClick={() => setDiffOnly((d) => !d)}
                  aria-pressed={diffOnly}
                >
                  {diffOnly ? 'Showing Differences' : 'Differences Only'}
                </button>
              </div>
            </div>

            <div className="tabs-bar" role="tablist" aria-label="Unit category filter">
              {UNIT_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={unitTab === tab.id}
                  className={`tab-btn ${unitTab === tab.id ? 'active' : ''}`}
                  onClick={(e) => {
                    setUnitTab(tab.id);
                    e.currentTarget.scrollIntoView({
                      behavior: 'smooth',
                      inline: 'nearest',
                      block: 'nearest',
                    });
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {unitComparisons.length === 0 ? (
              <div className="empty-state">
                No differences found in this category.
              </div>
            ) : (
              <div className="compare-table compare-unit-table">
                <div className="compare-table-head compare-unit-head">
                  <span>Item</span>
                  <span>{playerA.name}</span>
                  <span>{playerB.name}</span>
                  <span>Diff</span>
                </div>

                {unitComparisons.map((row) => {
                  const diff = row.lvlA - row.lvlB;
                  const diffText =
                    diff === 0
                      ? 'Equal'
                      : diff > 0
                        ? `${playerA.name} +${diff}`
                        : `${playerB.name} +${Math.abs(diff)}`;

                  return (
                    <div key={row.key} className="compare-unit-row tabular">
                      <div className="compare-unit-item">
                        <ItemIcon
                          name={row.name}
                          kind={row.sample?.itemKind}
                          item={row.sample}
                          size={32}
                        />
                        <span className="compare-unit-name">{row.name}</span>
                      </div>

                      <div
                        className={`compare-unit-lvl ${
                          diff > 0 ? 'is-winner' : ''
                        }`}
                      >
                        <span className="compare-mobile-player">
                          {playerA.name}:{' '}
                        </span>
                        {row.unlockedA ? `${row.lvlA}/${row.maxA}` : 'Locked'}
                      </div>

                      <div
                        className={`compare-unit-lvl ${
                          diff < 0 ? 'is-winner' : ''
                        }`}
                      >
                        <span className="compare-mobile-player">
                          {playerB.name}:{' '}
                        </span>
                        {row.unlockedB ? `${row.lvlB}/${row.maxB}` : 'Locked'}
                      </div>

                      <div
                        className={`compare-unit-diff ${
                          diff === 0 ? 'is-equal' : 'is-lead'
                        }`}
                      >
                        {diffText}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Globe,
  Loader2,
  RefreshCw,
  Search,
  Shield,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { formatCompact } from '../data/cocCatalog.js';
import { getTownHallIconUrl } from '../data/cocIcons.js';

const CATEGORY_TABS = [
  { id: 'top-players', label: 'Top Players' },
  { id: 'top-clans', label: 'Top Clans' },
  { id: 'top-townhalls', label: 'Townhalls' },
];

const PLAYER_MODES = [
  { id: 'home', label: 'Home Village' },
  { id: 'builder', label: 'Builder Base' },
];

const CLAN_MODES = [
  { id: 'home', label: 'Clan Points' },
  { id: 'builder', label: 'Builder Base' },
  { id: 'capital', label: 'Clan Capital' },
];

function RankDeltaBadge({ rank, previousRank }) {
  if (!rank || !previousRank) return null;
  const diff = previousRank - rank;
  if (diff > 0) {
    return (
      <span className="rank-delta up" title={`Up ${diff} from #${previousRank}`}>
        ▲{diff}
      </span>
    );
  }
  if (diff < 0) {
    return (
      <span className="rank-delta down" title={`Down ${Math.abs(diff)} from #${previousRank}`}>
        ▼{Math.abs(diff)}
      </span>
    );
  }
  return <span className="rank-delta same">—</span>;
}

function TownHallMiniIcon({ level }) {
  const [failed, setFailed] = useState(false);
  const src = getTownHallIconUrl(level);
  if (!src || failed) return null;
  return (
    <img
      src={src}
      alt={`TH${level}`}
      className="rankings-th-icon"
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}

function TownHallStepper({ townHalls, value, onChange }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const wrapRef = useRef(null);

  const options = useMemo(
    () => [
      { id: 'all', label: 'All TH', level: null },
      ...townHalls.map((g) => ({
        id: String(g.level),
        label: `TH${g.level}`,
        level: g.level,
      })),
    ],
    [townHalls]
  );

  const currentIdx = Math.max(
    0,
    options.findIndex((o) => o.id === String(value))
  );
  const currentOpt = options[currentIdx] || { id: 'all', label: 'All TH', level: null };

  useEffect(() => {
    if (!menuOpen) return;
    function handlePointerDown(event) {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    }
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  function handleStep(delta) {
    const nextIdx = currentIdx + delta;
    if (nextIdx >= 0 && nextIdx < options.length) {
      onChange(options[nextIdx].id);
    }
  }

  return (
    <div className="rankings-th-stepper-wrap" ref={wrapRef}>
      <div className="rankings-th-stepper" role="group" aria-label="Town Hall selector">
        <button
          type="button"
          className="rankings-th-arrow"
          onClick={() => handleStep(-1)}
          disabled={currentIdx <= 0}
          aria-label="Previous Town Hall"
        >
          <ChevronLeft size={16} aria-hidden="true" />
        </button>

        <button
          type="button"
          className={`rankings-th-current ${menuOpen ? 'open' : ''}`}
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-expanded={menuOpen}
          aria-haspopup="listbox"
          aria-label="Select Town Hall level"
        >
          {currentOpt.level ? <TownHallMiniIcon level={currentOpt.level} /> : null}
          <span className="tabular">{currentOpt.label}</span>
          <ChevronDown
            size={14}
            className={`primary-mode-chevron ${menuOpen ? 'open' : ''}`}
            aria-hidden="true"
          />
        </button>

        <button
          type="button"
          className="rankings-th-arrow"
          onClick={() => handleStep(1)}
          disabled={currentIdx >= options.length - 1}
          aria-label="Next Town Hall"
        >
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </div>

      {menuOpen && (
        <div
          className="rankings-th-popover"
          role="listbox"
          aria-label="Choose Town Hall"
        >
          <div className="rankings-th-grid">
            {options.map((opt) => {
              const isSelected = opt.id === String(value);
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  className={`rankings-th-grid-btn ${isSelected ? 'selected' : ''}`}
                  onClick={() => {
                    onChange(opt.id);
                    setMenuOpen(false);
                  }}
                >
                  {opt.level ? <TownHallMiniIcon level={opt.level} /> : null}
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function LocationDropdown({ locations, value, onChange }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const wrapRef = useRef(null);
  const inputRef = useRef(null);

  const selectedLabel =
    locations.find((l) => l.id === value)?.name || 'Global';

  const filteredLocations = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return locations;
    return locations.filter((l) => l.name.toLowerCase().includes(q));
  }, [locations, search]);

  useEffect(() => {
    if (!open) return;
    const focusTimer = setTimeout(() => {
      inputRef.current?.focus();
    }, 10);

    function handlePointerDown(event) {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) {
        setOpen(false);
      }
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    }
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      clearTimeout(focusTimer);
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  function handleSelect(id) {
    onChange(id);
    setOpen(false);
    setSearch('');
  }

  return (
    <div className="rankings-loc-dropdown" ref={wrapRef}>
      <button
        type="button"
        className={`rankings-loc-btn ${open ? 'open' : ''}`}
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label="Ranking location"
      >
        <span className="rankings-loc-btn-left">
          <Globe size={14} className="rankings-loc-globe" aria-hidden="true" />
          <span className="rankings-loc-btn-text">{selectedLabel}</span>
        </span>
        <ChevronDown
          size={14}
          className={`primary-mode-chevron ${open ? 'open' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          className="rankings-loc-popover"
          role="listbox"
          aria-label="Choose ranking location"
        >
          <div className="rankings-loc-search-wrap">
            <Search size={14} className="rankings-loc-search-icon" aria-hidden="true" />
            <input
              ref={inputRef}
              type="text"
              className="rankings-loc-search-input"
              placeholder="Search country or region..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search locations"
              autoComplete="off"
              spellCheck={false}
            />
            {search && (
              <button
                type="button"
                className="rankings-loc-clear-btn"
                onClick={() => {
                  setSearch('');
                  inputRef.current?.focus();
                }}
                aria-label="Clear location search"
              >
                <X size={13} aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="rankings-loc-options">
            {filteredLocations.length === 0 ? (
              <div className="rankings-loc-empty">No matching locations</div>
            ) : (
              filteredLocations.map((loc) => {
                const isSelected = loc.id === value;
                return (
                  <button
                    key={loc.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={`rankings-loc-option ${isSelected ? 'selected' : ''}`}
                    onClick={() => handleSelect(loc.id)}
                  >
                    <span className="rankings-loc-option-name">{loc.name}</span>
                    {isSelected && <Check size={14} aria-hidden="true" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function TopRankingsView({
  category,
  onCategoryChange,
  onSelectPlayer,
  onSelectClan,
}) {
  const [meta, setMeta] = useState({
    liveSeasonLabel: 'Live Season',
    latestArchiveId: '',
    locations: [{ id: 'global', name: 'Global' }],
  });
  const [locationId, setLocationId] = useState('global');
  const [playerMode, setPlayerMode] = useState('home');
  const [clanMode, setClanMode] = useState('home');
  const [selectedTh, setSelectedTh] = useState('19');

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);
  const latestArchiveIdRef = useRef('');
  const clientCacheRef = useRef(new Map());
  const handledRefreshRef = useRef(0);

  const currentKey =
    category === 'top-clans'
      ? `clans:${locationId}:${clanMode}`
      : category === 'top-townhalls'
        ? `th:${locationId}`
        : `players:${locationId}:${playerMode}`;

  const loadMeta = useCallback(async (forceRefresh = false) => {
    try {
      const res = await fetch(
        `/api/rankings/meta${forceRefresh ? '?refresh=1' : ''}`
      );
      if (!res.ok) return;
      const body = await res.json();
      const nextLatest = body.latestArchiveId || '';
      const seasonRolledOver =
        latestArchiveIdRef.current &&
        nextLatest &&
        latestArchiveIdRef.current !== nextLatest;
      latestArchiveIdRef.current = nextLatest;
      setMeta({
        liveSeasonLabel: body.liveSeasonLabel || 'Live Season',
        latestArchiveId: nextLatest,
        locations:
          Array.isArray(body.locations) && body.locations.length
            ? body.locations
            : [{ id: 'global', name: 'Global' }],
      });
      if (seasonRolledOver) {
        clientCacheRef.current.clear();
        setRefreshTick((t) => t + 1);
      }
    } catch {
      // keep existing metadata on transient failure
    }
  }, []);

  useEffect(() => {
    loadMeta(false);
    const interval = setInterval(() => {
      loadMeta(false);
    }, 5 * 60 * 1000);
    function handleFocus() {
      loadMeta(false);
    }
    window.addEventListener('focus', handleFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', handleFocus);
    };
  }, [loadMeta]);

  useEffect(() => {
    let active = true;
    let deepTimer = null;

    const isManualRefresh = refreshTick !== handledRefreshRef.current;
    handledRefreshRef.current = refreshTick;

    const cached = clientCacheRef.current.get(currentKey);
    const hasFreshClientCache =
      !isManualRefresh &&
      cached &&
      Date.now() - cached.fetchedAt < 3 * 60 * 1000 &&
      !cached.payload?.deepPending;

    if (cached) {
      setData(cached.payload);
      setLoading(false);
    } else if (data?._key !== currentKey) {
      setData(null);
      setLoading(true);
    }

    if (hasFreshClientCache) {
      setRefreshing(false);
      return () => {
        active = false;
      };
    }

    function buildUrl(forceRefresh) {
      const forceParam = forceRefresh ? '&refresh=1' : '';
      if (category === 'top-clans') {
        return `/api/rankings/clans?locationId=${encodeURIComponent(
          locationId
        )}&mode=${encodeURIComponent(clanMode)}&limit=100${forceParam}`;
      }
      if (category === 'top-townhalls') {
        return `/api/rankings/townhalls?locationId=${encodeURIComponent(
          locationId
        )}${forceParam}`;
      }
      return `/api/rankings/players?locationId=${encodeURIComponent(
        locationId
      )}&mode=${encodeURIComponent(playerMode)}&limit=100${forceParam}`;
    }

    async function fetchRankings({ force = false, silent = false } = {}) {
      if (!silent) {
        if (cached || data?._key === currentKey) {
          setRefreshing(true);
        } else {
          setLoading(true);
        }
        setError('');
      }

      try {
        const res = await fetch(buildUrl(force));
        const body = await res.json();
        if (!res.ok) {
          throw new Error(body.error || 'Could not load Clash of Clans rankings.');
        }
        if (!active) return;

        const taggedPayload = { ...body, _key: currentKey };
        clientCacheRef.current.set(currentKey, {
          fetchedAt: Date.now(),
          payload: taggedPayload,
        });
        setData(taggedPayload);

        if (category === 'top-townhalls') {
          setSelectedTh((prev) => {
            const available = (body.townHalls || []).map((t) => String(t.level));
            if (prev === 'all' || available.includes(prev)) return prev;
            return available[0] || 'all';
          });

          // If Stage 2 background scan is still running on server, silently sync full pool once ready
          if (body.deepPending) {
            deepTimer = setTimeout(() => {
              if (active) fetchRankings({ force: false, silent: true });
            }, 4000);
          }
        }
      } catch (err) {
        if (!active || silent) return;
        setError(err.message || 'Could not load rankings.');
      } finally {
        if (active && !silent) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    }

    fetchRankings({ force: isManualRefresh, silent: false });
    return () => {
      active = false;
      if (deepTimer) clearTimeout(deepTimer);
    };
  }, [
    currentKey,
    category,
    locationId,
    playerMode,
    clanMode,
    refreshTick,
  ]);

  const townHallGroups = useMemo(
    () => (category === 'top-townhalls' && Array.isArray(data?.townHalls) ? data.townHalls : []),
    [category, data]
  );

  const displayedTownHallPlayers = useMemo(() => {
    if (category !== 'top-townhalls') return [];
    if (selectedTh === 'all') {
      return townHallGroups
        .flatMap((group) => group.players || [])
        .sort(
          (a, b) =>
            (b.trophies || 0) - (a.trophies || 0) ||
            (b.townHallLevel || 0) - (a.townHallLevel || 0) ||
            (b.donations || 0) - (a.donations || 0)
        )
        .slice(0, 100);
    }
    const target = townHallGroups.find((g) => String(g.level) === String(selectedTh));
    return target?.players || [];
  }, [category, townHallGroups, selectedTh]);

  function handleManualRefresh() {
    setRefreshTick((t) => t + 1);
  }

  const activeSeasonLabel = data?.seasonLabel || meta.liveSeasonLabel;
  const locationName =
    meta.locations.find((l) => l.id === locationId)?.name || 'Global';

  return (
    <div className="rankings-view">
      <section className="panel rankings-header-panel" aria-label="Top Rankings Header">
        <div className="rankings-header-top">
          <div className="rankings-title-block">
            <div className="rankings-kicker-row">
              <span className="rankings-season-pill">
                <Calendar size={13} aria-hidden="true" />
                <span>{activeSeasonLabel}</span>
              </span>
              <span className="rankings-auto-note">
                Auto-updates with Clash of Clans seasons
              </span>
            </div>
            <h2 className="panel-title rankings-main-title">
              {category === 'top-players' && 'Top Players'}
              {category === 'top-clans' && 'Top Clans'}
              {category === 'top-townhalls' && 'Townhall Rankings'}
            </h2>
            <p className="panel-sub">
              {category === 'top-players' &&
                `Live trophy standings for ${locationName} powered by Clash of Clans API. Click any player to open their tracker.`}
              {category === 'top-clans' &&
                `Live clan leaderboards for ${locationName}. Click any clan to open its full roster and stats.`}
              {category === 'top-townhalls' &&
                `Top players ranked by Town Hall level in ${locationName}. Click any player to open their tracker.`}
            </p>
          </div>

          <button
            type="button"
            className="btn-outline rankings-refresh-btn"
            onClick={handleManualRefresh}
            disabled={loading || refreshing}
          >
            <RefreshCw
              size={15}
              className={loading || refreshing ? 'spin' : ''}
              aria-hidden="true"
            />
            <span>{loading || refreshing ? 'Syncing...' : 'Refresh'}</span>
          </button>
        </div>

        <div className="rankings-category-bar" role="tablist" aria-label="Top Rankings sections">
          {CATEGORY_TABS.map((tab, idx) => {
            const isActive = category === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`rankings-category-btn ${isActive ? 'active' : ''}`}
                onClick={() => onCategoryChange(tab.id)}
              >
                <span className="rankings-category-num">{idx + 1}.</span>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="rankings-filters-bar">
          {category === 'top-players' && (
            <div className="segmented-control rankings-mode-control" role="group" aria-label="Village ranking mode">
              {PLAYER_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`segment-btn ${playerMode === m.id ? 'active' : ''}`}
                  onClick={() => setPlayerMode(m.id)}
                  aria-pressed={playerMode === m.id}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}

          {category === 'top-clans' && (
            <div className="rankings-pills-scroll">
              <div className="segmented-control rankings-mode-control" role="group" aria-label="Clan ranking mode">
                {CLAN_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className={`segment-btn ${clanMode === m.id ? 'active' : ''}`}
                    onClick={() => setClanMode(m.id)}
                    aria-pressed={clanMode === m.id}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {category === 'top-townhalls' && (
            <TownHallStepper
              townHalls={townHallGroups}
              value={selectedTh}
              onChange={setSelectedTh}
            />
          )}

          <div className="rankings-select-group">
            <LocationDropdown
              locations={meta.locations}
              value={locationId}
              onChange={setLocationId}
            />
          </div>
        </div>
      </section>

      {error && (
        <div className="status-banner error" role="alert">
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>{error}</div>
        </div>
      )}

      {loading ? (
        <section className="panel">
          <div className="clan-loading-state">
            <Loader2 size={20} className="spin" />
            <span>Loading seasonal Clash of Clans rankings...</span>
          </div>
        </section>
      ) : category === 'top-players' ? (
        <section className="panel rankings-table-panel" aria-label="Top Players Leaderboard">
          <div className="rankings-list">
            <div className="rankings-players-head">
              <span>Rank</span>
              <span>Player</span>
              <span>Clan</span>
              <span className="align-right">
                {playerMode === 'builder' ? 'BB Trophies' : 'Trophies'}
              </span>
              <span className="align-right">Wins</span>
            </div>

            {(data?.items || []).map((item) => {
              const trophies =
                playerMode === 'builder'
                  ? item.builderBaseTrophies ?? item.trophies ?? 0
                  : item.trophies ?? 0;
              const leagueIcon =
                item.leagueTier?.iconUrls?.small || item.league?.iconUrls?.small;
              return (
                <div key={`${item.tag}-${item.rank}`} className="rankings-players-row">
                  <div className="rankings-rank-cell tabular">
                    <span className={`rankings-rank-num ${item.rank <= 3 ? `top-${item.rank}` : ''}`}>
                      #{item.rank}
                    </span>
                    <RankDeltaBadge rank={item.rank} previousRank={item.previousRank} />
                  </div>

                  <div className="rankings-entity-cell">
                    {leagueIcon && (
                      <img src={leagueIcon} alt="" className="rankings-league-icon" loading="lazy" />
                    )}
                    <button
                      type="button"
                      className="rankings-entity-link"
                      onClick={() => onSelectPlayer?.(item.tag)}
                    >
                      <span className="rankings-entity-name">{item.name}</span>
                      <span className="rankings-entity-tag tabular">
                        {item.tag}
                        {item.expLevel ? ` · Lv ${item.expLevel}` : ''}
                      </span>
                    </button>
                  </div>

                  <div className="rankings-clan-cell">
                    {item.clan ? (
                      <button
                        type="button"
                        className="rankings-clan-chip"
                        onClick={() => onSelectClan?.(item.clan)}
                      >
                        {item.clan.badgeUrls?.small && (
                          <img
                            src={item.clan.badgeUrls.small}
                            alt=""
                            className="rankings-clan-badge"
                            loading="lazy"
                          />
                        )}
                        <span className="rankings-clan-name">{item.clan.name}</span>
                      </button>
                    ) : (
                      <span className="rankings-muted">No Clan</span>
                    )}
                  </div>

                  <div className="rankings-metric-cell align-right tabular">
                    <span className="rankings-mobile-label">
                      {playerMode === 'builder' ? 'BB:' : 'Trophies:'}
                    </span>
                    <span className="rankings-trophy-val">
                      <Trophy size={13} className="trophy-accent" aria-hidden="true" />
                      {Number(trophies).toLocaleString()}
                    </span>
                  </div>

                  <div className="rankings-wins-cell align-right tabular">
                    <span className="rankings-mobile-label">Wins:</span>
                    <span>
                      {typeof item.attackWins === 'number'
                        ? `${item.attackWins}W`
                        : '—'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : category === 'top-clans' ? (
        <section className="panel rankings-table-panel" aria-label="Top Clans Leaderboard">
          <div className="rankings-list">
            <div className="rankings-clans-head">
              <span>Rank</span>
              <span>Clan</span>
              <span>Location</span>
              <span className="align-right">Members</span>
              <span className="align-right">
                {clanMode === 'builder'
                  ? 'BB Points'
                  : clanMode === 'capital'
                    ? 'Capital Points'
                    : 'Clan Points'}
              </span>
            </div>

            {(data?.items || []).map((clan) => {
              const points =
                clanMode === 'builder'
                  ? clan.clanBuilderBasePoints ?? clan.clanPoints ?? 0
                  : clanMode === 'capital'
                    ? clan.clanCapitalPoints ?? clan.clanPoints ?? 0
                    : clan.clanPoints ?? 0;
              return (
                <button
                  key={`${clan.tag}-${clan.rank}`}
                  type="button"
                  className="rankings-clans-row"
                  onClick={() => onSelectClan?.(clan)}
                >
                  <div className="rankings-rank-cell tabular">
                    <span className={`rankings-rank-num ${clan.rank <= 3 ? `top-${clan.rank}` : ''}`}>
                      #{clan.rank}
                    </span>
                    <RankDeltaBadge rank={clan.rank} previousRank={clan.previousRank} />
                  </div>

                  <div className="rankings-entity-cell">
                    {clan.badgeUrls?.small ? (
                      <img
                        src={clan.badgeUrls.small}
                        alt=""
                        className="rankings-clan-badge-lg"
                        loading="lazy"
                      />
                    ) : (
                      <Shield size={18} aria-hidden="true" />
                    )}
                    <div className="rankings-entity-text">
                      <span className="rankings-entity-name">{clan.name}</span>
                      <span className="rankings-entity-tag tabular">
                        {clan.tag} · Lv {clan.clanLevel || 1}
                      </span>
                    </div>
                  </div>

                  <div className="rankings-loc-cell">
                    {clan.location?.name || 'International'}
                  </div>

                  <div className="rankings-members-cell align-right tabular">
                    <Users size={13} aria-hidden="true" />
                    <span>{clan.members ?? 0}/50</span>
                  </div>

                  <div className="rankings-metric-cell align-right tabular">
                    <span className="rankings-trophy-val">
                      <Trophy size={13} className="trophy-accent" aria-hidden="true" />
                      {Number(points).toLocaleString()}
                    </span>
                    <ChevronRight size={15} className="rankings-row-chevron" aria-hidden="true" />
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      ) : (
        <section className="panel rankings-table-panel" aria-label="Townhalls Leaderboard">
          <div className="rankings-th-summary-strip">
            <div className="rankings-th-stat">
              <span className="kpi-kicker">TOWN HALL</span>
              <span className="kpi-mid tabular">
                {selectedTh === 'all' ? 'All Town Halls' : `Town Hall ${selectedTh}`}
              </span>
            </div>
            <div className="rankings-th-stat">
              <span className="kpi-kicker">TOP TROPHIES</span>
              <span className="kpi-mid tabular">
                {displayedTownHallPlayers[0]
                  ? Number(displayedTownHallPlayers[0].trophies || 0).toLocaleString()
                  : '0'}
              </span>
            </div>
            <div className="rankings-th-stat">
              <span className="kpi-kicker">REGION</span>
              <span className="kpi-mid tabular">{locationName}</span>
            </div>
          </div>

          <div className="rankings-list">
            <div className="rankings-th-head">
              <span>#</span>
              <span>Player</span>
              <span>Town Hall</span>
              <span>Clan</span>
              <span className="align-right">Trophies</span>
              <span className="align-right">Donated</span>
            </div>

            {displayedTownHallPlayers.map((p, index) => (
              <div key={`${p.tag}-${p.townHallLevel}`} className="rankings-th-row">
                <div className="rankings-rank-cell tabular">
                  <span className={`rankings-rank-num ${index < 3 ? `top-${index + 1}` : ''}`}>
                    #{index + 1}
                  </span>
                </div>

                <div className="rankings-entity-cell">
                  <button
                    type="button"
                    className="rankings-entity-link"
                    onClick={() => onSelectPlayer?.(p.tag)}
                  >
                    <span className="rankings-entity-name">{p.name}</span>
                    <span className="rankings-entity-tag tabular">
                      {p.tag}
                      {p.seasonRank ? ` · Global #${p.seasonRank}` : ''}
                    </span>
                  </button>
                </div>

                <div className="rankings-th-badge-cell tabular">
                  <TownHallMiniIcon level={p.townHallLevel} />
                  <span>TH{p.townHallLevel}</span>
                </div>

                <div className="rankings-clan-cell">
                  {p.clan ? (
                    <button
                      type="button"
                      className="rankings-clan-chip"
                      onClick={() => onSelectClan?.(p.clan)}
                    >
                      {p.clan.badgeUrls?.small && (
                        <img
                          src={p.clan.badgeUrls.small}
                          alt=""
                          className="rankings-clan-badge"
                          loading="lazy"
                        />
                      )}
                      <span className="rankings-clan-name">{p.clan.name}</span>
                    </button>
                  ) : (
                    <span className="rankings-muted">No Clan</span>
                  )}
                </div>

                <div className="rankings-metric-cell align-right tabular">
                  <span className="rankings-mobile-label">Trophies:</span>
                  <span className="rankings-trophy-val">
                    <Trophy size={13} className="trophy-accent" aria-hidden="true" />
                    {Number(p.trophies || 0).toLocaleString()}
                  </span>
                </div>

                <div className="rankings-wins-cell align-right tabular">
                  <span className="rankings-mobile-label">Donated:</span>
                  <span>{formatCompact(p.donations || 0)}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

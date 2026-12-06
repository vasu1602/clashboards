import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, Calculator, ChevronDown, Menu, Shield, Trophy, User } from 'lucide-react';
import HeaderBar from './components/HeaderBar.jsx';
import VerificationGate from './components/VerificationGate.jsx';
import PlayerHeroBanner from './components/PlayerHeroBanner.jsx';
import ProgressAtTownHall from './components/ProgressAtTownHall.jsx';
import ActiveBuildersAndLab from './components/ActiveBuildersAndLab.jsx';
import UpgradeProgressSection from './components/UpgradeProgressSection.jsx';
import ApiSetupModal from './components/ApiSetupModal.jsx';
import ClanProfilePage from './components/ClanProfilePage.jsx';
import ClanSearchView from './components/ClanSearchView.jsx';
import CompareView from './components/CompareView.jsx';
import TopRankingsView from './components/TopRankingsView.jsx';
import VillageImportModal from './components/VillageImportModal.jsx';
import WallCalculatorView from './components/WallCalculatorView.jsx';
import { categorizePlayerUnits } from './data/cocCatalog.js';
import {
  getAccountTimeAndHeroSummary,
  getCategoryProgressBreakdown,
} from './data/upgradeLookup.js';
import { parseVillageExportJson } from './data/villageParser.js';

const BOOKMARKS_KEY = 'clashpulse_saved_players_v1';
const ACTIVE_SESSION_KEY = 'clashboards_last_verified_v1';
const THEME_KEY = 'clashboards_theme_v1';
const VILLAGE_EXPORTS_KEY = 'clashboards_village_exports_v1';

// Extra categorized sections inside the navigation dropdown beside Compare
const TOP_RANKINGS_ITEMS = [
  { id: 'top-players', label: 'Top Players' },
  { id: 'top-clans', label: 'Top Clans' },
  { id: 'top-townhalls', label: 'Townhalls' },
];

function readJsonStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJsonStorage(key, value) {
  try {
    if (value == null) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, JSON.stringify(value));
    }
  } catch {
    // ignore storage quota errors
  }
}

function readSavedTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function readSavedTagBookmarks() {
  const list = readJsonStorage(BOOKMARKS_KEY, []);
  if (!Array.isArray(list)) return [];
  const cleaned = list
    .filter((b) => b && typeof b.tag === 'string' && b.tag.trim())
    .map((b) => ({
      tag: b.tag,
      name: b.name || b.tag,
      townHallLevel: b.townHallLevel || 1,
    }));
  writeJsonStorage(BOOKMARKS_KEY, cleaned);
  return cleaned;
}

export default function App() {
  const [apiMode, setApiMode] = useState('demo');
  const [canConfigureToken, setCanConfigureToken] = useState(true);
  const [demoPlayers, setDemoPlayers] = useState([]);
  const [player, setPlayer] = useState(null);
  const [isVerified, setIsVerified] = useState(false);
  const [activeToken, setActiveToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [error, setError] = useState('');
  const [inlineVerifyError, setInlineVerifyError] = useState('');
  const [setupOpen, setSetupOpen] = useState(false);
  const [villageModalOpen, setVillageModalOpen] = useState(false);
  const [maxTargetMode, setMaxTargetMode] = useState('th');
  const [bookmarks, setBookmarks] = useState(readSavedTagBookmarks);
  const [villageExports, setVillageExports] = useState({});
  const [villageError, setVillageError] = useState('');
  const [activeSection, setActiveSection] = useState('player');
  const [selectedClan, setSelectedClan] = useState(null);
  const [clanReturnSection, setClanReturnSection] = useState('clan');
  const [clanCache, setClanCache] = useState({});
  const [clanLoading, setClanLoading] = useState(false);
  const [clanError, setClanError] = useState('');
  const [clanSearchQuery, setClanSearchQuery] = useState('');
  const [clanSearchResults, setClanSearchResults] = useState([]);
  const [clanSearchLoading, setClanSearchLoading] = useState(false);
  const [clanSearchError, setClanSearchError] = useState('');
  const [clanHasSearched, setClanHasSearched] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [topRankingsExpanded, setTopRankingsExpanded] = useState(false);
  const moreMenuRef = useRef(null);
  const [theme, setTheme] = useState(readSavedTheme);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const handleVerify = useCallback(
    async (
      rawTag,
      rawApiToken = '',
      { inlineUpgrade = false, rawVillageJson = '', requireFullAuth = false } = {}
    ) => {
      const normalizedTag = rawTag.trim().toUpperCase().replace(/^#+/, '');
      const cleanToken = typeof rawApiToken === 'string' ? rawApiToken.trim() : '';
      const cleanJson = typeof rawVillageJson === 'string' ? rawVillageJson.trim() : '';
      if (!normalizedTag) return;

      const fullTag = `#${normalizedTag}`;
      setLoading(true);
      if (inlineUpgrade) {
        setInlineVerifyError('');
      } else {
        setError('');
      }
      setVillageError('');
      try {
        if (requireFullAuth) {
          if (!cleanToken) {
            throw new Error('In-Game API Token is required.');
          }
          if (!cleanJson) {
            throw new Error('Village Export JSON is required.');
          }
        }

        if (cleanJson) {
          // Validate Village JSON syntax & tag ownership up front before scanning
          parseVillageExportJson(cleanJson, fullTag, 18, maxTargetMode, 10);
        }

        const res = await fetch('/api/players/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tag: fullTag,
            apiToken: cleanToken,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Could not load player.');
        }

        if (requireFullAuth && !data.verified) {
          throw new Error('API Token could not be verified for this player.');
        }

        if (cleanJson) {
          parseVillageExportJson(
            cleanJson,
            data.player.tag,
            data.player.townHallLevel,
            maxTargetMode,
            data.player.builderHallLevel
          );
          setVillageExports((prev) => ({ ...prev, [data.player.tag]: cleanJson }));
        }

        setPlayer(data.player);
        setIsVerified(Boolean(data.verified));
        setActiveToken(cleanToken);

        // Save Player Tag only in localStorage bookmarks (never store API Token or JSON)
        setBookmarks((prev) => {
          const idx = prev.findIndex((b) => b.tag === data.player.tag);
          if (idx === -1) return prev;
          const next = [...prev];
          next[idx] = {
            tag: data.player.tag,
            name: data.player.name,
            townHallLevel: data.player.townHallLevel,
          };
          writeJsonStorage(BOOKMARKS_KEY, next);
          return next;
        });
      } catch (err) {
        if (inlineUpgrade) {
          setInlineVerifyError(err.message || 'Verification failed.');
        } else {
          setError(err.message || 'Could not load player.');
        }
      } finally {
        setLoading(false);
        setRestoring(false);
      }
    },
    [maxTargetMode]
  );

  useEffect(() => {
    // Clear legacy stored API tokens / Village JSON exports from localStorage
    writeJsonStorage(ACTIVE_SESSION_KEY, null);
    writeJsonStorage(VILLAGE_EXPORTS_KEY, null);

    let active = true;
    async function bootstrap() {
      try {
        const res = await fetch('/api/health');
        const data = await res.json();
        if (!active) return;
        setApiMode(data.mode || 'demo');
        if (typeof data.canConfigureToken === 'boolean') {
          setCanConfigureToken(data.canConfigureToken);
        }
        setDemoPlayers(data.demoPlayers || []);
      } catch {
        // ignore transient health error
      } finally {
        if (active) setRestoring(false);
      }
    }
    bootstrap();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    function onPopState() {
      setSelectedClan(null);
      setActiveSection((prev) => (prev === 'clan' && clanReturnSection === 'player' ? 'player' : prev));
    }
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [clanReturnSection]);

  function handleSwitchAccount() {
    setPlayer(null);
    setIsVerified(false);
    setActiveToken('');
    setVillageExports({});
    setError('');
    setInlineVerifyError('');
    setVillageError('');
    setActiveSection('player');
    setSelectedClan(null);
    setClanError('');
    writeJsonStorage(ACTIVE_SESSION_KEY, null);
  }

  useEffect(() => {
    if (!moreMenuOpen) {
      setTopRankingsExpanded(false);
      return;
    }
    function handlePointerDown(event) {
      if (moreMenuRef.current && !moreMenuRef.current.contains(event.target)) {
        setMoreMenuOpen(false);
      }
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setMoreMenuOpen(false);
      }
    }
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [moreMenuOpen]);

  function handleSelectSection(section) {
    setMoreMenuOpen(false);
    if (section === 'clan') {
      if (activeSection === 'clan' && selectedClan) {
        setSelectedClan(null);
        setClanError('');
      }
      setActiveSection('clan');
    } else if (section === 'compare') {
      setActiveSection('compare');
    } else if (section === 'wall-calculator') {
      setActiveSection('wall-calculator');
    } else if (
      section === 'top-players' ||
      section === 'top-clans' ||
      section === 'top-townhalls'
    ) {
      setActiveSection(section);
    } else {
      setActiveSection('player');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const handleInspectRankedPlayer = useCallback(
    (tag) => {
      if (!tag) return;
      setActiveSection('player');
      handleVerify(tag, '');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [handleVerify]
  );

  const handleSearchClans = useCallback(async (rawQuery) => {
    const q = typeof rawQuery === 'string' ? rawQuery.trim() : '';
    if (!q) return;
    setClanSearchLoading(true);
    setClanSearchError('');
    setClanHasSearched(true);

    try {
      const res = await fetch(`/api/clans?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not search clans.');
      }
      setClanSearchResults(Array.isArray(data.items) ? data.items : []);
    } catch (err) {
      setClanSearchError(err.message || 'Failed to search clans.');
      setClanSearchResults([]);
    } finally {
      setClanSearchLoading(false);
    }
  }, []);

  const handleBackFromClan = useCallback(() => {
    setSelectedClan(null);
    setClanError('');
    if (clanReturnSection === 'player') {
      setActiveSection('player');
    } else if (clanReturnSection?.startsWith('top-')) {
      setActiveSection(clanReturnSection);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [clanReturnSection]);

  const handleOpenClanDetails = useCallback(
    async (clanInfo, forceRefresh = false, returnTo = 'clan') => {
      if (!clanInfo?.tag) return;
      const clanTag = clanInfo.tag;
      setClanError('');
      setSelectedClan(clanInfo);
      setClanReturnSection(returnTo);
      setActiveSection('clan');
      if (window.history.state?.view !== 'clan') {
        window.history.pushState({ view: 'clan' }, '');
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });

      if (!forceRefresh && clanCache[clanTag]?.memberList) {
        return;
      }

      setClanLoading(true);
      try {
        const res = await fetch(`/api/clans/${encodeURIComponent(clanTag)}`);
        const data = await res.json();
        if (!res.ok) {
          setClanError(data.error || 'Could not load clan details.');
          return;
        }
        if (data.clan) {
          setClanCache((prev) => ({ ...prev, [clanTag]: data.clan }));
        }
      } catch {
        setClanError('Network error while loading clan details.');
      } finally {
        setClanLoading(false);
      }
    },
    [clanCache]
  );

  function toggleBookmark(targetPlayer) {
    setBookmarks((prev) => {
      const exists = prev.some((b) => b.tag === targetPlayer.tag);
      const next = exists
        ? prev.filter((b) => b.tag !== targetPlayer.tag)
        : [
            {
              tag: targetPlayer.tag,
              name: targetPlayer.name,
              townHallLevel: targetPlayer.townHallLevel,
            },
            ...prev,
          ];
      writeJsonStorage(BOOKMARKS_KEY, next);
      return next;
    });
  }

  function removeBookmark(tagToRemove) {
    setBookmarks((prev) => {
      const next = prev.filter((b) => b.tag !== tagToRemove);
      writeJsonStorage(BOOKMARKS_KEY, next);
      return next;
    });
  }

  function handleImportVillage(rawJson) {
    if (!player) return false;
    setVillageError('');
    try {
      parseVillageExportJson(
        rawJson,
        player.tag,
        player.townHallLevel,
        maxTargetMode,
        player.builderHallLevel
      );
      // Session memory only (do not persist Village JSON in localStorage)
      setVillageExports((prev) => ({ ...prev, [player.tag]: rawJson }));
      return true;
    } catch (err) {
      setVillageError(err.message || 'Could not parse village JSON.');
      return false;
    }
  }

  function handleClearVillage() {
    if (!player) return;
    setVillageError('');
    setVillageExports((prev) => {
      const next = { ...prev };
      delete next[player.tag];
      return next;
    });
  }

  const villageData = useMemo(() => {
    if (!player) return null;
    const raw = villageExports[player.tag];
    if (!raw) return null;
    try {
      return parseVillageExportJson(
        raw,
        player.tag,
        player.townHallLevel,
        maxTargetMode,
        player.builderHallLevel
      );
    } catch {
      return null;
    }
  }, [player, villageExports, maxTargetMode]);

  const categories = useMemo(
    () => (player ? categorizePlayerUnits(player, maxTargetMode) : null),
    [player, maxTargetMode]
  );

  const verifiedVillageData = isVerified ? villageData : null;

  const timeAndHeroSummary = useMemo(
    () =>
      categories
        ? getAccountTimeAndHeroSummary(categories, 0, verifiedVillageData)
        : null,
    [categories, verifiedVillageData]
  );

  const categoryBreakdown = useMemo(
    () =>
      categories && player
        ? getCategoryProgressBreakdown(
            categories,
            player.builderHallLevel,
            verifiedVillageData
          )
        : null,
    [categories, player, verifiedVillageData]
  );

  const isBookmarked = Boolean(
    player && bookmarks.some((b) => b.tag === player.tag)
  );

  return (
    <div className="app-shell">
      <HeaderBar
        verifiedPlayer={player}
        onSwitchAccount={handleSwitchAccount}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
      />

      <nav className="primary-mode-bar" aria-label="Main Sections">
        <button
          type="button"
          className={`primary-mode-btn ${activeSection === 'player' ? 'active' : ''}`}
          onClick={() => handleSelectSection('player')}
          aria-pressed={activeSection === 'player'}
        >
          <span className="primary-mode-title">
            <User size={16} aria-hidden="true" />
            <span>Player</span>
          </span>
          {player && (
            <span className="primary-mode-meta tabular">{player.name}</span>
          )}
        </button>

        <button
          type="button"
          className={`primary-mode-btn ${activeSection === 'clan' ? 'active' : ''}`}
          onClick={() => handleSelectSection('clan')}
          aria-pressed={activeSection === 'clan'}
        >
          <span className="primary-mode-title">
            <Shield size={16} aria-hidden="true" />
            <span>Clan</span>
          </span>
          {selectedClan && (
            <span className="primary-mode-meta tabular">{selectedClan.name}</span>
          )}
        </button>

        <button
          type="button"
          className={`primary-mode-btn ${activeSection === 'compare' ? 'active' : ''}`}
          onClick={() => handleSelectSection('compare')}
          aria-pressed={activeSection === 'compare'}
        >
          <span className="primary-mode-title">
            <ArrowLeftRight size={16} aria-hidden="true" />
            <span>Compare</span>
          </span>
        </button>

        <div className="primary-mode-more-wrap" ref={moreMenuRef}>
          <button
            type="button"
            className={`primary-mode-more-btn ${moreMenuOpen ? 'open' : ''} ${activeSection.startsWith('top-') || activeSection === 'wall-calculator' ? 'active' : ''}`}
            onClick={() => setMoreMenuOpen((prev) => !prev)}
            aria-expanded={moreMenuOpen}
            aria-haspopup="menu"
            aria-label="More sections"
            title="More sections"
          >
            <Menu size={16} aria-hidden="true" />
            <ChevronDown
              size={14}
              className={`primary-mode-chevron ${moreMenuOpen ? 'open' : ''}`}
              aria-hidden="true"
            />
          </button>

          {moreMenuOpen && (
            <div
              className="primary-mode-dropdown"
              role="menu"
              aria-label="More sections menu"
            >
              <button
                type="button"
                className="primary-mode-dropdown-cat-btn"
                onClick={() => setTopRankingsExpanded((prev) => !prev)}
                aria-expanded={topRankingsExpanded}
              >
                <span className="primary-mode-dropdown-cat-title">
                  <Trophy size={14} aria-hidden="true" />
                  <span>Top Rankings</span>
                </span>
                <ChevronDown
                  size={14}
                  className={`primary-mode-chevron ${topRankingsExpanded ? 'open' : ''}`}
                  aria-hidden="true"
                />
              </button>

              {topRankingsExpanded && (
                <div className="primary-mode-dropdown-sublist">
                  {TOP_RANKINGS_ITEMS.map((item, idx) => (
                    <button
                      key={item.id}
                      type="button"
                      role="menuitem"
                      className={`primary-mode-dropdown-item ${activeSection === item.id ? 'active' : ''}`}
                      onClick={() => handleSelectSection(item.id)}
                    >
                      <span>
                        {idx + 1}. {item.label}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                role="menuitem"
                className={`primary-mode-dropdown-cat-btn ${activeSection === 'wall-calculator' ? 'active' : ''}`}
                onClick={() => handleSelectSection('wall-calculator')}
              >
                <span className="primary-mode-dropdown-cat-title">
                  <Calculator size={14} aria-hidden="true" />
                  <span>Wall Calculator</span>
                </span>
              </button>
            </div>
          )}
        </div>
      </nav>

      {activeSection === 'wall-calculator' ? (
        <WallCalculatorView
          player={player}
          isVerified={isVerified}
          verifyLoading={loading}
          verifyError={inlineVerifyError}
          onVerifyWithToken={(token) =>
            player && handleVerify(player.tag, token, { inlineUpgrade: true })
          }
          villageData={verifiedVillageData}
          villageError={villageError}
          onImportVillage={handleImportVillage}
          onClearVillage={handleClearVillage}
          maxTargetMode={maxTargetMode}
        />
      ) : activeSection.startsWith('top-') ? (
        <TopRankingsView
          category={activeSection}
          onSelectPlayer={handleInspectRankedPlayer}
          onSelectClan={(clan) =>
            handleOpenClanDetails(clan, false, activeSection)
          }
        />
      ) : activeSection === 'compare' ? (
        <CompareView
          initialPlayerA={player}
          bookmarks={bookmarks}
        />
      ) : activeSection === 'clan' ? (
        selectedClan ? (
          <ClanProfilePage
            playerName={player?.name}
            backLabel={
              clanReturnSection === 'player' && player
                ? `Back to ${player.name}`
                : clanReturnSection?.startsWith('top-')
                  ? 'Back to Top Rankings'
                  : 'Back to Clan Search'
            }
            basicClan={selectedClan}
            clanDetails={clanCache[selectedClan.tag] || null}
            loading={clanLoading}
            error={clanError}
            onRetry={() =>
              handleOpenClanDetails(selectedClan, true, clanReturnSection)
            }
            onBack={handleBackFromClan}
          />
        ) : (
          <ClanSearchView
            query={clanSearchQuery}
            onQueryChange={setClanSearchQuery}
            onSearch={handleSearchClans}
            loading={clanSearchLoading}
            error={clanSearchError}
            results={clanSearchResults}
            hasSearched={clanHasSearched}
            playerClan={player?.clan || null}
            onSelectClan={(clan) => handleOpenClanDetails(clan, false, 'clan')}
          />
        )
      ) : restoring ? (
        <section className="verify-shell" aria-label="Loading saved player">
          <div className="verify-card" style={{ textAlign: 'center' }}>
            <h2 className="verify-title">Loading your base</h2>
            <p className="verify-sub">
              Fetching latest player data from Clash of Clans...
            </p>
          </div>
        </section>
      ) : !player ? (
        <VerificationGate
          onVerify={(tag, apiToken, opts) =>
            handleVerify(tag, apiToken, { ...opts, requireFullAuth: true })
          }
          loading={loading}
          error={error}
          apiMode={apiMode}
          canConfigureToken={canConfigureToken}
          demoPlayers={demoPlayers}
          bookmarks={bookmarks}
          onRemoveBookmark={removeBookmark}
          onOpenSetup={() => setSetupOpen(true)}
        />
      ) : (
        categories &&
        timeAndHeroSummary &&
        categoryBreakdown && (
          <>
            <PlayerHeroBanner
              player={player}
              isVerified={isVerified}
              isBookmarked={isBookmarked}
              onToggleBookmark={toggleBookmark}
              maxTargetMode={maxTargetMode}
              onChangeMaxTargetMode={setMaxTargetMode}
              timeAndHeroSummary={timeAndHeroSummary}
              villageData={verifiedVillageData}
              onOpenVillageModal={() => {
                setVillageError('');
                setVillageModalOpen(true);
              }}
              onOpenClanDetails={(clan) =>
                handleOpenClanDetails(clan, false, 'player')
              }
            />
            <ProgressAtTownHall
              townHallLevel={player.townHallLevel}
              maxTargetMode={maxTargetMode}
              categoryBreakdown={categoryBreakdown}
            />
            {verifiedVillageData && (
              <ActiveBuildersAndLab
                villageData={verifiedVillageData}
                onOpenVillageModal={() => {
                  setVillageError('');
                  setVillageModalOpen(true);
                }}
              />
            )}
            <UpgradeProgressSection
              categories={categories}
              townHallLevel={player.townHallLevel}
              builderHallLevel={player.builderHallLevel}
              maxTargetMode={maxTargetMode}
              goldPassPercent={0}
              isVerified={isVerified}
              verifyLoading={loading}
              verifyError={inlineVerifyError}
              onVerifyWithToken={(token) =>
                handleVerify(player.tag, token, { inlineUpgrade: true })
              }
              villageData={verifiedVillageData}
              villageError={villageError}
              onImportVillage={handleImportVillage}
              onClearVillage={handleClearVillage}
              onOpenVillageModal={() => {
                setVillageError('');
                setVillageModalOpen(true);
              }}
            />
          </>
        )
      )}

      <ApiSetupModal
        open={setupOpen}
        onClose={() => setSetupOpen(false)}
        apiMode={apiMode}
        onModeChange={(nextMode) => {
          setApiMode(nextMode);
          setError('');
        }}
      />

      <VillageImportModal
        open={villageModalOpen && isVerified}
        onClose={() => setVillageModalOpen(false)}
        playerTag={player?.tag || ''}
        villageData={verifiedVillageData}
        villageError={villageError}
        onImportVillage={handleImportVillage}
        onClearVillage={handleClearVillage}
      />
    </div>
  );
}

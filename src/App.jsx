import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, ChevronDown, Menu, Shield, Trophy, User } from 'lucide-react';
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

export default function App() {
  const [apiMode, setApiMode] = useState('demo');
  const [canConfigureToken, setCanConfigureToken] = useState(true);
  const [demoPlayers, setDemoPlayers] = useState([]);
  const [player, setPlayer] = useState(null);
  const [isVerified, setIsVerified] = useState(false);
  const [activeToken, setActiveToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [restoring, setRestoring] = useState(() =>
    Boolean(readJsonStorage(ACTIVE_SESSION_KEY, null)?.tag)
  );
  const [error, setError] = useState('');
  const [inlineVerifyError, setInlineVerifyError] = useState('');
  const [setupOpen, setSetupOpen] = useState(false);
  const [villageModalOpen, setVillageModalOpen] = useState(false);
  const [maxTargetMode, setMaxTargetMode] = useState('th');
  const [bookmarks, setBookmarks] = useState(() =>
    readJsonStorage(BOOKMARKS_KEY, [])
  );
  const [villageExports, setVillageExports] = useState(() =>
    readJsonStorage(VILLAGE_EXPORTS_KEY, {})
  );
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
  const [topRankingsExpanded, setTopRankingsExpanded] = useState(true);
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
    async (rawTag, rawApiToken = '', { inlineUpgrade = false } = {}) => {
      const normalizedTag = rawTag.trim().toUpperCase().replace(/^#+/, '');
      const cleanToken = typeof rawApiToken === 'string' ? rawApiToken.trim() : '';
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

        setPlayer(data.player);
        setIsVerified(Boolean(data.verified));
        setActiveToken(cleanToken);
        writeJsonStorage(ACTIVE_SESSION_KEY, {
          tag: data.player.tag,
          apiToken: cleanToken,
        });

        setBookmarks((prev) => {
          const idx = prev.findIndex((b) => b.tag === data.player.tag);
          if (idx === -1) return prev;
          const next = [...prev];
          next[idx] = {
            tag: data.player.tag,
            name: data.player.name,
            townHallLevel: data.player.townHallLevel,
            apiToken: cleanToken || next[idx].apiToken || '',
          };
          writeJsonStorage(BOOKMARKS_KEY, next);
          return next;
        });
      } catch (err) {
        if (inlineUpgrade) {
          setInlineVerifyError(err.message || 'Verification failed.');
        } else {
          setError(err.message || 'Could not load player.');
          writeJsonStorage(ACTIVE_SESSION_KEY, null);
        }
      } finally {
        setLoading(false);
        setRestoring(false);
      }
    },
    []
  );

  useEffect(() => {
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
      }

      const savedSession = readJsonStorage(ACTIVE_SESSION_KEY, null);
      if (savedSession?.tag) {
        await handleVerify(savedSession.tag, savedSession.apiToken || '');
      } else if (active) {
        setRestoring(false);
      }
    }
    bootstrap();
    return () => {
      active = false;
    };
  }, [handleVerify]);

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
    setError('');
    setInlineVerifyError('');
    setVillageError('');
    setActiveSection('player');
    setSelectedClan(null);
    setClanError('');
    writeJsonStorage(ACTIVE_SESSION_KEY, null);
  }

  useEffect(() => {
    if (!moreMenuOpen) return;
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
              apiToken: activeToken,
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
      setVillageExports((prev) => {
        const next = { ...prev, [player.tag]: rawJson };
        writeJsonStorage(VILLAGE_EXPORTS_KEY, next);
        return next;
      });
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
      writeJsonStorage(VILLAGE_EXPORTS_KEY, next);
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
            className={`primary-mode-more-btn ${moreMenuOpen ? 'open' : ''} ${activeSection.startsWith('top-') ? 'active' : ''}`}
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
            </div>
          )}
        </div>
      </nav>

      {activeSection.startsWith('top-') ? (
        <TopRankingsView
          category={activeSection}
          onCategoryChange={handleSelectSection}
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
          onVerify={handleVerify}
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

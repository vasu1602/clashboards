import React, { useCallback, useEffect, useMemo, useState } from 'react';
import HeaderBar from './components/HeaderBar.jsx';
import VerificationGate from './components/VerificationGate.jsx';
import PlayerHeroBanner from './components/PlayerHeroBanner.jsx';
import ProgressAtTownHall from './components/ProgressAtTownHall.jsx';
import ActiveBuildersAndLab from './components/ActiveBuildersAndLab.jsx';
import UpgradeProgressSection from './components/UpgradeProgressSection.jsx';
import ApiSetupModal from './components/ApiSetupModal.jsx';
import ClanProfilePage from './components/ClanProfilePage.jsx';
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
  const [activeView, setActiveView] = useState('player');
  const [clanCache, setClanCache] = useState({});
  const [clanLoading, setClanLoading] = useState(false);
  const [clanError, setClanError] = useState('');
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
      setActiveView('player');
    }
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  function handleSwitchAccount() {
    setPlayer(null);
    setIsVerified(false);
    setActiveToken('');
    setError('');
    setInlineVerifyError('');
    setVillageError('');
    setActiveView('player');
    setClanError('');
    writeJsonStorage(ACTIVE_SESSION_KEY, null);
  }

  const handleBackFromClan = useCallback(() => {
    setActiveView('player');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenClanDetails = useCallback(
    async (clanInfo, forceRefresh = false) => {
      if (!clanInfo?.tag) return;
      const clanTag = clanInfo.tag;
      setClanError('');
      setActiveView('clan');
      if (window.history.state?.view !== 'clan') {
        window.history.pushState({ view: 'clan' }, '');
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });

      if (!forceRefresh && clanCache[clanTag]) {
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

      {restoring ? (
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
        categoryBreakdown &&
        (activeView === 'clan' && player.clan ? (
          <ClanProfilePage
            playerName={player.name}
            basicClan={player.clan}
            clanDetails={clanCache[player.clan.tag] || null}
            loading={clanLoading}
            error={clanError}
            onRetry={() => handleOpenClanDetails(player.clan, true)}
            onBack={handleBackFromClan}
          />
        ) : (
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
              onOpenClanDetails={handleOpenClanDetails}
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
        ))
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

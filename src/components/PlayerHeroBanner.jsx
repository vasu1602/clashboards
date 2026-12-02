import React, { useState } from 'react';
import {
  Bookmark,
  Check,
  ChevronRight,
  Copy,
  FileJson,
  Shield,
  ShieldCheck,
  Star,
  Trophy,
} from 'lucide-react';
import { formatRole } from '../data/cocCatalog.js';
import {
  getPlayerLabelIconUrl,
  getTownHallIconUrl,
  HERO_BACKDROP_URL,
} from '../data/cocIcons.js';
import { formatDuration } from '../data/upgradeLookup.js';

function LabelBadge({ label }) {
  const [failed, setFailed] = useState(false);
  const iconSrc = label.iconUrls?.small || getPlayerLabelIconUrl(label.name);

  return (
    <span className="player-label-chip">
      {iconSrc && !failed && (
        <img
          src={iconSrc}
          alt=""
          className="player-label-icon"
          onError={() => setFailed(true)}
        />
      )}
      <span>{label.name}</span>
    </span>
  );
}

export default function PlayerHeroBanner({
  player,
  isVerified,
  isBookmarked,
  onToggleBookmark,
  maxTargetMode,
  onChangeMaxTargetMode,
  timeAndHeroSummary,
  villageData,
  onOpenVillageModal,
  onOpenClanDetails,
}) {
  const [copied, setCopied] = useState(false);
  const [thImgFailed, setThImgFailed] = useState(false);
  const [sceneryFailed, setSceneryFailed] = useState(false);

  async function handleCopyTag() {
    try {
      await navigator.clipboard.writeText(player.tag);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be blocked in some contexts
    }
  }

  const leagueName = player.league?.name || player.leagueTier?.name || 'Unranked';
  const leagueIcon =
    player.league?.iconUrls?.medium || player.leagueTier?.iconUrls?.large || '';
  const clanBadge = player.clan?.badgeUrls?.medium || '';
  const thImgUrl = getTownHallIconUrl(player.townHallLevel);
  const trophies = Number(player.trophies) || 0;
  const warOptedIn = player.warPreference === 'in';
  const weaponLevel = Number(player.townHallWeaponLevel) || 0;

  const {
    completedTimeSeconds,
    totalTimeSeconds,
    remainingTimeSeconds,
    timePercent,
    heroCurrentLevels,
    heroMaxLevels,
    nextHeroUpgrade,
  } = timeAndHeroSummary;

  const villageDateLabel = villageData?.timestamp
    ? new Date(villageData.timestamp).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : '';

  return (
    <section className="hero-banner hero-showcase" aria-label="Player Profile">
      {!sceneryFailed && (
        <img
          src={HERO_BACKDROP_URL}
          alt=""
          aria-hidden="true"
          className="hero-scenery-bg"
          onError={() => setSceneryFailed(true)}
        />
      )}

      <div className="hero-showcase-inner">
        <div className="hero-top">
          <div className="hero-identity">
            <div className="th-emblem th-emblem-lg" title={`Town Hall ${player.townHallLevel}`}>
              {thImgUrl && !thImgFailed ? (
                <img
                  src={thImgUrl}
                  alt={`Town Hall ${player.townHallLevel}`}
                  className="th-img"
                  onError={() => setThImgFailed(true)}
                />
              ) : (
                <span className="th-fallback tabular">TH{player.townHallLevel}</span>
              )}
            </div>

            <div className="hero-title-group">
              <div className="player-name-row">
                <h2 className="player-name hero-display-name">{player.name}</h2>
                <button
                  type="button"
                  className="tag-copy-btn tabular"
                  onClick={handleCopyTag}
                  title="Copy player tag"
                >
                  <span>{player.tag}</span>
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                </button>
                {isVerified && (
                  <span className="status-text live">
                    <ShieldCheck size={15} />
                    <span>Verified</span>
                  </span>
                )}
              </div>

              <div className="hero-subtitle-line">
                <span className="tabular">
                  Town Hall {player.townHallLevel}
                  {weaponLevel > 0 ? ` (Weapon Lv${weaponLevel})` : ''}
                </span>
                <span className="meta-dot">·</span>
                {player.clan ? (
                  <span className="meta-item">
                    <button
                      type="button"
                      className="clan-link-btn"
                      onClick={() => onOpenClanDetails?.(player.clan)}
                      title={`View ${player.clan.name} clan details`}
                    >
                      {clanBadge ? (
                        <img
                          src={clanBadge}
                          alt=""
                          className="clan-badge-img"
                        />
                      ) : (
                        <Shield size={14} />
                      )}
                      <span className="clan-link-name">{player.clan.name}</span>
                      <ChevronRight size={14} className="clan-link-arrow" aria-hidden="true" />
                    </button>
                    <span>· {formatRole(player.role)}</span>
                  </span>
                ) : (
                  <span>No Clan</span>
                )}
                <span className="meta-dot">·</span>
                <span className="tabular">Exp {player.expLevel}</span>
              </div>

              {player.labels && player.labels.length > 0 && (
                <div className="hero-labels-row">
                  {player.labels.map((label) => (
                    <LabelBadge key={label.id || label.name} label={label} />
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="hero-actions-col">
            <div className="hero-actions-row">
              {isVerified && (
                <button
                  type="button"
                  className="btn-outline"
                  onClick={onOpenVillageModal}
                >
                  <FileJson size={16} />
                  <span>{villageData ? 'Update JSON' : 'Add JSON'}</span>
                </button>
              )}

              <button
                type="button"
                className="btn-outline"
                onClick={() => onToggleBookmark(player)}
                style={
                  isBookmarked
                    ? { borderColor: 'var(--accent)', color: 'var(--accent)' }
                    : undefined
                }
              >
                <Bookmark size={16} />
                <span>{isBookmarked ? 'Saved' : 'Save Tag'}</span>
              </button>
            </div>

            <div className="segmented-control hero-target-control" role="group" aria-label="Max level target">
              <button
                type="button"
                className={`segment-btn ${maxTargetMode === 'th' ? 'active' : ''}`}
                onClick={() => onChangeMaxTargetMode('th')}
              >
                TH{player.townHallLevel} Max
              </button>
              <button
                type="button"
                className={`segment-btn ${maxTargetMode === 'global' ? 'active' : ''}`}
                onClick={() => onChangeMaxTargetMode('global')}
              >
                Full Game Max
              </button>
            </div>
          </div>
        </div>

        <div className="hero-kpi-strip">
          <div className="hero-kpi-cell">
            <span className="hero-kpi-kicker">
              {maxTargetMode === 'th'
                ? `TH${player.townHallLevel} ACCOUNT PROGRESS`
                : 'OVERALL ACCOUNT PROGRESS'}
            </span>
            <span className="hero-kpi-big tabular">{timePercent}%</span>
            <span className="hero-kpi-sub tabular">
              {formatDuration(completedTimeSeconds)} of{' '}
              {formatDuration(totalTimeSeconds)} upgraded
              {remainingTimeSeconds > 0
                ? ` · ${formatDuration(remainingTimeSeconds)} left`
                : ''}
              {isVerified && villageData
                ? ` · Includes Village JSON (${villageDateLabel})`
                : ''}
            </span>
          </div>

          <div className="hero-kpi-cell">
            <span className="hero-kpi-kicker">RANKED LEAGUE</span>
            <div className="hero-kpi-league">
              {leagueIcon ? (
                <img src={leagueIcon} alt={leagueName} className="hero-league-img" />
              ) : (
                <Trophy size={22} />
              )}
              <span className="hero-kpi-league-name">{leagueName}</span>
            </div>
            <span className="hero-kpi-sub tabular">
              {trophies > 0
                ? `${trophies.toLocaleString()} Trophies`
                : `Builder Hall ${player.builderHallLevel || 1}`}
            </span>
          </div>

          <div className="hero-kpi-cell">
            <span className="hero-kpi-kicker">WAR STARS</span>
            <div className="hero-kpi-stars tabular">
              <Star size={20} fill="var(--accent)" color="var(--accent)" />
              <span className="hero-kpi-big">
                {Number(player.warStars || 0).toLocaleString()}
              </span>
            </div>
            <span className="hero-kpi-sub">
              {warOptedIn ? 'Opted in for Clan Wars' : 'Opted out of Wars'}
            </span>
          </div>

          <div className="hero-kpi-cell">
            <span className="hero-kpi-kicker">HERO&apos;S JOURNEY</span>
            <div className="hero-kpi-big tabular">
              {heroCurrentLevels}{' '}
              <span className="hero-kpi-denom">/ {heroMaxLevels}</span>
            </div>
            <span className="hero-kpi-sub tabular">
              {nextHeroUpgrade
                ? `Next (${nextHeroUpgrade.heroName} ${nextHeroUpgrade.nextLevel}): ${nextHeroUpgrade.cost.toLocaleString()} ${nextHeroUpgrade.resource}`
                : `All heroes maxed for ${maxTargetMode === 'th' ? `TH${player.townHallLevel}` : 'game'}`}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

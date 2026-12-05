import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Copy,
  Loader2,
  MapPin,
  Shield,
  Trophy,
  Users,
} from 'lucide-react';
import { formatCompact, formatRole } from '../data/cocCatalog.js';
import {
  getPlayerLabelIconUrl,
  getTownHallIconUrl,
} from '../data/cocIcons.js';
import HeroBackdropSlideshow from './HeroBackdropSlideshow.jsx';

function formatClanType(type) {
  switch (type) {
    case 'open':
      return 'Open';
    case 'inviteOnly':
      return 'Invite Only';
    case 'closed':
      return 'Closed';
    default:
      return type || 'Open';
  }
}

function formatWarFrequency(freq) {
  switch (freq) {
    case 'always':
      return 'Always';
    case 'moreThanOncePerWeek':
      return '2x / week';
    case 'oncePerWeek':
      return '1x / week';
    case 'lessThanOncePerWeek':
      return 'Rarely';
    case 'never':
      return 'Never';
    default:
      return 'Unknown';
  }
}

function ClanLabelChip({ label }) {
  const [failed, setFailed] = useState(false);
  const src = label.iconUrls?.small || getPlayerLabelIconUrl(label.name);

  return (
    <span className="player-label-chip">
      {src && !failed && (
        <img
          src={src}
          alt=""
          className="player-label-icon"
          onError={() => setFailed(true)}
        />
      )}
      <span>{label.name}</span>
    </span>
  );
}

const ROLE_PRIORITY = {
  leader: 0,
  coLeader: 1,
  admin: 2,
  member: 3,
};

const SORT_OPTIONS = [
  {
    id: 'leagueTrophies',
    label: 'Highest League & Trophies',
    desc: 'Highest Ranked League & Trophies',
  },
  { id: 'trophies', label: 'Highest Trophies', desc: 'Highest Trophies & clan rank' },
  { id: 'role', label: 'Highest Role', desc: 'Highest Role (Leader → Member)' },
  { id: 'townHall', label: 'Highest Town Hall', desc: 'Highest Town Hall level' },
  { id: 'donations', label: 'Most Donations', desc: 'Most troops donated' },
  { id: 'received', label: 'Most Received', desc: 'Most troops received' },
];

function getMemberLeagueScore(member) {
  const tierId = Number(member?.leagueTier?.id) || 0;
  if (tierId > 0) return tierId;
  const legacyId = Number(member?.league?.id) || 0;
  return legacyId > 29000000 ? legacyId : 0;
}

function ClanSortSelector({ value, onChange }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const wrapRef = useRef(null);

  const currentIdx = Math.max(
    0,
    SORT_OPTIONS.findIndex((o) => o.id === value)
  );
  const activeOption = SORT_OPTIONS[currentIdx] || SORT_OPTIONS[0];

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

  function cycleOption(delta) {
    const nextIdx =
      (currentIdx + delta + SORT_OPTIONS.length) % SORT_OPTIONS.length;
    onChange(SORT_OPTIONS[nextIdx].id);
  }

  return (
    <div
      className="clan-sort-vertical"
      ref={wrapRef}
      role="group"
      aria-label="Sort clan members"
    >
      <div className="clan-sort-arrows-col">
        <button
          type="button"
          className="clan-sort-arrow-btn"
          onClick={() => cycleOption(-1)}
          aria-label="Previous sort option"
          title="Previous sort option"
        >
          <ArrowUp size={13} aria-hidden="true" />
        </button>

        <button
          type="button"
          className="clan-sort-arrow-btn"
          onClick={() => cycleOption(1)}
          aria-label="Next sort option"
          title="Next sort option"
        >
          <ArrowDown size={13} aria-hidden="true" />
        </button>
      </div>

      <button
        type="button"
        className={`clan-sort-pill-btn ${menuOpen ? 'open' : ''}`}
        onClick={() => setMenuOpen((prev) => !prev)}
        aria-expanded={menuOpen}
        aria-haspopup="listbox"
        aria-label={`Sort order: ${activeOption.label}`}
      >
        <span>{activeOption.label}</span>
      </button>

      {menuOpen && (
        <div
          className="clan-sort-popover"
          role="listbox"
          aria-label="Choose member sort order"
        >
          {SORT_OPTIONS.map((opt) => {
            const isSelected = opt.id === value;
            return (
              <button
                key={opt.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                className={`clan-sort-option ${isSelected ? 'selected' : ''}`}
                onClick={() => {
                  onChange(opt.id);
                  setMenuOpen(false);
                }}
              >
                <span>{opt.label}</span>
                {isSelected && <Check size={14} aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function ClanProfilePage({
  playerName,
  backLabel,
  basicClan,
  clanDetails,
  loading,
  error,
  onRetry,
  onBack,
}) {
  const [copied, setCopied] = useState(false);
  const [sortBy, setSortBy] = useState('leagueTrophies');

  const clan = clanDetails || basicClan;

  const memberList = clan?.memberList || [];
  const totalDonations = memberList.reduce(
    (sum, m) => sum + (Number(m.donations) || 0),
    0
  );
  const totalReceived = memberList.reduce(
    (sum, m) => sum + (Number(m.donationsReceived) || 0),
    0
  );

  const sortedMembers = useMemo(() => {
    const list = [...memberList];
    const byRank = (a, b) =>
      (Number(a.clanRank) || 999) - (Number(b.clanRank) || 999);

    list.sort((a, b) => {
      if (sortBy === 'leagueTrophies') {
        const lDiff = getMemberLeagueScore(b) - getMemberLeagueScore(a);
        if (lDiff !== 0) return lDiff;
        const trDiff = (Number(b.trophies) || 0) - (Number(a.trophies) || 0);
        if (trDiff !== 0) return trDiff;
        return byRank(a, b);
      }
      if (sortBy === 'role') {
        const ra = ROLE_PRIORITY[a.role] ?? 4;
        const rb = ROLE_PRIORITY[b.role] ?? 4;
        if (ra !== rb) return ra - rb;
        const thDiff = (Number(b.townHallLevel) || 0) - (Number(a.townHallLevel) || 0);
        if (thDiff !== 0) return thDiff;
        return byRank(a, b);
      }
      if (sortBy === 'townHall') {
        const thDiff = (Number(b.townHallLevel) || 0) - (Number(a.townHallLevel) || 0);
        if (thDiff !== 0) return thDiff;
        const trDiff = (Number(b.trophies) || 0) - (Number(a.trophies) || 0);
        if (trDiff !== 0) return trDiff;
        return byRank(a, b);
      }
      if (sortBy === 'donations') {
        const dDiff = (Number(b.donations) || 0) - (Number(a.donations) || 0);
        if (dDiff !== 0) return dDiff;
        return byRank(a, b);
      }
      if (sortBy === 'received') {
        const rDiff =
          (Number(b.donationsReceived) || 0) - (Number(a.donationsReceived) || 0);
        if (rDiff !== 0) return rDiff;
        return byRank(a, b);
      }
      // Default: 'trophies' (in-game clan rank / highest trophies)
      const trDiff = (Number(b.trophies) || 0) - (Number(a.trophies) || 0);
      if (trDiff !== 0) return trDiff;
      return byRank(a, b);
    });

    return list;
  }, [memberList, sortBy]);

  const activeSortMeta =
    SORT_OPTIONS.find((opt) => opt.id === sortBy) || SORT_OPTIONS[0];

  if (!clan) return null;

  const badgeSrc =
    clan.badgeUrls?.large ||
    clan.badgeUrls?.medium ||
    clan.badgeUrls?.small ||
    '';

  async function handleCopyClanTag() {
    if (!clan.tag) return;
    try {
      await navigator.clipboard.writeText(clan.tag);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be blocked
    }
  }

  return (
    <div className="clan-page">
      <div className="clan-page-nav">
        <button
          type="button"
          className="btn-outline clan-back-btn"
          onClick={onBack}
        >
          <ArrowLeft size={16} />
          <span>
            {backLabel || (playerName ? `Back to ${playerName}` : 'Back to Clan Search')}
          </span>
        </button>
      </div>

      {/* Full-Width Clan Showcase Hero */}
      <section className="hero-banner hero-showcase" aria-label={`${clan.name} Overview`}>
        <HeroBackdropSlideshow />

        <div className="hero-showcase-inner">
          <div className="hero-top">
            <div className="hero-identity">
              <div className="th-emblem th-emblem-lg" title={clan.name}>
                {badgeSrc ? (
                  <img
                    src={badgeSrc}
                    alt={clan.name}
                    className="th-img"
                  />
                ) : (
                  <Shield size={32} />
                )}
              </div>

              <div className="hero-title-group">
                <div className="player-name-row">
                  <h2 className="player-name hero-display-name">{clan.name}</h2>
                  {clan.tag && (
                    <button
                      type="button"
                      className="tag-copy-btn tabular"
                      onClick={handleCopyClanTag}
                      title="Copy clan tag"
                    >
                      <span>{clan.tag}</span>
                      {copied ? <Check size={14} /> : <Copy size={14} />}
                    </button>
                  )}
                </div>

                <div className="hero-subtitle-line tabular">
                  {clan.clanLevel ? <span>Level {clan.clanLevel}</span> : null}
                  {typeof clan.members === 'number' ? (
                    <>
                      <span className="meta-dot">·</span>
                      <span className="clan-meta-inline">
                        <Users size={14} aria-hidden="true" />
                        <span>{clan.members}/50</span>
                      </span>
                    </>
                  ) : null}
                  {clan.location?.name ? (
                    <>
                      <span className="meta-dot">·</span>
                      <span className="clan-meta-inline">
                        <MapPin size={14} aria-hidden="true" />
                        <span>{clan.location.name}</span>
                      </span>
                    </>
                  ) : null}
                  {clan.type ? (
                    <>
                      <span className="meta-dot">·</span>
                      <span>{formatClanType(clan.type)}</span>
                    </>
                  ) : null}
                </div>

                {clan.description && (
                  <p className="clan-hero-desc">{clan.description}</p>
                )}

                {clan.labels && clan.labels.length > 0 && (
                  <div className="hero-labels-row">
                    {clan.labels.map((label) => (
                      <ClanLabelChip key={label.id || label.name} label={label} />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {loading && !clanDetails ? (
            <div className="clan-loading-state">
              <Loader2 size={20} className="spin" />
              <span>Loading clan details...</span>
            </div>
          ) : error && !clanDetails ? (
            <div className="status-banner error" role="alert" style={{ marginTop: 16, marginBottom: 0 }}>
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <div style={{ flex: 1 }}>
                <div>{error}</div>
                {onRetry && (
                  <button
                    type="button"
                    className="btn-outline"
                    style={{ marginTop: 12 }}
                    onClick={onRetry}
                  >
                    Retry
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="clan-kpi-strip">
              <div className="kpi-cell">
                <span className="kpi-kicker">CLAN POINTS</span>
                <span className="kpi-big tabular">
                  {formatCompact(clan.clanPoints || 0)}
                </span>
                <span className="kpi-sub tabular">
                  TH{clan.requiredTownhallLevel || 1}+ ·{' '}
                  {Number(clan.requiredTrophies || 0).toLocaleString()} req
                </span>
              </div>

              <div className="kpi-cell">
                <span className="kpi-kicker">WAR RECORD</span>
                <span className="kpi-big tabular">{clan.warWins ?? 0}</span>
                <span className="kpi-sub tabular">
                  {clan.isWarLogPublic
                    ? `${clan.warLosses ?? 0}L · ${clan.warTies ?? 0}T`
                    : 'Private war log'}
                </span>
              </div>

              <div className="kpi-cell">
                <span className="kpi-kicker">WIN STREAK</span>
                <span className="kpi-big tabular">
                  {clan.warWinStreak ?? 0}
                </span>
                <span className="kpi-sub">
                  Wars: {formatWarFrequency(clan.warFrequency)}
                </span>
              </div>

              <div className="kpi-cell">
                <span className="kpi-kicker">WAR LEAGUE</span>
                <span className="kpi-mid">
                  {clan.warLeague?.name || 'Unranked'}
                </span>
                <span className="kpi-sub">Clan War League</span>
              </div>

              <div className="kpi-cell">
                <span className="kpi-kicker">CAPITAL POINTS</span>
                <span className="kpi-big tabular">
                  {formatCompact(clan.clanCapitalPoints || 0)}
                </span>
                <span className="kpi-sub">
                  {clan.capitalLeague?.name || 'Unranked'}
                </span>
              </div>

              <div className="kpi-cell">
                <span className="kpi-kicker">DONATIONS</span>
                <span className="kpi-big tabular">
                  {Number(totalDonations).toLocaleString()}
                </span>
                <span className="kpi-sub tabular">
                  Received {Number(totalReceived).toLocaleString()}
                </span>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Full-Width Members Roster Panel */}
      {clanDetails && memberList.length > 0 && (
        <section className="panel" aria-label="Clan Members">
          <div className="panel-header clan-members-header">
            <div>
              <h3 className="panel-title tabular">
                Clan Members ({memberList.length}/50)
              </h3>
              <p className="panel-sub">
                Sorted by {activeSortMeta.desc}.
              </p>
            </div>

            <ClanSortSelector value={sortBy} onChange={setSortBy} />
          </div>

          <div className="clan-roster-list">
            <div className="clan-roster-head tabular">
              <span>#</span>
              <span>Player</span>
              <span>Role</span>
              <span>Town Hall</span>
              <span>Trophies</span>
              <span>Donations</span>
              <span>Received</span>
            </div>

            {sortedMembers.map((member) => {
                const thSrc = getTownHallIconUrl(member.townHallLevel);
                return (
                  <div key={member.tag} className="clan-roster-row tabular">
                    <span className="clan-roster-rank">
                      #{member.clanRank || '—'}
                    </span>

                    <div className="clan-roster-player">
                      <span className="clan-member-name">{member.name}</span>
                      <span className="clan-member-role">{member.tag}</span>
                    </div>

                    <div className="clan-roster-role">
                      <span
                        className={`clan-role-badge role-${member.role || 'member'}`}
                      >
                        {formatRole(member.role)}
                      </span>
                    </div>

                    <div className="clan-roster-th">
                      {thSrc && (
                        <img
                          src={thSrc}
                          alt=""
                          className="clan-th-mini"
                          loading="lazy"
                        />
                      )}
                      <span>TH{member.townHallLevel || '?'}</span>
                    </div>

                    <div className="clan-roster-trophies">
                      {(member.leagueTier?.iconUrls?.small ||
                        member.league?.iconUrls?.small) && (
                        <img
                          src={
                            member.leagueTier?.iconUrls?.small ||
                            member.league?.iconUrls?.small
                          }
                          alt={
                            member.leagueTier?.name ||
                            member.league?.name ||
                            'League'
                          }
                          title={
                            member.leagueTier?.name ||
                            member.league?.name ||
                            'Unranked'
                          }
                          className="clan-league-mini"
                          loading="lazy"
                        />
                      )}
                      <Trophy size={13} aria-hidden="true" />
                      <span>{Number(member.trophies || 0).toLocaleString()}</span>
                    </div>

                    <div className="clan-roster-donations">
                      <span className="clan-mobile-col-label">Donated: </span>
                      <span>{Number(member.donations || 0).toLocaleString()}</span>
                    </div>

                    <div className="clan-roster-received">
                      <span className="clan-mobile-col-label">Received: </span>
                      <span>
                        {Number(member.donationsReceived || 0).toLocaleString()}
                      </span>
                    </div>
                  </div>
                );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

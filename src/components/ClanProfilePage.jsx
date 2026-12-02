import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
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
  HERO_BACKDROP_URL,
} from '../data/cocIcons.js';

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

export default function ClanProfilePage({
  playerName,
  basicClan,
  clanDetails,
  loading,
  error,
  onRetry,
  onBack,
}) {
  const [copied, setCopied] = useState(false);
  const [sceneryFailed, setSceneryFailed] = useState(false);
  const [memberQuery, setMemberQuery] = useState('');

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

  const filteredMembers = useMemo(() => {
    const q = memberQuery.trim().toLowerCase();
    return memberList.filter((m) => {
      if (
        q &&
        !`${m.name} ${m.tag} ${formatRole(m.role)}`.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [memberList, memberQuery]);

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
          <span>Back to {playerName || 'Player'}</span>
        </button>
      </div>

      {/* Full-Width Clan Showcase Hero */}
      <section className="hero-banner hero-showcase" aria-label={`${clan.name} Overview`}>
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
          <div className="panel-header">
            <div>
              <h3 className="panel-title tabular">
                Clan Members ({memberList.length}/50)
              </h3>
              <p className="panel-sub">
                Season roster sorted by clan rank, Town Hall, and donations.
              </p>
            </div>

            <div className="controls-row">
              <input
                type="search"
                className="mini-search"
                placeholder="Filter by name, tag, or role..."
                value={memberQuery}
                onChange={(e) => setMemberQuery(e.target.value)}
              />
            </div>
          </div>

          {filteredMembers.length === 0 ? (
            <div className="empty-state">
              No clan members match your filter or search query.
            </div>
          ) : (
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

              {filteredMembers.map((member) => {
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
                      <span className="clan-role-badge">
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
          )}
        </section>
      )}
    </div>
  );
}

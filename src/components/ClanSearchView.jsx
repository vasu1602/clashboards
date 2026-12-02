import React from 'react';
import {
  AlertCircle,
  ChevronRight,
  Loader2,
  MapPin,
  Search,
  Shield,
  Users,
} from 'lucide-react';
import { formatCompact } from '../data/cocCatalog.js';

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

export default function ClanSearchView({
  query,
  onQueryChange,
  onSearch,
  loading,
  error,
  results,
  hasSearched,
  playerClan,
  onSelectClan,
}) {
  function handleSubmit(e) {
    e.preventDefault();
    onSearch(query);
  }

  return (
    <section className="verify-shell clan-search-shell" aria-label="Clan Search">
      <div className="verify-card clan-search-card">
        <div className="verify-header">
          <h2 className="verify-title">Find a Clan</h2>
          <p className="verify-sub">
            Search any Clash of Clans clan by name or #TAG to view points, war
            record, leagues, and members.
          </p>
        </div>

        {error && (
          <div className="status-banner error" role="alert">
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>{error}</div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="clan-search-form">
          <div className="input-with-icon clan-search-input-wrap">
            <Search size={16} className="field-icon" />
            <input
              id="clan-search-input"
              type="search"
              className="verify-input"
              placeholder="Clan name or #TAG (e.g. Faulty Devils or #2LRQL9LJR)"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              spellCheck={false}
              required
              autoComplete="off"
            />
          </div>

          <button
            type="submit"
            className="btn-primary clan-search-submit"
            disabled={loading || !query.trim()}
          >
            {loading && <Loader2 size={16} className="spin" />}
            <span>{loading ? 'Searching...' : 'Search Clan'}</span>
          </button>
        </form>

        {playerClan && (
          <div className="demo-box">
            <div className="demo-box-header">
              <span>Current player&apos;s clan</span>
            </div>
            <button
              type="button"
              className="clan-result-card clan-current-card"
              onClick={() => onSelectClan(playerClan)}
            >
              <div className="clan-result-left">
                <div className="clan-result-badge-wrap">
                  {playerClan.badgeUrls?.medium || playerClan.badgeUrls?.small ? (
                    <img
                      src={
                        playerClan.badgeUrls.medium || playerClan.badgeUrls.small
                      }
                      alt=""
                      className="clan-result-badge"
                    />
                  ) : (
                    <Shield size={20} />
                  )}
                </div>
                <div className="clan-result-info">
                  <div className="clan-result-top">
                    <span className="clan-result-name">{playerClan.name}</span>
                    <span className="clan-result-tag tabular">
                      {playerClan.tag}
                    </span>
                  </div>
                  <div className="clan-result-meta tabular">
                    {playerClan.clanLevel ? `Level ${playerClan.clanLevel}` : 'View clan details'}
                  </div>
                </div>
              </div>
              <ChevronRight size={16} className="clan-link-arrow" />
            </button>
          </div>
        )}

        {hasSearched && !loading && (
          <div className="clan-results-block">
            <div className="clan-results-head tabular">
              <span>
                {results.length}{' '}
                {results.length === 1 ? 'clan found' : 'clans found'}
              </span>
            </div>

            {results.length === 0 ? (
              <div className="empty-state" style={{ padding: '24px 12px' }}>
                No clans matched your search. Check the spelling or enter the exact
                #TAG.
              </div>
            ) : (
              <div className="clan-results-list">
                {results.map((clan) => {
                  const badgeSrc =
                    clan.badgeUrls?.medium ||
                    clan.badgeUrls?.small ||
                    clan.badgeUrls?.large ||
                    '';
                  return (
                    <button
                      key={clan.tag}
                      type="button"
                      className="clan-result-card"
                      onClick={() => onSelectClan(clan)}
                    >
                      <div className="clan-result-left">
                        <div className="clan-result-badge-wrap">
                          {badgeSrc ? (
                            <img
                              src={badgeSrc}
                              alt=""
                              className="clan-result-badge"
                              loading="lazy"
                            />
                          ) : (
                            <Shield size={20} />
                          )}
                        </div>

                        <div className="clan-result-info">
                          <div className="clan-result-top">
                            <span className="clan-result-name">{clan.name}</span>
                            <span className="clan-result-tag tabular">
                              {clan.tag}
                            </span>
                          </div>

                          <div className="clan-result-meta tabular">
                            <span>Lvl {clan.clanLevel || 1}</span>
                            <span className="meta-dot">·</span>
                            <span className="clan-meta-inline">
                              <Users size={12} aria-hidden="true" />
                              <span>{clan.members ?? 0}/50</span>
                            </span>
                            {clan.location?.name && (
                              <>
                                <span className="meta-dot">·</span>
                                <span className="clan-meta-inline">
                                  <MapPin size={12} aria-hidden="true" />
                                  <span>{clan.location.name}</span>
                                </span>
                              </>
                            )}
                            {clan.type && (
                              <>
                                <span className="meta-dot">·</span>
                                <span>{formatClanType(clan.type)}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="clan-result-right tabular">
                        <div className="clan-result-points">
                          {formatCompact(clan.clanPoints || 0)} pts
                        </div>
                        <div className="clan-result-league">
                          {clan.warLeague?.name || 'Unranked'}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

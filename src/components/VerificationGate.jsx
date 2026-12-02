import React, { useState } from 'react';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Hash,
  KeyRound,
  Loader2,
  X,
} from 'lucide-react';

export default function VerificationGate({
  onVerify,
  loading,
  error,
  apiMode,
  canConfigureToken = true,
  demoPlayers,
  bookmarks = [],
  onRemoveBookmark,
  onOpenSetup,
}) {
  const [tag, setTag] = useState('');
  const [apiToken, setApiToken] = useState('');
  const [showToken, setShowToken] = useState(false);

  function handleSubmit(e) {
    e.preventDefault();
    onVerify(tag, apiToken);
  }

  function fillDemoAccount(demo) {
    setTag(demo.tag);
    setApiToken(demo.verifyToken || '');
  }

  function handleSelectBookmark(bm) {
    setTag(bm.tag);
    const savedTok = bm.apiToken || '';
    setApiToken(savedTok);
    onVerify(bm.tag, savedTok);
  }

  return (
    <section className="verify-shell" aria-label="Player Lookup">
      <div className="verify-card">
        <div className="verify-header">
          <h2 className="verify-title">Look up your base</h2>
          <p className="verify-sub">
            Enter your Clash of Clans player tag to track upgrades, costs, and
            build time for your Town Hall.
          </p>
        </div>

        {error && (
          <div className="status-banner error" role="alert">
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <div>{error}</div>
              {apiMode === 'demo' && canConfigureToken && (
                <button
                  type="button"
                  className="btn-plain"
                  onClick={onOpenSetup}
                  style={{ paddingLeft: 0 }}
                >
                  Connect live Supercell API key
                </button>
              )}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="verify-form">
          <div className="field-block">
            <label htmlFor="player-tag-input" className="field-label">
              Player Tag
            </label>
            <div className="input-with-icon">
              <Hash size={16} className="field-icon" />
              <input
                id="player-tag-input"
                type="text"
                className="verify-input verify-input-tag tabular"
                placeholder="e.g. #2PP or #9Q8V2L0P"
                value={tag}
                onChange={(e) => {
                  const cleaned = e.target.value
                    .toUpperCase()
                    .replace(/[^#0-9A-Z]/g, '');
                  setTag(cleaned);
                }}
                autoCapitalize="characters"
                spellCheck={false}
                required
                autoComplete="off"
              />
            </div>
            <p className="field-hint">
              Shown below your name on your Clash of Clans profile.
            </p>
          </div>

          <div className="field-block">
            <label htmlFor="player-api-input" className="field-label">
              In-Game API Token (Optional)
            </label>
            <div className="input-with-icon">
              <KeyRound size={16} className="field-icon" />
              <input
                id="player-api-input"
                type={showToken ? 'text' : 'password'}
                className="verify-input tabular"
                placeholder="Optional: verify ownership"
                value={apiToken}
                onChange={(e) => setApiToken(e.target.value)}
                autoComplete="off"
                style={{ paddingRight: 48 }}
              />
              <button
                type="button"
                className="eye-btn"
                onClick={() => setShowToken((v) => !v)}
                aria-label={showToken ? 'Hide API token' : 'Show API token'}
              >
                {showToken ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            <p className="field-hint">
              Leave blank to scan using your Player Tag, or add your API Token
              from Clash of Clans Settings to mark as verified.
            </p>
          </div>

          <button
            type="submit"
            className="btn-primary verify-submit"
            disabled={loading || !tag.trim()}
          >
            {loading && <Loader2 size={16} className="spin" />}
            <span>{loading ? 'Loading base...' : 'Scan Base'}</span>
          </button>
        </form>

        {bookmarks.length > 0 && (
          <div className="demo-box">
            <div className="demo-box-header">
              <span>Saved tags</span>
            </div>
            <div className="demo-cards">
              {bookmarks.map((bm) => (
                <div key={bm.tag} className="saved-tag-card">
                  <button
                    type="button"
                    className="saved-tag-open"
                    onClick={() => handleSelectBookmark(bm)}
                    disabled={loading}
                  >
                    <div className="demo-account-top">
                      <span>{bm.name}</span>
                      <span className="tabular">TH{bm.townHallLevel}</span>
                    </div>
                    <div className="demo-account-creds tabular">
                      <span>{bm.tag}</span>
                      <span>Open</span>
                    </div>
                  </button>
                  <button
                    type="button"
                    className="saved-tag-remove"
                    onClick={() => onRemoveBookmark(bm.tag)}
                    aria-label={`Remove ${bm.name}`}
                    title={`Remove ${bm.name}`}
                  >
                    <X size={16} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {apiMode === 'demo' && demoPlayers.length > 0 && (
          <div className="demo-box">
            <div className="demo-box-header">
              <span>Sample accounts for demo testing</span>
              {canConfigureToken && (
                <button
                  type="button"
                  className="btn-plain"
                  onClick={onOpenSetup}
                  style={{ minHeight: 32, padding: 0 }}
                >
                  Use live API key
                </button>
              )}
            </div>
            <div className="demo-cards">
              {demoPlayers.map((dp) => (
                <button
                  key={dp.tag}
                  type="button"
                  className="demo-account-pill"
                  onClick={() => fillDemoAccount(dp)}
                >
                  <div className="demo-account-top">
                    <span>{dp.name}</span>
                    <span className="tabular">TH{dp.townHallLevel}</span>
                  </div>
                  <div className="demo-account-creds tabular">
                    <span>{dp.tag}</span>
                    <span>Token: {dp.verifyToken}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

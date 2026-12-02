import React from 'react';
import { Moon, Sun } from 'lucide-react';
import ClashBoardsLogo from './ClashBoardsLogo.jsx';

export default function HeaderBar({
  verifiedPlayer,
  onSwitchAccount,
  theme,
  onToggleTheme,
}) {
  const isDark = theme === 'dark';

  return (
    <header className="topbar">
      <div className="brand">
        <div className="brand-crest" aria-hidden="true">
          <ClashBoardsLogo size={24} />
        </div>
        <div>
          <h1 className="brand-title">Clash Boards</h1>
          <p className="brand-sub">
            Player verification and Town Hall upgrade tracker
          </p>
        </div>
      </div>

      <div className="header-actions">
        {verifiedPlayer && (
          <button
            type="button"
            className="btn-outline"
            onClick={onSwitchAccount}
          >
            <span>Switch Tag</span>
          </button>
        )}

        <button
          type="button"
          className="btn-outline theme-toggle-btn"
          onClick={onToggleTheme}
          aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
        >
          {isDark ? <Sun size={16} /> : <Moon size={16} />}
          <span>{isDark ? 'Light' : 'Dark'}</span>
        </button>
      </div>
    </header>
  );
}

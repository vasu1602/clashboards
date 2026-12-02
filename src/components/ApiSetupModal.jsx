import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  X,
} from 'lucide-react';

export default function ApiSetupModal({ open, onClose, apiMode, onModeChange }) {
  const [publicIp, setPublicIp] = useState('');
  const [ipLoading, setIpLoading] = useState(false);
  const [copiedIp, setCopiedIp] = useState(false);
  const [devToken, setDevToken] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setSuccessMsg('');
    setIpLoading(true);
    fetch('/api/config/public-ip')
      .then((res) => res.json())
      .then((data) => {
        setPublicIp(data.ip || '');
      })
      .catch(() => setPublicIp(''))
      .finally(() => setIpLoading(false));
  }, [open]);

  if (!open) return null;

  async function handleCopyIp() {
    if (!publicIp) return;
    try {
      await navigator.clipboard.writeText(publicIp);
      setCopiedIp(true);
      setTimeout(() => setCopiedIp(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  }

  async function handleActivateLive(e) {
    e.preventDefault();
    if (!devToken.trim()) return;
    setSaving(true);
    setError('');
    setSuccessMsg('');

    try {
      const res = await fetch('/api/config/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: devToken.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not activate live API key.');
      }
      onModeChange('live');
      setDevToken('');
      setSuccessMsg('Live API key saved. You can now verify any real player tag.');
    } catch (err) {
      setError(err.message || 'Failed to validate developer token.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDisableLive() {
    setSaving(true);
    setError('');
    try {
      await fetch('/api/config/token', { method: 'DELETE' });
      onModeChange('demo');
      setSuccessMsg('Switched to Demo Mode.');
    } catch {
      setError('Failed to switch to Demo Mode.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3 className="modal-title">Supercell API Connection</h3>
            <span
              className={`status-text ${apiMode === 'live' ? 'live' : 'demo'}`}
              style={{ marginTop: 4 }}
            >
              <span className="status-dot" />
              <span>{apiMode === 'live' ? 'Live mode active' : 'Demo mode active'}</span>
            </span>
          </div>
          <button
            type="button"
            className="btn-outline modal-close-btn"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginTop: 0 }}>
          {apiMode === 'live'
            ? 'Live verification is active. You can replace the developer key below or switch back to demo profiles.'
            : 'To verify real Clash of Clans accounts, generate a developer key tied to this machine’s public IPv4 address.'}
        </p>

        <div className="ip-row">
          <div className="ip-meta">
            <span className="ip-label">Server Public IPv4</span>
            <span className="ip-value tabular">
              {ipLoading ? 'Detecting...' : publicIp || 'Unavailable'}
            </span>
          </div>
          {publicIp && (
            <button type="button" className="btn-outline" onClick={handleCopyIp}>
              {copiedIp ? <Check size={16} /> : <Copy size={16} />}
              <span>{copiedIp ? 'Copied' : 'Copy IP'}</span>
            </button>
          )}
        </div>

        <ol className="steps-list">
          <li>
            Sign in at{' '}
            <a
              href="https://developer.clashofclans.com/"
              target="_blank"
              rel="noreferrer"
            >
              developer.clashofclans.com
            </a>{' '}
            and open My Account to create a new key.
          </li>
          <li>
            Add the IPv4 address above under Allowed IP Addresses and create the key.
          </li>
          <li>
            Paste the generated token below to{' '}
            {apiMode === 'live' ? 'update the active server key:' : 'enable live lookups:'}
          </li>
        </ol>

        {error && (
          <div className="status-banner error" role="alert" style={{ marginBottom: 16 }}>
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>{error}</div>
          </div>
        )}

        {successMsg && (
          <div className="status-banner success" role="status" style={{ marginBottom: 16 }}>
            <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>{successMsg}</div>
          </div>
        )}

        <form onSubmit={handleActivateLive} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <textarea
            rows={3}
            className="modal-textarea tabular"
            placeholder="Paste Supercell developer token..."
            value={devToken}
            onChange={(e) => setDevToken(e.target.value)}
          />
          <div className="modal-actions">
            <button
              type="submit"
              className="btn-primary"
              disabled={saving || !devToken.trim()}
            >
              {saving && <Loader2 size={16} className="spin" />}
              <span>
                {saving
                  ? 'Validating...'
                  : apiMode === 'live'
                    ? 'Update Live Key'
                    : 'Activate Live API'}
              </span>
            </button>

            {apiMode === 'live' && (
              <button
                type="button"
                className="btn-outline"
                onClick={handleDisableLive}
                disabled={saving}
              >
                Use Demo Mode
              </button>
            )}

            <button type="button" className="btn-outline" onClick={onClose}>
              Close
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

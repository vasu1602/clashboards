import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, FileUp, Trash2, Upload, X } from 'lucide-react';

export function VillageJsonForm({
  villageData,
  villageError,
  onImportVillage,
  onClearVillage,
  onSuccess,
}) {
  const [jsonInput, setJsonInput] = useState('');
  const [fileError, setFileError] = useState('');
  const fileInputRef = useRef(null);

  function handleSubmit(e) {
    e.preventDefault();
    if (!jsonInput.trim()) return;
    setFileError('');
    const ok = onImportVillage(jsonInput.trim());
    if (ok) {
      setJsonInput('');
      onSuccess?.();
    }
  }

  async function handleFileSelect(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileError('');
    try {
      const text = await file.text();
      setJsonInput(text);
      const ok = onImportVillage(text.trim());
      if (ok) {
        setJsonInput('');
        onSuccess?.();
      }
    } catch {
      setFileError('Could not read the selected file.');
    } finally {
      e.target.value = '';
    }
  }

  const activeError = fileError || villageError;

  return (
    <div className="village-form-stack">
      <p className="panel-sub">
        In Clash of Clans, open <strong>Settings → More Settings</strong> and tap{' '}
        <strong>Export Village Data</strong>. Upload the `.json` file or paste the
        copied JSON below for full till-date base tracking.
      </p>

      {activeError && (
        <div className="status-banner error" role="alert" style={{ marginBottom: 0 }}>
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>{activeError}</div>
        </div>
      )}

      <div className="file-upload-row">
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          className="file-input-hidden"
          onChange={handleFileSelect}
          aria-label="Upload village JSON file"
        />
        <button
          type="button"
          className="btn-outline"
          onClick={() => fileInputRef.current?.click()}
        >
          <FileUp size={16} />
          <span>Choose .json File</span>
        </button>

        {villageData && (
          <button
            type="button"
            className="btn-outline"
            onClick={() => {
              onClearVillage();
              onSuccess?.();
            }}
          >
            <Trash2 size={16} />
            <span>Clear Data</span>
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="village-import-form">
        <textarea
          rows={4}
          className="modal-textarea tabular"
          placeholder='Or paste exported village JSON here (e.g. {"tag":"#...","buildings":[...]})'
          value={jsonInput}
          onChange={(e) => setJsonInput(e.target.value)}
        />
        <div className="modal-actions">
          <button
            type="submit"
            className="btn-primary"
            disabled={!jsonInput.trim()}
          >
            <Upload size={16} />
            <span>{villageData ? 'Update Village JSON' : 'Import Village JSON'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

export default function VillageImportModal({
  open,
  onClose,
  playerTag,
  villageData,
  villageError,
  onImportVillage,
  onClearVillage,
}) {
  useEffect(() => {
    if (!open) return undefined;
    function onKeyDown(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3 className="modal-title">Village JSON Import</h3>
            <p className="upgrade-modal-sub tabular">
              Verified account: {playerTag}
            </p>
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

        <VillageJsonForm
          villageData={villageData}
          villageError={villageError}
          onImportVillage={onImportVillage}
          onClearVillage={onClearVillage}
          onSuccess={onClose}
        />

        <div className="modal-actions" style={{ marginTop: 16 }}>
          <button type="button" className="btn-outline" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

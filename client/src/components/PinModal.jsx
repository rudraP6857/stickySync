import React, { useState } from 'react';
import { api } from '../api';

export default function PinModal({
  currentPin,
  initialTab = 'share',
  autoBackupPin = '',
  autoBackupEnabled = false,
  onSetAutoBackup,
  onClose,
  onConnectPin,
  onChangePin,
  onCreateNew,
  onClearBoard,
}) {
  const [tab, setTab] = useState(initialTab);
  const [connectInput, setConnectInput] = useState('');
  const [customPinInput, setCustomPinInput] = useState(currentPin || '');
  const [backupPinInput, setBackupPinInput] = useState(
    () => autoBackupPin || localStorage.getItem('stickysync_backup_pin') || '9876'
  );
  const [backupSuccess, setBackupSuccess] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleConnect(e) {
    e.preventDefault();
    setError('');
    setBackupSuccess('');
    setBusy(true);
    try {
      await onConnectPin(connectInput.trim());
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleChangePin(e) {
    e.preventDefault();
    setError('');
    setBackupSuccess('');
    setBusy(true);
    try {
      await onChangePin(customPinInput.trim());
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateFresh() {
    setError('');
    setBackupSuccess('');
    setBusy(true);
    try {
      await onCreateNew();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleClear() {
    if (
      !window.confirm(
        'Clear all notes, arrows, and trackers on this board? (Your PIN stays the same, and you can press Ctrl+Z to undo.)'
      )
    ) {
      return;
    }
    setError('');
    setBackupSuccess('');
    setBusy(true);
    try {
      await onClearBoard();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleBackupNow(e) {
    e.preventDefault();
    setError('');
    setBackupSuccess('');
    const targetPin = backupPinInput.trim();
    setBusy(true);
    try {
      await api.backupWorkspace(currentPin, targetPin, false);
      localStorage.setItem('stickysync_backup_pin', targetPin);
      setBackupSuccess(`Backed up all notes & tasks to PIN ${targetPin}!`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleAutoBackup() {
    setError('');
    setBackupSuccess('');
    if (autoBackupEnabled) {
      onSetAutoBackup('', false);
      setBackupSuccess('Auto-Backup stopped.');
      return;
    }

    const targetPin = backupPinInput.trim();
    if (!/^\d{4,6}$/.test(targetPin)) {
      setError('Backup PIN must be 4 to 6 digits.');
      return;
    }
    if (targetPin === currentPin) {
      setError('Backup PIN must be different from your active PIN.');
      return;
    }

    setBusy(true);
    try {
      // Initial Safe Mode backup + enable ongoing auto-backup until stopped
      await api.backupWorkspace(currentPin, targetPin, true);
      onSetAutoBackup(targetPin, true);
      setBackupSuccess(
        `Auto-Backup (Safe Mode) active! Changes will auto-save to PIN ${targetPin} until you stop it.`
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card">
        <div className="modal-head">
          <h2>Workspace PIN &amp; Backup</h2>
          <button type="button" className="close-x" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="pin-tabs" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
          <button
            type="button"
            className={`pin-tab ${tab === 'share' ? 'active' : ''}`}
            onClick={() => {
              setTab('share');
              setError('');
              setBackupSuccess('');
            }}
          >
            My PIN
          </button>
          <button
            type="button"
            className={`pin-tab ${tab === 'enter' ? 'active' : ''}`}
            onClick={() => {
              setTab('enter');
              setError('');
              setBackupSuccess('');
            }}
          >
            Connect
          </button>
          <button
            type="button"
            className={`pin-tab ${tab === 'backup' ? 'active' : ''}`}
            onClick={() => {
              setTab('backup');
              setError('');
              setBackupSuccess('');
            }}
          >
            Backup
          </button>
          <button
            type="button"
            className={`pin-tab ${tab === 'new' ? 'active' : ''}`}
            onClick={() => {
              setTab('new');
              setError('');
              setBackupSuccess('');
            }}
          >
            Reset
          </button>
        </div>

        {error && <div className="error-banner">{error}</div>}
        {backupSuccess && <div className="success-banner">{backupSuccess}</div>}

        {tab === 'share' && (
          <div>
            <div className="pin-display-box">
              <div className="pin-label-accent">Your Active Sync PIN</div>
              <div className="big-pin">{currentPin}</div>
              <div className="modal-desc" style={{ marginBottom: 0 }}>
                Open this app on your mobile, click <strong>Connect Device</strong>, and enter{' '}
                <strong>{currentPin}</strong> to sync your sticky notes &amp; daily trackers.
              </div>
            </div>

            <form onSubmit={handleChangePin}>
              <label className="field-label">Customize PIN (4–6 digits, e.g. 1234)</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  className="text-input"
                  style={{ marginBottom: 0, letterSpacing: '0.18em', fontWeight: 700 }}
                  maxLength={6}
                  value={customPinInput}
                  onChange={(e) => setCustomPinInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="1234"
                />
                <button
                  type="submit"
                  className="secondary-action"
                  disabled={busy}
                  style={{ whiteSpace: 'nowrap' }}
                >
                  {busy ? 'Saving...' : 'Save PIN'}
                </button>
              </div>
            </form>
          </div>
        )}

        {tab === 'enter' && (
          <form onSubmit={handleConnect}>
            <p className="modal-desc">
              Enter the 4–6 digit PIN from your laptop or backup (e.g. <strong>1234</strong> or{' '}
              <strong>9876</strong>) to load and sync that workspace:
            </p>
            <input
              className="pin-input"
              maxLength={6}
              placeholder="1234"
              value={connectInput}
              onChange={(e) => setConnectInput(e.target.value.replace(/\D/g, ''))}
              autoFocus
            />
            <button type="submit" className="primary-action" disabled={busy}>
              {busy ? 'Connecting...' : 'Connect & Sync Workspace'}
            </button>
          </form>
        )}

        {tab === 'backup' && (
          <div>
            <p className="modal-desc">
              Keep a live <strong>Safe Mode</strong> backup on a secondary PIN (e.g.{' '}
              <strong>9876</strong>). Every note/task update automatically copies to your backup
              PIN until you stop it—and clearing your main board never erases the backup.
            </p>

            <form onSubmit={handleBackupNow}>
              <label className="field-label">Secondary Backup PIN (4–6 digits)</label>
              <input
                className="pin-input"
                maxLength={6}
                placeholder="9876"
                value={backupPinInput}
                disabled={autoBackupEnabled}
                onChange={(e) => setBackupPinInput(e.target.value.replace(/\D/g, ''))}
              />

              <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
                <button
                  type="button"
                  className={
                    autoBackupEnabled ? 'secondary-action btn-danger-soft' : 'primary-action'
                  }
                  style={{ flex: 1, fontWeight: 700 }}
                  onClick={handleToggleAutoBackup}
                  disabled={busy}
                >
                  {autoBackupEnabled
                    ? `⏹ Stop Auto-Backup (→ ${autoBackupPin})`
                    : '🛡 Start Auto-Backup (Safe Mode)'}
                </button>

                <button
                  type="submit"
                  className="secondary-action btn-accent-soft"
                  disabled={busy}
                  style={{ whiteSpace: 'nowrap', fontWeight: 700 }}
                >
                  {busy ? '...' : 'Backup Now'}
                </button>
              </div>
            </form>
          </div>
        )}

        {tab === 'new' && (
          <div>
            <p className="modal-desc" style={{ marginBottom: 14 }}>
              Create a separate empty board with a new PIN, or clear all items on your current board
              (<strong>{currentPin}</strong>).
            </p>
            <button
              type="button"
              className="primary-action"
              onClick={handleCreateFresh}
              disabled={busy}
              style={{ marginBottom: 10 }}
            >
              {busy ? 'Creating...' : 'Create Fresh Empty Board'}
            </button>

            <button
              type="button"
              className="secondary-action btn-danger-soft"
              onClick={handleClear}
              disabled={busy}
              style={{ width: '100%' }}
            >
              Clear Current Board
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

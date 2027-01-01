import React, { useState } from 'react';
import { api } from '../api';

export default function PinModal({
  currentPin,
  initialTab = 'share',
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
    () => localStorage.getItem('stickysync_backup_pin') || '9876'
  );
  const [backupSuccess, setBackupSuccess] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleConnect(e) {
    e.preventDefault();
    setError('');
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
    if (!window.confirm('Clear all notes, arrows, and trackers on this board? (Your PIN stays the same.)')) {
      return;
    }
    setError('');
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

  async function handleBackup(e) {
    e.preventDefault();
    setError('');
    setBackupSuccess('');
    const targetPin = backupPinInput.trim();
    setBusy(true);
    try {
      await api.backupWorkspace(currentPin, targetPin);
      localStorage.setItem('stickysync_backup_pin', targetPin);
      setBackupSuccess(`Backed up all notes & tasks to PIN ${targetPin}!`);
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
          <h2>Connect Devices with PIN</h2>
          <button type="button" className="close-x" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="pin-tabs">
          <button
            type="button"
            className={`pin-tab ${tab === 'share' ? 'active' : ''}`}
            onClick={() => {
              setTab('share');
              setError('');
            }}
          >
            My Device PIN
          </button>
          <button
            type="button"
            className={`pin-tab ${tab === 'enter' ? 'active' : ''}`}
            onClick={() => {
              setTab('enter');
              setError('');
            }}
          >
            Enter PIN
          </button>
          <button
            type="button"
            className={`pin-tab ${tab === 'new' ? 'active' : ''}`}
            onClick={() => {
              setTab('new');
              setError('');
            }}
          >
            New Board
          </button>
        </div>

        {error && <div className="error-banner">{error}</div>}
        {backupSuccess && (
          <div
            style={{
              background: '#f0fdf4',
              border: '1px solid #bbf7d0',
              color: '#166534',
              padding: '8px 10px',
              borderRadius: 9,
              fontSize: 12,
              marginBottom: 12,
              fontWeight: 600,
            }}
          >
            {backupSuccess}
          </div>
        )}

        {tab === 'share' && (
          <div>
            <div className="pin-display-box">
              <div style={{ fontSize: 12, color: '#4338ca', fontWeight: 700 }}>
                Your Active Sync PIN
              </div>
              <div className="big-pin">{currentPin}</div>
              <div style={{ fontSize: 12, color: '#64748b', lineHeight: 1.45 }}>
                Open this app on your mobile or another browser, click{' '}
                <strong>Connect Device</strong>, and enter <strong>{currentPin}</strong> to sync
                your exact sticky notes &amp; daily trackers.
              </div>
            </div>

            <form onSubmit={handleChangePin} style={{ marginBottom: 14 }}>
              <label className="field-label">Customize PIN (4–6 digits, e.g. 1023)</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  className="text-input"
                  style={{ marginBottom: 0, letterSpacing: '0.18em', fontWeight: 700 }}
                  maxLength={6}
                  value={customPinInput}
                  onChange={(e) => setCustomPinInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="1023"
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

            <button
              type="button"
              className="secondary-action"
              onClick={handleClear}
              disabled={busy}
              style={{ width: '100%', color: '#b91c1c', borderColor: '#fecaca', background: '#fff1f2' }}
            >
                        <form onSubmit={handleBackup} style={{ marginBottom: 14 }}>
              <label className="field-label">Backup Snapshot to Another PIN (e.g. 9876)</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  className="text-input"
                  style={{ marginBottom: 0, letterSpacing: '0.18em', fontWeight: 700 }}
                  maxLength={6}
                  value={backupPinInput}
                  onChange={(e) => setBackupPinInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="9876"
                />
                <button
                  type="submit"
                  className="secondary-action"
                  disabled={busy}
                  style={{
                    whiteSpace: 'nowrap',
                    background: '#eef2ff',
                    color: '#4338ca',
                    borderColor: '#c7d2fe',
                  }}
                >
                  {busy ? 'Backing up...' : 'Backup Now'}
                </button>
              </div>
            </form>
              Clear Current Board (Start Empty)
            </button>
          </div>
        )}

        {tab === 'enter' && (
          <form onSubmit={handleConnect}>
            <p style={{ fontSize: 12.5, color: '#64748b', lineHeight: 1.45, marginBottom: 12 }}>
              Enter the 4–6 digit PIN shown on your laptop (e.g. <strong>1023</strong>) to sync
              that workspace onto this device:
            </p>
            <input
              className="pin-input"
              maxLength={6}
              placeholder="1023"
              value={connectInput}
              onChange={(e) => setConnectInput(e.target.value.replace(/\D/g, ''))}
              autoFocus
            />
            <button type="submit" className="primary-action" disabled={busy}>
              {busy ? 'Connecting...' : 'Connect & Sync Workspace'}
            </button>
          </form>
        )}

        {tab === 'new' && (
          <div>
            <p style={{ fontSize: 12.5, color: '#64748b', lineHeight: 1.5, marginBottom: 14 }}>
              Want a separate private workspace with a fresh PIN? Each board is isolated for single
              user tracking—no one else can edit your notes unless they connect with your PIN.
            </p>
            <button
              type="button"
              className="primary-action"
              onClick={handleCreateFresh}
              disabled={busy}
            >
              {busy ? 'Creating...' : 'Create Fresh Private Workspace'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

import React, { useEffect, useState } from 'react';

export default function ReminderModal({
  reminder,
  pendingCount,
  onSaveReminder,
  onTestNotify,
  onClose,
}) {
  const [enabled, setEnabled] = useState(Boolean(reminder?.enabled));
  const [time, setTime] = useState(reminder?.time || '21:00');
  const [permStatus, setPermStatus] = useState(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (typeof Notification !== 'undefined') {
      setPermStatus(Notification.permission);
    }
  }, []);

  async function ensurePermission() {
    if (typeof Notification === 'undefined') {
      setPermStatus('unsupported');
      return 'unsupported';
    }
    let current = Notification.permission;
    if (current === 'default') {
      try {
        current = await Notification.requestPermission();
      } catch {
        current = Notification.permission;
      }
    }
    setPermStatus(current);
    return current;
  }

  async function handleSave(e) {
    e.preventDefault();
    setMsg('');
    setBusy(true);
    try {
      const currentPerm = enabled ? await ensurePermission() : permStatus;
      const timeChanged = (reminder?.time || '21:00') !== time;

      onSaveReminder({
        enabled,
        time,
        lastNotifiedDate: timeChanged ? '' : reminder?.lastNotifiedDate || '',
      });

      if (!enabled) {
        setMsg('Daily reminder turned off.');
      } else if (currentPerm === 'granted') {
        setMsg(
          `System reminder saved for ${time} daily (fires if any tasks are still Not Done).`
        );
      } else {
        setMsg(
          `Reminder saved for ${time} (in-app popup active; browser permission is "${currentPerm}").`
        );
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleTest() {
    setMsg('');
    setBusy(true);
    try {
      const currentPerm = await ensurePermission();
      await onTestNotify();
      setMsg(
        currentPerm === 'granted'
          ? 'System notification sent! Check your device notification tray.'
          : `Permission is "${currentPerm}" — only the in-app popup ran. Allow notifications in browser site settings for system alerts.`
      );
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
          <h2>Daily Reminder Notification</h2>
          <button type="button" className="close-x" onClick={onClose}>
            ✕
          </button>
        </div>

        <p className="modal-desc" style={{ marginBottom: 14 }}>
          Get a system notification at your chosen time if any accounts are still{' '}
          <strong>Not Done</strong> for today. (Tasks marked <strong>No Need</strong> won&apos;t
          trigger it. Currently <strong>{pendingCount}</strong> pending today.)
        </p>

        {msg && <div className="success-banner">{msg}</div>}

        <form onSubmit={handleSave}>
          <label className="toggle-row">
            <span>Enable Daily Reminder</span>
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              style={{ width: 18, height: 18 }}
            />
          </label>

          <label className="field-label">Reminder Time (Local Time)</label>
          <input
            type="time"
            className="text-input"
            value={time}
            onChange={(e) => setTime(e.target.value)}
          />

          <div className="modal-subnote">
            System permission: <strong>{permStatus}</strong>
            {permStatus === 'denied' &&
              ' (Allow notifications in browser site settings to receive OS alerts.)'}
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="secondary-action"
              onClick={handleTest}
              disabled={busy}
              style={{ whiteSpace: 'nowrap' }}
            >
              🔔 Test Now
            </button>
            <button
              type="submit"
              className="primary-action"
              disabled={busy}
              style={{ flex: 1 }}
            >
              {busy ? 'Saving...' : 'Save Reminder'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
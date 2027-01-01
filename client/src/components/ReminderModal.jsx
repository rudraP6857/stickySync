import React, { useState } from 'react';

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

  async function handleSave(e) {
    e.preventDefault();
    setMsg('');
    if (enabled && typeof Notification !== 'undefined' && Notification.permission === 'default') {
      try {
        const res = await Notification.requestPermission();
        setPermStatus(res);
      } catch {
        // ignore permission error
      }
    }
    onSaveReminder({
      enabled,
      time,
      lastNotifiedDate: reminder?.lastNotifiedDate || '',
    });
    setMsg(
      enabled
        ? `Reminder saved for ${time} daily (fires if any tasks are still Not Done).`
        : 'Daily reminder turned off.'
    );
  }

  async function handleTest() {
    setMsg('');
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      try {
        const res = await Notification.requestPermission();
        setPermStatus(res);
      } catch {
        // ignore
      }
    }
    onTestNotify();
    setMsg('Test reminder triggered!');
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
          Get a local browser reminder at your chosen time if any accounts are still{' '}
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
            Browser permission: <strong>{permStatus}</strong>
            {permStatus === 'denied' &&
              ' (Allow notifications in browser site settings, or rely on the in-app banner.)'}
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="secondary-action"
              onClick={handleTest}
              style={{ whiteSpace: 'nowrap' }}
            >
              🔔 Test Now
            </button>
            <button type="submit" className="primary-action" style={{ flex: 1 }}>
              Save Reminder
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

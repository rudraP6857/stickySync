import React, { useState } from 'react';

const PRESETS = [
  { siteName: 'LeetCode', shortCode: 'LC', badgeColor: 'amber', taskTitle: 'Daily Task · POTD Today' },
  { siteName: 'GeeksforGeeks', shortCode: 'GFG', badgeColor: 'green', taskTitle: 'Daily Task · POTD Today' },
  { siteName: 'Codeforces', shortCode: 'CF', badgeColor: 'blue', taskTitle: '1 Problem Daily' },
  { siteName: 'GitHub', shortCode: 'GH', badgeColor: 'slate', taskTitle: 'Daily Commit' },
  { siteName: 'CodeChef', shortCode: 'CC', badgeColor: 'purple', taskTitle: 'Daily Practice' },
];

export default function AddTrackerModal({ onClose, onAddTracker }) {
  const [siteName, setSiteName] = useState('LeetCode');
  const [shortCode, setShortCode] = useState('LC');
  const [badgeColor, setBadgeColor] = useState('amber');
  const [taskTitle, setTaskTitle] = useState('Daily Task · POTD Today');
  const [accountsText, setAccountsText] = useState('Account 1, Account 2');
  const [busy, setBusy] = useState(false);

  function applyPreset(p) {
    setSiteName(p.siteName);
    setShortCode(p.shortCode);
    setBadgeColor(p.badgeColor);
    setTaskTitle(p.taskTitle);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!siteName.trim()) return;
    setBusy(true);
    try {
      const accounts = accountsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((label) => ({ label, handle: '' }));

      await onAddTracker({
        siteName: siteName.trim(),
        shortCode: (shortCode || siteName.slice(0, 2)).trim().toUpperCase(),
        badgeColor,
        taskTitle: taskTitle.trim() || 'Daily Task',
        accounts: accounts.length ? accounts : [{ label: 'Account 1', handle: '' }],
      });
      onClose();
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
          <h2>Add Daily Site Tracker</h2>
          <button type="button" className="close-x" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="preset-row">
          {PRESETS.map((p) => (
            <button
              key={p.siteName}
              type="button"
              className="preset-chip"
              onClick={() => applyPreset(p)}
            >
              {p.siteName}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit}>
          <label className="field-label">Site / Platform Name</label>
          <input
            className="text-input"
            value={siteName}
            onChange={(e) => {
              setSiteName(e.target.value);
              setShortCode(e.target.value.slice(0, 3).toUpperCase());
            }}
            placeholder="e.g. LeetCode, GFG, Duolingo"
            required
          />

          <label className="field-label">Daily Task Label</label>
          <input
            className="text-input"
            value={taskTitle}
            onChange={(e) => setTaskTitle(e.target.value)}
            placeholder="e.g. POTD Today"
          />

          <label className="field-label">Accounts (comma separated)</label>
          <input
            className="text-input"
            value={accountsText}
            onChange={(e) => setAccountsText(e.target.value)}
            placeholder="Account 1, Account 2, Account 3"
          />

          <button type="submit" className="primary-action" disabled={busy}>
            {busy ? 'Adding...' : 'Add Site Tracker Card'}
          </button>
        </form>
      </div>
    </div>
  );
}

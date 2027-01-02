import React, { useState } from 'react';

const PRESETS = [
  { siteName: 'LeetCode', shortCode: 'LC', badgeColor: 'amber', taskTitle: 'POTD' },
  { siteName: 'Matiks', shortCode: 'M', badgeColor: 'green', taskTitle: '365 days' },
  { siteName: 'Dubdub', shortCode: 'D', badgeColor: '#F96922', taskTitle: '30 days' },
  { siteName: 'TUF', shortCode: 'TUF', badgeColor: 'slate', taskTitle: '180 - 365 days' },
  { siteName: 'Atoms', shortCode: 'A', badgeColor: '#FC634A', taskTitle: '50 days' },
];

export const KNOWN_SITE_STYLES = [
  { match: ['leetcode', 'lc'], shortCode: 'LC', badgeColor: 'amber' },
  { match: ['geeksforgeeks', 'gfg'], shortCode: 'GFG', badgeColor: 'green' },
  { match: ['codeforces', 'cf'], shortCode: 'CF', badgeColor: 'blue' },
  { match: ['github', 'gh'], shortCode: 'GH', badgeColor: 'slate' },
  { match: ['codechef', 'cc'], shortCode: 'CC', badgeColor: 'brown' },
  { match: ['matiks'], shortCode: 'M', badgeColor: 'green' },
  { match: ['dubdub', 'dub'], shortCode: 'D', badgeColor: '#F96922' },
  { match: ['atoms', 'atom'], shortCode: 'A', badgeColor: '#FC634A' },
  { match: ['takeuforward', 'tuf', 'striver'], shortCode: 'TUF', badgeColor: 'slate' },
  { match: ['current affairs', 'ca360', '360'], shortCode: 'ca', badgeColor: 'blue' },
];

export const EXTRA_BADGE_BACKGROUNDS = {
  brown: 'linear-gradient(135deg, #92400e, #78350f)',
  gray: 'linear-gradient(135deg, #64748b, #475569)',
};

const BADGE_COLOR_OPTIONS = [
  { value: 'amber', label: 'Amber', preview: 'linear-gradient(135deg, #f59e0b, #ea580c)' },
  { value: 'green', label: 'Green', preview: 'linear-gradient(135deg, #16a34a, #15803d)' },
  { value: 'blue', label: 'Blue', preview: 'linear-gradient(135deg, #2563eb, #1d4ed8)' },
  { value: 'slate', label: 'Slate', preview: 'linear-gradient(135deg, #334155, #0f172a)' },
  { value: 'purple', label: 'Purple', preview: 'linear-gradient(135deg, #7c3aed, #4f46e5)' },
  { value: '#F96922', label: 'Orange', preview: '#F96922' },
  { value: '#FC634A', label: 'Coral', preview: '#FC634A' },
  { value: 'brown', label: 'Brown', preview: EXTRA_BADGE_BACKGROUNDS.brown },
];

export function matchSiteStyle(name) {
  const lower = String(name || '').trim().toLowerCase();
  if (!lower) return null;
  return (
    KNOWN_SITE_STYLES.find((item) =>
      item.match.some((kw) => lower.includes(kw))
    ) || null
  );
}

export default function AddTrackerModal({ onClose, onAddTracker }) {
  const [siteName, setSiteName] = useState('LeetCode');
  const [shortCode, setShortCode] = useState('LC');
  const [badgeColor, setBadgeColor] = useState('amber');
  const [taskTitle, setTaskTitle] = useState('POTD');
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
              const val = e.target.value;
              setSiteName(val);
              const matched = matchSiteStyle(val);
              if (matched) {
                setShortCode(matched.shortCode);
                setBadgeColor(matched.badgeColor);
              } else {
                setShortCode(val.replace(/\s+/g, '').slice(0, 3).toUpperCase());
              }
            }}
            placeholder="e.g. Matiks, TakeUForward, Dubdub"
            required
          />

          <label className="field-label">Badge Color</label>
          <div className="preset-row" style={{ marginBottom: 12 }}>
            {BADGE_COLOR_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={`preset-chip ${badgeColor === opt.value ? 'active' : ''}`}
                onClick={() => setBadgeColor(opt.value)}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                <span
                  className="mini-color-dot"
                  style={{ background: opt.preview }}
                />
                {opt.label}
              </button>
            ))}
          </div>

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
import React, { useMemo } from 'react';

const COLORS = ['#4f46e5', '#10b981', '#f59e0b', '#ec4899', '#06b6d4', '#8b5cf6', '#f43f5e'];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function formatDisplayDate(dateStr) {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr || '';
  const [y, m, d] = dateStr.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

export default function CelebrationOverlay({ visible, date, total, onDismiss }) {
  const pieces = useMemo(() => {
    return Array.from({ length: 48 }, (_, i) => {
      const left = ((i * 37) % 100) + (i % 3) * 0.7;
      const delay = ((i * 73) % 600) / 1000;
      const duration = 2.1 + ((i * 19) % 12) / 10;
      const size = 7 + (i % 5) * 2;
      const color = COLORS[i % COLORS.length];
      const rotate = (i * 53) % 360;
      const drift = ((i % 2 === 0 ? 1 : -1) * (25 + (i % 5) * 14));
      return { id: i, left, delay, duration, size, color, rotate, drift };
    });
  }, []);

  if (!visible) return null;

  return (
    <div className="celebration-overlay" aria-live="polite">
      <div className="confetti-layer" aria-hidden="true">
        {pieces.map((p) => (
          <span
            key={p.id}
            className="confetti-piece"
            style={{
              left: `${p.left}%`,
              width: `${p.size}px`,
              height: `${Math.round(p.size * 0.55)}px`,
              backgroundColor: p.color,
              animationDelay: `${p.delay}s`,
              animationDuration: `${p.duration}s`,
              '--drift': `${p.drift}px`,
              '--rot': `${p.rotate}deg`,
            }}
          />
        ))}
      </div>

      <div className="celebration-banner" role="status">
        <div className="celebration-icon">🎉</div>
        <div className="celebration-text">
        <strong>All Tasks Done for {formatDisplayDate(date)}</strong>
          <span>
            {total} / {total} completed — great job keeping your streak alive across devices.
          </span>
        </div>
        <button
          type="button"
          className="celebration-close"
          onClick={onDismiss}
          aria-label="Close celebration"
        >
          ✕
        </button>
      </div>
    </div>
  );
}

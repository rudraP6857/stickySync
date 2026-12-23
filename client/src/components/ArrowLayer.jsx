import React from 'react';

const COLOR_MAP = {
  indigo: { grad: 'url(#grad-indigo)', solid: '#6366f1', labelColor: '#4338ca', border: '#c7d2fe' },
  amber: { grad: 'url(#grad-amber)', solid: '#ec4899', labelColor: '#be185d', border: '#fbcfe8' },
  emerald: { grad: 'url(#grad-emerald)', solid: '#10b981', labelColor: '#0f766e', border: '#99f6e4' },
  rose: { grad: 'url(#grad-rose)', solid: '#f43f5e', labelColor: '#be123c', border: '#fecdd3' },
};

function getNodeBox(id, notes, trackers, nodeSizes) {
  const note = notes.find((n) => n.id === id);
  if (note) {
    const measured = nodeSizes[id] || { w: 238, h: 205 };
    return { x: note.x, y: note.y, w: measured.w, h: measured.h };
  }
  const tracker = trackers.find((t) => t.id === id);
  if (tracker) {
    const measured = nodeSizes[id] || {
      w: 315,
      h: 120 + (tracker.accounts?.length || 1) * 52,
    };
    return { x: tracker.x, y: tracker.y, w: measured.w, h: measured.h };
  }
  return null;
}

function getAnchors(boxA, boxB) {
  const aCenterX = boxA.x + boxA.w / 2;
  const bCenterX = boxB.x + boxB.w / 2;
  if (aCenterX <= bCenterX) {
    return {
      x1: boxA.x + boxA.w + 2,
      y1: boxA.y + boxA.h / 2,
      x2: boxB.x - 6,
      y2: boxB.y + boxB.h / 2,
    };
  }
  return {
    x1: boxA.x - 2,
    y1: boxA.y + boxA.h / 2,
    x2: boxB.x + boxB.w + 6,
    y2: boxB.y + boxB.h / 2,
  };
}

function buildChevronPath(x2, y2, angleRad) {
  const size = 13;
  const spread = 0.56;
  const p1x = x2 - size * Math.cos(angleRad - spread);
  const p1y = y2 - size * Math.sin(angleRad - spread);
  const p2x = x2 - size * Math.cos(angleRad + spread);
  const p2y = y2 - size * Math.sin(angleRad + spread);
  const c1x = x2 - size * 0.45 * Math.cos(angleRad - spread * 0.5);
  const c1y = y2 - size * 0.45 * Math.sin(angleRad - spread * 0.5);
  const c2x = x2 - size * 0.45 * Math.cos(angleRad + spread * 0.5);
  const c2y = y2 - size * 0.45 * Math.sin(angleRad + spread * 0.5);

  return `M ${p1x} ${p1y} Q ${c1x} ${c1y} ${x2} ${y2} Q ${c2x} ${c2y} ${p2x} ${p2y}`;
}

export default function ArrowLayer({
  arrows,
  notes,
  trackers,
  nodeSizes,
  arrowStyleOverride,
  onEditArrow,
}) {
  const rendered = arrows
    .map((arr, idx) => {
      const boxA = getNodeBox(arr.fromId, notes, trackers, nodeSizes);
      const boxB = getNodeBox(arr.toId, notes, trackers, nodeSizes);
      if (!boxA || !boxB) return null;

      const { x1, y1, x2, y2 } = getAnchors(boxA, boxB);
      const dir = x2 >= x1 ? 1 : -1;
      const mode = arrowStyleOverride || arr.style || 'curve';

      let d = '';
      let midX = (x1 + x2) / 2;
      let midY = (y1 + y2) / 2;
      let endAngle = dir > 0 ? 0 : Math.PI;

      if (mode === 'elbow') {
        const r = Math.min(18, Math.abs(y2 - y1) / 2, Math.abs(x2 - x1) / 4);
        const mx = (x1 + x2) / 2;
        const sy = y2 >= y1 ? 1 : -1;
        if (Math.abs(y2 - y1) < 8) {
          d = `M ${x1} ${y1} L ${x2} ${y2}`;
        } else {
          d = `M ${x1} ${y1} L ${mx - r * dir} ${y1} Q ${mx} ${y1} ${mx} ${y1 + r * sy} L ${mx} ${y2 - r * sy} Q ${mx} ${y2} ${mx + r * dir} ${y2} L ${x2} ${y2}`;
        }
        midX = mx;
        midY = (y1 + y2) / 2;
      } else if (mode === 'sketch') {
        const lift = idx % 2 === 0 ? -36 : 36;
        const cx1 = x1 + (x2 - x1) * 0.35;
        const cy1 = y1 + lift;
        const cx2 = x1 + (x2 - x1) * 0.7;
        const cy2 = y2 + lift * 0.6;
        d = `M ${x1} ${y1} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${x2} ${y2}`;
        midX = 0.125 * x1 + 0.375 * cx1 + 0.375 * cx2 + 0.125 * x2;
        midY = 0.125 * y1 + 0.375 * cy1 + 0.375 * cy2 + 0.125 * y2;
        endAngle = Math.atan2(y2 - cy2, x2 - cx2);
      } else {
        const dx = Math.max(50, Math.abs(x2 - x1) * 0.55);
        const cx1 = x1 + dx * dir;
        const cy1 = y1 + (y2 - y1) * 0.12;
        const cx2 = x2 - dx * dir;
        const cy2 = y2 - (y2 - y1) * 0.12;
        d = `M ${x1} ${y1} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${x2} ${y2}`;
        midX = 0.125 * x1 + 0.375 * cx1 + 0.375 * cx2 + 0.125 * x2;
        midY = 0.125 * y1 + 0.375 * cy1 + 0.375 * cy2 + 0.125 * y2;
        endAngle = Math.atan2(y2 - cy2, x2 - cx2);
      }

      const palette = COLOR_MAP[arr.colorKey] || COLOR_MAP.indigo;
      const headD = buildChevronPath(x2, y2, endAngle);

      return { arr, d, headD, x1, y1, midX, midY, palette };
    })
    .filter(Boolean);

  return (
    <>
      <svg className="arrow-layer">
        <defs>
          <linearGradient id="grad-indigo" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#8b5cf6" />
            <stop offset="100%" stopColor="#4f46e5" />
          </linearGradient>
          <linearGradient id="grad-amber" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#ec4899" />
          </linearGradient>
          <linearGradient id="grad-emerald" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#10b981" />
            <stop offset="100%" stopColor="#06b6d4" />
          </linearGradient>
          <linearGradient id="grad-rose" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#3b82f6" />
            <stop offset="100%" stopColor="#f43f5e" />
          </linearGradient>
        </defs>

        {rendered.map(({ arr, d, headD, x1, y1, palette }) => (
          <g key={arr.id}>
            <path
              d={d}
              fill="none"
              stroke={palette.solid}
              strokeOpacity="0.16"
              strokeWidth="8"
              strokeLinecap="round"
            />
            <path
              d={d}
              fill="none"
              stroke={palette.grad}
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray={arr.animated ? '9 5' : undefined}
              className={arr.animated ? 'flow-animated' : undefined}
            />
            <circle cx={x1} cy={y1} r="7" fill={palette.solid} fillOpacity="0.2" />
            <circle cx={x1} cy={y1} r="4" fill="#ffffff" stroke={palette.solid} strokeWidth="2.5" />
            <path
              d={headD}
              fill="none"
              stroke={palette.solid}
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        ))}
      </svg>

      {rendered.map(({ arr, midX, midY, palette }) => (
        <button
          key={`lbl-${arr.id}`}
          type="button"
          className="arrow-label-btn"
          style={{
            left: `${midX}px`,
            top: `${midY}px`,
            color: palette.labelColor,
            borderColor: palette.border,
          }}
          onClick={() => onEditArrow(arr)}
          title="Click to edit or remove connector"
        >
          <span>{arr.label || 'Connector'}</span>
        </button>
      ))}
    </>
  );
}

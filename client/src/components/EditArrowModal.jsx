import React, { useState } from 'react';

export default function EditArrowModal({ arrow, onClose, onSave, onDelete }) {
  const [label, setLabel] = useState(arrow.label || '');
  const [colorKey, setColorKey] = useState(arrow.colorKey || 'indigo');
  const [style, setStyle] = useState(arrow.style || 'curve');
  const [animated, setAnimated] = useState(Boolean(arrow.animated));

  async function handleSubmit(e) {
    e.preventDefault();
    await onSave(arrow.id, { label: label.trim(), colorKey, style, animated });
    onClose();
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
          <h2>Edit Stylish Connector</h2>
          <button type="button" className="close-x" onClick={onClose}>
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <label className="field-label">Connector Label</label>
          <input
            className="text-input"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="e.g. Do POTD first"
          />

          <label className="field-label">Gradient Color</label>
          <div className="preset-row">
            {['indigo', 'amber', 'emerald', 'rose'].map((c) => (
              <button
                key={c}
                type="button"
                className="preset-chip"
                style={{
                  background: colorKey === c ? '#eef2ff' : undefined,
                  borderColor: colorKey === c ? '#4f46e5' : undefined,
                }}
                onClick={() => setColorKey(c)}
              >
                {c}
              </button>
            ))}
          </div>

          <label className="field-label">Curve Style</label>
          <div className="preset-row">
            {[
              { id: 'curve', text: 'Gradient Curve' },
              { id: 'elbow', text: 'Rounded Elbow' },
              { id: 'sketch', text: 'Organic Arc' },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                className="preset-chip"
                style={{
                  background: style === s.id ? '#eef2ff' : undefined,
                  borderColor: style === s.id ? '#4f46e5' : undefined,
                }}
                onClick={() => setStyle(s.id)}
              >
                {s.text}
              </button>
            ))}
          </div>

          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: 13,
              fontWeight: 600,
              marginBottom: 16,
            }}
          >
            <input
              type="checkbox"
              checked={animated}
              onChange={(e) => setAnimated(e.target.checked)}
            />
            Animated flow dashes
          </label>

          <div style={{ display: 'flex', gap: 10 }}>
            <button
              type="button"
              className="secondary-action"
              style={{ color: '#b91c1c', borderColor: '#fecaca' }}
              onClick={async () => {
                await onDelete(arrow.id);
                onClose();
              }}
            >
              Delete Arrow
            </button>
            <button type="submit" className="primary-action" style={{ flex: 1 }}>
              Save Connector
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

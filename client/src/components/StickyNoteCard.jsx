import React, { useEffect, useRef, useState } from 'react';

const COLORS = [
  { key: 'yellow', hex: '#fef08a', label: 'Yellow' },
  { key: 'mint', hex: '#bbf7d0', label: 'Mint' },
  { key: 'sky', hex: '#bae6fd', label: 'Sky' },
  { key: 'rose', hex: '#fecdd3', label: 'Rose' },
  { key: 'lav', hex: '#e9d5ff', label: 'Lavender' },
  { key: 'peach', hex: '#fed7aa', label: 'Peach' },
];

export default function StickyNoteCard({
  note,
  zoom,
  connectMode,
  isSelectedSource,
  onSelectForConnect,
  onDragMove,
  onDragEnd,
  onUpdate,
  onDelete,
  onMeasure,
}) {
  const cardRef = useRef(null);
  const [title, setTitle] = useState(note.title || '');
  const [body, setBody] = useState(note.body || '');
  const [tag, setTag] = useState(note.tag || 'Note');
  const draggingRef = useRef(false);

  useEffect(() => {
    setTitle(note.title || '');
    setBody(note.body || '');
    setTag(note.tag || 'Note');
  }, [note.title, note.body, note.tag]);

  useEffect(() => {
    if (cardRef.current && onMeasure) {
      onMeasure(note.id, {
        w: cardRef.current.offsetWidth,
        h: cardRef.current.offsetHeight,
      });
    }
  }, [note.id, body, title]);

  function handlePointerDown(e) {
    if (connectMode) {
      e.stopPropagation();
      onSelectForConnect(note.id);
      return;
    }

    if (
      e.target.closest('button') ||
      e.target.tagName === 'INPUT' ||
      e.target.tagName === 'TEXTAREA'
    ) {
      e.stopPropagation();
      return;
    }

    e.preventDefault();
    e.stopPropagation();
    draggingRef.current = true;
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = note.x;
    const origY = note.y;

    function onMove(ev) {
      if (!draggingRef.current) return;
      const nx = Math.max(12, Math.round(origX + (ev.clientX - startX) / zoom));
      const ny = Math.max(12, Math.round(origY + (ev.clientY - startY) / zoom));
      onDragMove(note.id, nx, ny);
    }

    function onUp(ev) {
      if (!draggingRef.current) return;
      draggingRef.current = false;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      const nx = Math.max(12, Math.round(origX + (ev.clientX - startX) / zoom));
      const ny = Math.max(12, Math.round(origY + (ev.clientY - startY) / zoom));
      onDragEnd(note.id, nx, ny);
    }

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }

  return (
    <div
      ref={cardRef}
      onPointerDown={handlePointerDown}
      className={`sticky-note sticky-${note.color || 'yellow'} ${
        isSelectedSource ? 'node-connect-selected' : ''
      } ${connectMode && !isSelectedSource ? 'node-connect-target' : ''}`}
      style={{
        left: `${note.x}px`,
        top: `${note.y}px`,
        transform: `rotate(${note.rotation || 0}deg)`,
      }}
    >
      <div>
        <div className="sticky-header">
          <input
            className="sticky-tag"
            value={tag}
            onChange={(e) => setTag(e.target.value)}
            onBlur={() => {
              if (tag !== note.tag) onUpdate(note.id, { tag });
            }}
            aria-label="Note tag"
          />
          <div className="sticky-actions">
            {COLORS.map((c) => (
              <button
                key={c.key}
                type="button"
                className="mini-color-dot"
                style={{ background: c.hex }}
                title={`Switch to ${c.label}`}
                onClick={() => onUpdate(note.id, { color: c.key })}
              />
            ))}
            <button
              type="button"
              className="mini-del-btn"
              title="Delete sticky note"
              onClick={() => onDelete(note.id)}
            >
              ✕
            </button>
          </div>
        </div>

        <input
          className="sticky-title-input"
          value={title}
          placeholder="Note title..."
          onChange={(e) => setTitle(e.target.value)}
          onBlur={() => {
            if (title !== note.title) onUpdate(note.id, { title });
          }}
        />

        <textarea
          className="sticky-body-input"
          value={body}
          placeholder="Write your note..."
          onChange={(e) => setBody(e.target.value)}
          onBlur={() => {
            if (body !== note.body) onUpdate(note.id, { body });
          }}
        />
      </div>

      <div className="sticky-footer">
        <span>Synced</span>
        <span>● {(note.color || 'yellow').toUpperCase()}</span>
      </div>
    </div>
  );
}

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from './api';
import ArrowLayer from './components/ArrowLayer';
import StickyNoteCard from './components/StickyNoteCard';
import TrackerCard from './components/TrackerCard';
import PinModal from './components/PinModal';
import AddTrackerModal from './components/AddTrackerModal';
import EditArrowModal from './components/EditArrowModal';
import CelebrationOverlay from './components/CelebrationOverlay';

const PIN_STORAGE_KEY = 'stickysync_active_pin';

function getLocalDateKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function App() {
  const [workspace, setWorkspace] = useState(null);
  const [dbMode, setDbMode] = useState('mongodb');
  const [loading, setLoading] = useState(true);
  const [initError, setInitError] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [syncLabel, setSyncLabel] = useState('Synced');
  const [viewMode, setViewMode] = useState('canvas'); // canvas | grid
  const [selectedDate, setSelectedDate] = useState(getLocalDateKey);
  const [zoom, setZoom] = useState(1);

  // Stylish cursor follower
  const [showCursorTag, setShowCursorTag] = useState(false);
  const [cursorPos, setCursorPos] = useState({ x: -200, y: -200, visible: false });

  // Connect arrow mode
  const [connectMode, setConnectMode] = useState(false);
  const [connectSourceId, setConnectSourceId] = useState(null);
  const [arrowStyleOverride, setArrowStyleOverride] = useState('');

  // Modals
  const [pinModalTab, setPinModalTab] = useState(null);
  const [showAddTracker, setShowAddTracker] = useState(false);
  const [editingArrow, setEditingArrow] = useState(null);
  const [showCelebration, setShowCelebration] = useState(false);
  const prevProgressRef = useRef({ date: null, done: 0, total: 0 });

  // Measured node sizes for smooth arrow anchor points
  const [nodeSizes, setNodeSizes] = useState({});
  const isInteractingRef = useRef(false);

  const handleMeasure = useCallback((id, size) => {
    setNodeSizes((prev) => {
      const existing = prev[id];
      if (existing && existing.w === size.w && existing.h === size.h) return prev;
      return { ...prev, [id]: size };
    });
  }, []);

  // Initialize or load existing PIN workspace
  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        const savedPin = localStorage.getItem(PIN_STORAGE_KEY);
        if (savedPin) {
          try {
            const data = await api.getWorkspace(savedPin);
            if (!cancelled) {
              setWorkspace(data.workspace);
              setDbMode(data.dbMode || 'mongodb');
              setSyncLabel(`Synced · PIN ${data.workspace.pin}`);
              setLoading(false);
              return;
            }
          } catch {
            // Fall through to create a fresh workspace if saved PIN no longer exists
          }
        }

        const created = await api.createWorkspace();
        if (!cancelled) {
          localStorage.setItem(PIN_STORAGE_KEY, created.workspace.pin);
          setWorkspace(created.workspace);
          setDbMode(created.dbMode || 'mongodb');
          setSyncLabel(`Synced · PIN ${created.workspace.pin}`);
        }
      } catch (err) {
        console.error('Failed to initialize workspace:', err);
        if (!cancelled) setInitError(err.message || 'Could not connect to server');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    init();
    return () => {
      cancelled = true;
    };
  }, []);

  // Cross-device sync polling (every 4s + on window focus)
  const refreshFromServer = useCallback(async () => {
    if (!workspace?.pin || isInteractingRef.current) return;
    try {
      const data = await api.getWorkspace(workspace.pin);
      if (data.workspace) {
        setWorkspace(data.workspace);
        if (data.dbMode) setDbMode(data.dbMode);
        setSyncLabel('Synced just now');
      }
    } catch {
      // ignore transient poll errors
    }
  }, [workspace?.pin]);

  useEffect(() => {
    if (!workspace?.pin) return;
    const interval = setInterval(refreshFromServer, 4000);
    const onFocus = () => refreshFromServer();
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [workspace?.pin, refreshFromServer]);

  // Track mouse for Miro-style floating cursor badge
  useEffect(() => {
    if (!showCursorTag) return;
    const onMove = (e) => setCursorPos({ x: e.clientX, y: e.clientY, visible: true });
    const onLeave = () => setCursorPos((p) => ({ ...p, visible: false }));
    window.addEventListener('mousemove', onMove);
    document.addEventListener('mouseleave', onLeave);
    return () => {
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, [showCursorTag]);

  const dailyMap = useMemo(() => {
    return (workspace?.dailyLogs && workspace.dailyLogs[selectedDate]) || {};
  }, [workspace?.dailyLogs, selectedDate]);

  const progress = useMemo(() => {
    const trackers = workspace?.trackers || [];
    let total = 0;
    let done = 0;
    trackers.forEach((t) => {
      (t.accounts || []).forEach((a) => {
        total += 1;
        if (dailyMap[a.id]) done += 1;
      });
    });
    const pct = total ? Math.round((done / total) * 100) : 0;
    return { total, done, pct };
  }, [workspace?.trackers, dailyMap]);

  // Trigger celebration when all tasks for the selected date transition to Done
  useEffect(() => {
    if (!workspace) return;
    const prev = prevProgressRef.current;
    const isNowComplete = progress.total > 0 && progress.done === progress.total;
    const wasSameDateIncomplete =
      prev.date === selectedDate && prev.done < prev.total;

    prevProgressRef.current = {
      date: selectedDate,
      done: progress.done,
      total: progress.total,
    };

    if (isNowComplete && wasSameDateIncomplete) {
      setShowCelebration(true);
    } else if (!isNowComplete && showCelebration) {
      setShowCelebration(false);
    }
  }, [workspace, selectedDate, progress.done, progress.total, showCelebration]);

  useEffect(() => {
    if (!showCelebration) return;
    const timer = setTimeout(() => setShowCelebration(false), 5000);
    return () => clearTimeout(timer);
  }, [showCelebration]);

  async function runSyncAction(fn) {
    setSyncing(true);
    try {
      const res = await fn();
      if (res?.workspace) {
        setWorkspace(res.workspace);
      }
      setSyncLabel('Saved & Synced');
      return res;
    } finally {
      setSyncing(false);
    }
  }

  // PIN handlers
  async function handleConnectPin(pin) {
    const data = await api.connectByPin(pin);
    localStorage.setItem(PIN_STORAGE_KEY, data.workspace.pin);
    setWorkspace(data.workspace);
    setSyncLabel(`Connected to PIN ${data.workspace.pin}`);
  }

  async function handleChangePin(newPin) {
    const data = await api.changePin(workspace.pin, newPin);
    localStorage.setItem(PIN_STORAGE_KEY, data.workspace.pin);
    setWorkspace(data.workspace);
    setSyncLabel(`PIN updated to ${data.workspace.pin}`);
  }

  async function handleCreateNewWorkspace() {
    const data = await api.createWorkspace();
    localStorage.setItem(PIN_STORAGE_KEY, data.workspace.pin);
    setWorkspace(data.workspace);
    setSyncLabel(`New empty board · PIN ${data.workspace.pin}`);
  }

  async function handleClearBoard() {
    await runSyncAction(() => api.clearWorkspace(workspace.pin));
  }

  // Sticky note handlers
  async function handleAddNote(color) {
    const offset = (workspace.notes.length % 5) * 28;
    await runSyncAction(() =>
      api.addNote(workspace.pin, {
        title: 'Quick Note',
        body: 'Tap to write your note...',
        color,
        tag: 'Note',
        x: 140 + offset,
        y: 130 + offset,
      })
    );
  }

  function handleNoteDragMove(noteId, x, y) {
    isInteractingRef.current = true;
    setWorkspace((prev) => ({
      ...prev,
      notes: prev.notes.map((n) => (n.id === noteId ? { ...n, x, y } : n)),
    }));
  }

  async function handleNoteDragEnd(noteId, x, y) {
    isInteractingRef.current = false;
    await runSyncAction(() => api.updateNote(workspace.pin, noteId, { x, y }));
  }

  async function handleNoteUpdate(noteId, patch) {
    await runSyncAction(() => api.updateNote(workspace.pin, noteId, patch));
  }

  async function handleNoteDelete(noteId) {
    await runSyncAction(() => api.deleteNote(workspace.pin, noteId));
  }

  // Connect arrow handlers
  async function handleSelectForConnect(nodeId) {
    if (!connectSourceId) {
      setConnectSourceId(nodeId);
      return;
    }
    if (connectSourceId === nodeId) {
      setConnectSourceId(null);
      return;
    }
    const fromId = connectSourceId;
    setConnectSourceId(null);
    setConnectMode(false);
    await runSyncAction(() =>
      api.addArrow(workspace.pin, {
        fromId,
        toId: nodeId,
        label: 'Next',
        style: arrowStyleOverride || 'curve',
        colorKey: 'indigo',
        animated: false,
      })
    );
  }

  async function handleArrowSave(arrowId, patch) {
    await runSyncAction(() => api.updateArrow(workspace.pin, arrowId, patch));
  }

  async function handleArrowDelete(arrowId) {
    await runSyncAction(() => api.deleteArrow(workspace.pin, arrowId));
  }

  // Tracker handlers
  function handleTrackerDragMove(trackerId, x, y) {
    isInteractingRef.current = true;
    setWorkspace((prev) => ({
      ...prev,
      trackers: prev.trackers.map((t) => (t.id === trackerId ? { ...t, x, y } : t)),
    }));
  }

  async function handleTrackerDragEnd(trackerId, x, y) {
    isInteractingRef.current = false;
    await runSyncAction(() => api.updateTracker(workspace.pin, trackerId, { x, y }));
  }

  async function handleToggleAccount(accountId, done) {
    // Optimistic instant update for snappy mobile & desktop feel
    setWorkspace((prev) => ({
      ...prev,
      dailyLogs: {
        ...(prev.dailyLogs || {}),
        [selectedDate]: {
          ...((prev.dailyLogs && prev.dailyLogs[selectedDate]) || {}),
          [accountId]: done,
        },
      },
    }));
    await runSyncAction(() => api.toggleDailyTask(workspace.pin, selectedDate, accountId, done));
  }

  async function handleToggleBulk(accountIds, done) {
    if (!accountIds || accountIds.length === 0) return;
    setWorkspace((prev) => {
      const nextDay = { ...((prev.dailyLogs && prev.dailyLogs[selectedDate]) || {}) };
      accountIds.forEach((id) => {
        nextDay[id] = done;
      });
      return {
        ...prev,
        dailyLogs: {
          ...(prev.dailyLogs || {}),
          [selectedDate]: nextDay,
        },
      };
    });
    await runSyncAction(() =>
      api.toggleDailyTasksBulk(workspace.pin, selectedDate, accountIds, done)
    );
  }

  async function handleToggleAllPlatforms() {
    const allIds = (workspace?.trackers || []).flatMap((t) =>
      (t.accounts || []).map((a) => a.id)
    );
    if (allIds.length === 0) return;
    const targetDone = progress.done < progress.total;
    await handleToggleBulk(allIds, targetDone);
  }

  async function handleAddTracker(payload) {
    const offset = (workspace.trackers.length % 4) * 32;
    await runSyncAction(() =>
      api.addTracker(workspace.pin, { ...payload, x: 450 + offset, y: 120 + offset })
    );
  }

  async function handleAddAccount(trackerId, payload) {
    await runSyncAction(() => api.addAccount(workspace.pin, trackerId, payload));
  }

  async function handleDeleteAccount(trackerId, accountId) {
    await runSyncAction(() => api.deleteAccount(workspace.pin, trackerId, accountId));
  }

  async function handleDeleteTracker(trackerId) {
    await runSyncAction(() => api.deleteTracker(workspace.pin, trackerId));
  }

  if (loading || !workspace) {
    return (
      <div
        style={{
          height: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'column',
          gap: 12,
          padding: 24,
          textAlign: 'center',
        }}
      >
        <div className="logo-box">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.3">
            <path d="M15.5 3H5a2 2 0 0 0-2 2v14c0 1.1.9 2 2 2h14a2 2 0 0 0 2-2V8.5L15.5 3Z" />
            <path d="M15 3v6h6" />
            <path d="m8 14 2.5 2.5L16 11" />
          </svg>
        </div>
        {initError ? (
          <>
            <div style={{ fontWeight: 700, fontSize: 16, color: '#b91c1c' }}>
              Connection Error
            </div>
            <div style={{ maxWidth: 420, fontSize: 13.5, color: '#475569', lineHeight: 1.5 }}>
              {initError}
            </div>
            <button
              type="button"
              className="primary-action"
              style={{ width: 'auto', padding: '9px 18px' }}
              onClick={() => window.location.reload()}
            >
              Retry
            </button>
          </>
        ) : (
          <div style={{ fontWeight: 700, fontSize: 15 }}>Loading StickySync Board...</div>
        )}
      </div>
    );
  }

  return (
    <div className="app-shell">
      {/* Stylish Miro Floating Cursor Badge */}
      {showCursorTag && cursorPos.visible && (
        <div
          className="miro-cursor-follower"
          style={{ left: `${cursorPos.x}px`, top: `${cursorPos.y}px` }}
        >
          <span className="dot" />
          <span>
            {connectMode
              ? connectSourceId
                ? 'Pick target node'
                : 'Pick source node'
              : `You · PIN ${workspace.pin}`}
          </span>
        </div>
      )}

      {/* Top Navigation */}
      <header className="topbar">
        <div className="brand">
          <div className="logo-box">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="white"
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M15.5 3H5a2 2 0 0 0-2 2v14c0 1.1.9 2 2 2h14a2 2 0 0 0 2-2V8.5L15.5 3Z" />
              <path d="M15 3v6h6" />
              <path d="m8 14 2.5 2.5L16 11" />
            </svg>
          </div>
          <div className="brand-text">
            <h1>
              StickySync
              <span className={`db-badge ${dbMode === 'mongodb' ? 'mongo' : 'local'}`}>
                {dbMode === 'mongodb' ? 'MongoDB' : 'Local Preview'}
              </span>
            </h1>
            <div className="brand-sub">
              <span className={`sync-dot ${syncing ? 'syncing' : ''}`} />
              <span>{syncLabel}</span>
            </div>
          </div>
        </div>

        <div className="topbar-center">
          <div className="segmented">
            <button
              type="button"
              className={`seg-btn ${viewMode === 'canvas' ? 'active' : ''}`}
              onClick={() => setViewMode('canvas')}
            >
              Miro Canvas
            </button>
            <button
              type="button"
              className={`seg-btn ${viewMode === 'grid' ? 'active' : ''}`}
              onClick={() => setViewMode('grid')}
            >
              Daily Tracker Focus
            </button>
          </div>

          <div
            className={`daily-pill ${
              progress.total > 0 && progress.done === progress.total ? 'all-complete' : ''
            }`}
          >
            <input
              type="date"
              className="date-input"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              title="Select date to track or review"
            />
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${progress.pct}%` }} />
            </div>
            <span style={{ color: '#059669' }}>
              {progress.total > 0 && progress.done === progress.total
                ? `🎉 ${progress.done} / ${progress.total} All Done!`
                : `${progress.done} / ${progress.total} Done`}
            </span>
            {progress.total > 0 && (
              <button
                type="button"
                className={`bulk-global-btn ${
                  progress.done === progress.total ? 'is-all-done' : ''
                }`}
                onClick={handleToggleAllPlatforms}
                title={
                  progress.done === progress.total
                    ? 'Reset all platforms to Not Done'
                    : 'Mark ALL platforms Done in 1 click'
                }
              >
                {progress.done === progress.total ? '↺ Reset All' : '✓ All Done'}
              </button>
            )}
          </div>
        </div>

        <div className="topbar-right">
          {((workspace.notes && workspace.notes.length > 0) ||
            (workspace.trackers && workspace.trackers.length > 0)) && (
            <button
              type="button"
              className="secondary-action"
              style={{
                padding: '6px 10px',
                fontSize: 12,
                color: '#b91c1c',
                borderColor: '#fecaca',
                background: '#fff1f2',
              }}
              title="Clear all notes, arrows, and trackers"
              onClick={() => {
                if (window.confirm('Clear all notes, arrows, and trackers from this board?')) {
                  handleClearBoard();
                }
              }}
            >
              Clear
            </button>
          )}
          <button
            type="button"
            className="pin-pill"
            onClick={() => setPinModalTab('share')}
            title="View or customize your Sync PIN"
          >
            <span>PIN:</span>
            <span className="pin-code-badge">{workspace.pin}</span>
          </button>
          <button
            type="button"
            className="connect-btn"
            onClick={() => setPinModalTab('enter')}
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect width="14" height="20" x="5" y="2" rx="2" />
              <path d="M12 18h.01" />
            </svg>
            Connect Device
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <div className="workspace">
        {viewMode === 'canvas' ? (
          <>
            {/* Top Floating Style Switcher */}
            <div className="style-float-bar">
              <span style={{ padding: '0 4px' }}>Cursor Tag:</span>
              <button
                type="button"
                className={`style-chip ${showCursorTag ? 'active' : ''}`}
                onClick={() => setShowCursorTag((v) => !v)}
              >
                {showCursorTag ? '✨ On' : 'Off'}
              </button>
              <span style={{ padding: '0 4px' }}>| Arrows:</span>
              {[
                { id: '', label: 'Per-Link' },
                { id: 'curve', label: 'Curve' },
                { id: 'elbow', label: 'Elbow' },
                { id: 'sketch', label: 'Arc' },
              ].map((st) => (
                <button
                  key={st.label}
                  type="button"
                  className={`style-chip ${arrowStyleOverride === st.id ? 'active' : ''}`}
                  onClick={() => setArrowStyleOverride(st.id)}
                >
                  {st.label}
                </button>
              ))}
            </div>

            {/* Left Miro Toolbar */}
            <aside className="left-toolbar">
              <button
                type="button"
                className={`tool-btn ${!connectMode ? 'active' : ''}`}
                title="Pointer / Drag Mode"
                onClick={() => {
                  setConnectMode(false);
                  setConnectSourceId(null);
                }}
              >
                <svg
                  width="19"
                  height="19"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="m3 3 7.07 16.97 2.51-7.39 7.39-2.51L3 3z" />
                </svg>
              </button>

              <button
                type="button"
                className="tool-btn"
                title="Add Sticky Note"
                onClick={() => handleAddNote('yellow')}
              >
                <svg
                  width="19"
                  height="19"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M16 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8Z" />
                  <path d="M15 3v4a2 2 0 0 0 2 2h4" />
                </svg>
              </button>

              <button
                type="button"
                className={`tool-btn ${connectMode ? 'active' : ''}`}
                title="Connect 2 cards with a stylish arrow"
                onClick={() => {
                  setConnectMode((v) => !v);
                  setConnectSourceId(null);
                }}
              >
                <svg
                  width="19"
                  height="19"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M4 19c4-8 10-8 15-14" />
                  <path d="M14 5h5v5" />
                </svg>
              </button>

              <button
                type="button"
                className="tool-btn"
                title="Add Site Daily Tracker Card"
                onClick={() => setShowAddTracker(true)}
              >
                <svg
                  width="19"
                  height="19"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect width="18" height="18" x="3" y="3" rx="3" />
                  <path d="m8 12 2.5 2.5L16 9" />
                </svg>
              </button>

              <div className="tool-divider" />

              <div className="color-palette" title="Quick add colored sticky note">
                {[
                  { key: 'yellow', hex: '#fef08a' },
                  { key: 'mint', hex: '#bbf7d0' },
                  { key: 'sky', hex: '#bae6fd' },
                  { key: 'rose', hex: '#fecdd3' },
                  { key: 'lav', hex: '#e9d5ff' },
                  { key: 'peach', hex: '#fed7aa' },
                ].map((sw) => (
                  <div
                    key={sw.key}
                    className="swatch"
                    style={{ background: sw.hex }}
                    onClick={() => handleAddNote(sw.key)}
                    title={`Add ${sw.key} note`}
                  />
                ))}
              </div>
            </aside>

            {/* Miro Dot-Grid Canvas */}
            <main className="canvas-area">
              <div
                className="canvas-stage"
                style={{ transform: `scale(${zoom})` }}
              >
                <ArrowLayer
                  arrows={workspace.arrows || []}
                  notes={workspace.notes || []}
                  trackers={workspace.trackers || []}
                  nodeSizes={nodeSizes}
                  arrowStyleOverride={arrowStyleOverride}
                  onEditArrow={setEditingArrow}
                />

                {(workspace.notes || []).map((note) => (
                  <StickyNoteCard
                    key={note.id}
                    note={note}
                    zoom={zoom}
                    connectMode={connectMode}
                    isSelectedSource={connectSourceId === note.id}
                    onSelectForConnect={handleSelectForConnect}
                    onDragMove={handleNoteDragMove}
                    onDragEnd={handleNoteDragEnd}
                    onUpdate={handleNoteUpdate}
                    onDelete={handleNoteDelete}
                    onMeasure={handleMeasure}
                  />
                ))}

                {(workspace.trackers || []).map((tracker) => (
                  <TrackerCard
                    key={tracker.id}
                    tracker={tracker}
                    dailyMap={dailyMap}
                    zoom={zoom}
                    connectMode={connectMode}
                    isSelectedSource={connectSourceId === tracker.id}
                    onSelectForConnect={handleSelectForConnect}
                    onDragMove={handleTrackerDragMove}
                    onDragEnd={handleTrackerDragEnd}
                    onToggleAccount={handleToggleAccount}
                    onToggleBulk={handleToggleBulk}
                    onAddAccount={handleAddAccount}
                    onDeleteAccount={handleDeleteAccount}
                    onDeleteTracker={handleDeleteTracker}
                    onMeasure={handleMeasure}
                  />
                ))}

                {(workspace.notes || []).length === 0 &&
                  (workspace.trackers || []).length === 0 && (
                    <div className="empty-board-card">
                      <h3>Your StickySync Board is Ready</h3>
                      <p>
                        Start clean by adding your own sticky notes or daily site trackers—or
                        enter an existing PIN to load your synced data from another device.
                      </p>
                      <div className="empty-board-actions">
                        <button
                          type="button"
                          className="primary-action"
                          style={{ width: 'auto', padding: '9px 14px' }}
                          onClick={() => handleAddNote('yellow')}
                        >
                          + Add Sticky Note
                        </button>
                        <button
                          type="button"
                          className="secondary-action"
                          onClick={() => setShowAddTracker(true)}
                        >
                          + Add Site Tracker
                        </button>
                        <button
                          type="button"
                          className="secondary-action"
                          onClick={() => setPinModalTab('enter')}
                        >
                          Connect via PIN
                        </button>
                      </div>
                    </div>
                  )}
              </div>
            </main>

            <div className="hint-toast">
              {connectMode ? (
                <span>
                  <strong>Connector Mode:</strong>{' '}
                  {connectSourceId
                    ? 'Now click the destination note or tracker card.'
                    : 'Click the starting note or tracker card.'}
                </span>
              ) : (
                <span>
                  <strong>Tip:</strong> Drag cards, click color dots to add notes, or tap{' '}
                  <strong>Done / Not Done</strong> to sync across devices.
                </span>
              )}
            </div>

            <div className="bottom-controls">
              <div className="control-pill">
                <button
                  type="button"
                  className="icon-mini"
                  onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.1).toFixed(1))))}
                >
                  −
                </button>
                <span>{Math.round(zoom * 100)}%</span>
                <button
                  type="button"
                  className="icon-mini"
                  onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.1).toFixed(1))))}
                >
                  +
                </button>
              </div>
            </div>
          </>
        ) : (
          <section className="tracker-grid-view">
            <div className="grid-header">
              <div>
                <h2 style={{ fontSize: 20, fontWeight: 750 }}>
                  Daily Trackers for {selectedDate}
                </h2>
                <p style={{ fontSize: 13, color: '#64748b', marginTop: 4 }}>
                  Synced via PIN <strong>{workspace.pin}</strong> — mark Done or Not Done from any
                  device.
                </p>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                {progress.total > 0 && (
                  <button
                    type="button"
                    className={`bulk-global-btn ${
                      progress.done === progress.total ? 'is-all-done' : ''
                    }`}
                    style={{ padding: '9px 14px', fontSize: 13 }}
                    onClick={handleToggleAllPlatforms}
                  >
                    {progress.done === progress.total
                      ? '↺ Mark All Not Done'
                      : '✓ Mark All Platforms Done'}
                  </button>
                )}
                <button
                  type="button"
                  className="primary-action"
                  style={{ width: 'auto', padding: '9px 16px' }}
                  onClick={() => setShowAddTracker(true)}
                >
                  + Add Site / Account
                </button>
              </div>
            </div>

            <div className="grid-cards">
              {(workspace.trackers || []).map((tracker) => (
                <TrackerCard
                  key={tracker.id}
                  tracker={tracker}
                  dailyMap={dailyMap}
                  isStatic
                  onToggleAccount={handleToggleAccount}
                  onToggleBulk={handleToggleBulk}
                  onAddAccount={handleAddAccount}
                  onDeleteAccount={handleDeleteAccount}
                  onDeleteTracker={handleDeleteTracker}
                />
              ))}
            </div>
          </section>
        )}
      </div>

      {pinModalTab && (
        <PinModal
          currentPin={workspace.pin}
          initialTab={pinModalTab}
          onClose={() => setPinModalTab(null)}
          onConnectPin={handleConnectPin}
          onChangePin={handleChangePin}
          onCreateNew={handleCreateNewWorkspace}
          onClearBoard={handleClearBoard}
        />
      )}

      {showAddTracker && (
        <AddTrackerModal
          onClose={() => setShowAddTracker(false)}
          onAddTracker={handleAddTracker}
        />
      )}

      {editingArrow && (
        <EditArrowModal
          arrow={editingArrow}
          onClose={() => setEditingArrow(null)}
          onSave={handleArrowSave}
          onDelete={handleArrowDelete}
        />
      )}

      <CelebrationOverlay
        visible={showCelebration}
        date={selectedDate}
        total={progress.total}
        onDismiss={() => setShowCelebration(false)}
      />
    </div>
  );
}
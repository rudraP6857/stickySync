import React, { useEffect, useRef, useState } from "react";
import { EXTRA_BADGE_BACKGROUNDS, matchSiteStyle } from "./AddTrackerModal";

export function normalizeStatus(val) {
  if (val === true || val === "done") return "done";
  if (val === "no_need") return "no_need";
  return "not_done";
}

export default function TrackerCard({
  tracker,
  dailyMap,
  zoom = 1,
  isStatic = false,
  connectMode = false,
  isSelectedSource = false,
  onSelectForConnect,
  onDragMove,
  onDragEnd,
  onToggleAccount,
  onToggleBulk,
  onAddAccount,
  onDeleteAccount,
  onDeleteTracker,
  onUpdateTracker,
  onMeasure,
}) {
  const cardRef = useRef(null);
  const draggingRef = useRef(false);
  const [newAccLabel, setNewAccLabel] = useState("");
  const [showAddAcc, setShowAddAcc] = useState(false);
  const [editingTask, setEditingTask] = useState(false);
  const [taskDraft, setTaskDraft] = useState(tracker.taskTitle || "Daily Task");

  useEffect(() => {
    setTaskDraft(tracker.taskTitle || "Daily Task");
  }, [tracker.taskTitle]);

  const accounts = tracker.accounts || [];
  const doneCount = accounts.filter(
    (a) => normalizeStatus(dailyMap?.[a.id]) === "done"
  ).length;
  const noNeedCount = accounts.filter(
    (a) => normalizeStatus(dailyMap?.[a.id]) === "no_need"
  ).length;
  const allResolved =
    accounts.length > 0 && doneCount + noNeedCount === accounts.length;
  const allDone = accounts.length > 0 && doneCount === accounts.length;

  useEffect(() => {
    if (!isStatic && cardRef.current && onMeasure) {
      onMeasure(tracker.id, {
        w: cardRef.current.offsetWidth,
        h: cardRef.current.offsetHeight,
      });
    }
  }, [tracker.id, accounts.length, showAddAcc, editingTask, isStatic]);

  function handlePointerDown(e) {
    if (isStatic) return;
    if (connectMode) {
      e.stopPropagation();
      onSelectForConnect(tracker.id);
      return;
    }

    if (
      e.target.closest("button") ||
      e.target.closest(".site-task-editable") ||
      e.target.tagName === "INPUT"
    ) {
      e.stopPropagation();
      return;
    }

    e.preventDefault();
    e.stopPropagation();
    draggingRef.current = true;
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = tracker.x;
    const origY = tracker.y;

    function onMove(ev) {
      if (!draggingRef.current) return;
      const nx = Math.max(12, Math.round(origX + (ev.clientX - startX) / zoom));
      const ny = Math.max(12, Math.round(origY + (ev.clientY - startY) / zoom));
      onDragMove(tracker.id, nx, ny);
    }

    function onUp(ev) {
      if (!draggingRef.current) return;
      draggingRef.current = false;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      const nx = Math.max(12, Math.round(origX + (ev.clientX - startX) / zoom));
      const ny = Math.max(12, Math.round(origY + (ev.clientY - startY) / zoom));
      onDragEnd(tracker.id, nx, ny);
    }

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  function handleAddAccountSubmit(e) {
    e.preventDefault();
    const clean = newAccLabel.trim();
    if (!clean) return;
    onAddAccount(tracker.id, { label: clean, handle: "" });
    setNewAccLabel("");
    setShowAddAcc(false);
  }

  function saveTaskTitle() {
    setEditingTask(false);
    const clean = taskDraft.trim() || "Daily Task";
    setTaskDraft(clean);
    if (clean !== (tracker.taskTitle || "Daily Task") && onUpdateTracker) {
      onUpdateTracker(tracker.id, { taskTitle: clean });
    }
  }

  const autoMatch = matchSiteStyle(tracker.siteName);
  const resolvedBadgeColor =
    autoMatch?.badgeColor || tracker.badgeColor || "amber";
  const resolvedShortCode =
    autoMatch?.shortCode ||
    tracker.shortCode ||
    tracker.siteName.slice(0, 2).toUpperCase();

  const isHexColor = resolvedBadgeColor.startsWith("#");
  const customBg = isHexColor
    ? resolvedBadgeColor
    : EXTRA_BADGE_BACKGROUNDS[resolvedBadgeColor];
  const badgeClass = customBg
    ? "site-badge"
    : `site-badge badge-${resolvedBadgeColor}`;

  return (
    <div
      ref={cardRef}
      onPointerDown={handlePointerDown}
      className={`tracker-card ${isSelectedSource ? "node-connect-selected" : ""} ${
        connectMode && !isSelectedSource ? "node-connect-target" : ""
      }`}
      style={
        isStatic ? undefined : { left: `${tracker.x}px`, top: `${tracker.y}px` }
      }
    >
      <div className="tracker-head">
        <div className="site-info">
          <div
            className={badgeClass}
            style={customBg ? { background: customBg } : undefined}
          >
            {resolvedShortCode}
          </div>
          <div>
            <div className="site-name">{tracker.siteName}</div>
            {editingTask ? (
              <input
                className="site-task-input"
                value={taskDraft}
                autoFocus
                onChange={(e) => setTaskDraft(e.target.value)}
                onBlur={saveTaskTitle}
                onKeyDown={(e) => {
                  if (e.key === "Enter") saveTaskTitle();
                  if (e.key === "Escape") {
                    setTaskDraft(tracker.taskTitle || "Daily Task");
                    setEditingTask(false);
                  }
                }}
              />
            ) : (
              <div
                className="site-task site-task-editable"
                title="Click to edit daily task label"
                onClick={() => {
                  setTaskDraft(tracker.taskTitle || "Daily Task");
                  setEditingTask(true);
                }}
              >
                {tracker.taskTitle || "Daily Task"}{" "}
                <span className="task-edit-icon">✎</span>
              </div>
            )}
          </div>
        </div>

        <div className="tracker-head-right">
          {accounts.length > 0 && onToggleBulk && (
            <button
              type="button"
              className={`bulk-site-btn ${allDone ? "is-all-done" : ""}`}
              title={
                allDone
                  ? `Mark all ${tracker.siteName} accounts Not Done`
                  : `Mark all ${tracker.siteName} accounts Done`
              }
              onClick={() =>
                onToggleBulk(
                  accounts.map((a) => a.id),
                  allDone ? "not_done" : "done"
                )
              }
            >
              {allDone ? "↺ Reset" : "✓ All Done"}
            </button>
          )}
          <span className={`tracker-count ${allResolved ? "all-done" : ""}`}>
            {doneCount} / {accounts.length - noNeedCount}
          </span>

          <button
            type="button"
            className="mini-del-btn b2"
            title="Add another account to this site"
            onClick={() => setShowAddAcc((v) => !v)}
          >
            +
          </button>
          <button
            type="button"
            className="mini-del-btn"
            title="Delete site tracker"
            onClick={() => onDeleteTracker(tracker.id)}
          >
            ✕
          </button>
        </div>
      </div>

      <div className="account-list">
        {accounts.map((acc) => {
          const status = normalizeStatus(dailyMap?.[acc.id]);
          const isDone = status === "done";
          const isNoNeed = status === "no_need";
          return (
            <div
              key={acc.id}
              className={`account-row ${isDone ? "is-done" : ""} ${
                isNoNeed ? "is-no-need" : ""
              }`}
            >
              <div className="acc-meta">
                <span className="acc-name">{acc.label}</span>
                {acc.handle ? (
                  <span className="acc-handle">{acc.handle}</span>
                ) : null}
              </div>

              <div className="acc-actions">
                <button
                  type="button"
                  className={`status-btn ${
                    isDone ? "done" : "not-done"
                  }`}
                  onClick={() =>
                    onToggleAccount(acc.id, isDone ? "not_done" : "done")
                  }
                >
                  {isDone ? "✓ Done" : "○ Not Done"}
                </button>
                <button
                  type="button"
                  className={`no-need-btn ${isNoNeed ? "active" : ""}`}
                  title={
                    isNoNeed
                      ? "Switch back to Not Done"
                      : "Skip today without breaking streak"
                  }
                  onClick={() =>
                    onToggleAccount(acc.id, isNoNeed ? "not_done" : "no_need")
                  }
                >
                  {isNoNeed ? "— No Need" : "No Need"}
                </button>
                {accounts.length > 1 && (
                  <button
                    type="button"
                    className="mini-del-btn"
                    title="Remove account"
                    onClick={() => onDeleteAccount(tracker.id, acc.id)}
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {showAddAcc && (
        <form className="add-acc-bar" onSubmit={handleAddAccountSubmit}>
          <input
            className="add-acc-input"
            placeholder="e.g. Account 3 (@alt3)"
            value={newAccLabel}
            onChange={(e) => setNewAccLabel(e.target.value)}
            autoFocus
          />
          <button type="submit" className="add-acc-btn">
            Add
          </button>
        </form>
      )}
    </div>
  );
}
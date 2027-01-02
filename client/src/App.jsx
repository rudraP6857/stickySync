import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { api } from "./api";
import ArrowLayer from "./components/ArrowLayer";
import StickyNoteCard from "./components/StickyNoteCard";
import TrackerCard, { normalizeStatus } from "./components/TrackerCard";
import PinModal from "./components/PinModal";
import AddTrackerModal from "./components/AddTrackerModal";
import EditArrowModal from "./components/EditArrowModal";
import CelebrationOverlay from "./components/CelebrationOverlay";
import ReminderModal from "./components/ReminderModal";

const PIN_STORAGE_KEY = "stickysync_active_pin";
const AUTOBACKUP_PIN_KEY = "stickysync_autobackup_pin";
const AUTOBACKUP_ON_KEY = "stickysync_autobackup_enabled";
const REMINDER_KEY = "stickysync_reminder";
const THEME_KEY = "stickysync_theme";

const THEME_OPTIONS = [
  // Light Themes
  {
    id: "light",
    category: "light",
    icon: "☀️",
    label: "Original Light",
    subtitle: "Crisp Miro paper grid",
    swatch: "linear-gradient(135deg,#ffffff,#e2e8f0)",
  },
  {
    id: "sand",
    category: "light",
    icon: "🏜️",
    label: "Warm Sand Paper",
    subtitle: "Cream · Terracotta · Amber",
    swatch: "linear-gradient(135deg,#faf5ed,#c2410c)",
  },
  {
    id: "sage",
    category: "light",
    icon: "🌿",
    label: "Sage Mint Studio",
    subtitle: "Soft Sage · Deep Emerald",
    swatch: "linear-gradient(135deg,#f0f7f3,#047857)",
  },
  {
    id: "lavender",
    category: "light",
    icon: "🌸",
    label: "Lavender Rose",
    subtitle: "Lilac Ivory · Berry Plum",
    swatch: "linear-gradient(135deg,#f8f4fb,#9333ea)",
  },
  // Dark Themes
  {
    id: "pine",
    category: "dark",
    icon: "🌲",
    label: "Forest Pine Dark",
    subtitle: "Solid Pine · Mint (Non-Glass)",
    swatch: "linear-gradient(135deg,#10211b,#10b981)",
  },
  {
    id: "sunset",
    category: "dark",
    icon: "🔥",
    label: "Warm Sunset",
    subtitle: "Crimson · Coral · Gold (Glass)",
    swatch: "linear-gradient(135deg,#f43f5e,#f59e0b)",
  },
  {
    id: "aurora",
    category: "dark",
    icon: "🪴",
    label: "Aurora Botanical",
    subtitle: "Emerald · Orchid · Gold (Glass)",
    swatch: "linear-gradient(135deg,#10b981,#e879f9)",
  },
  {
    id: "velvet",
    category: "dark",
    icon: "✨",
    label: "Velvet Prism",
    subtitle: "Plum · Rose · Amber (Glass)",
    swatch: "linear-gradient(135deg,#c084fc,#fb7185)",
  },
];

const LIGHT_THEMES = THEME_OPTIONS.filter((t) => t.category === "light");
const DARK_THEMES = THEME_OPTIONS.filter((t) => t.category === "dark");

const VALID_THEME_IDS = new Set(THEME_OPTIONS.map((t) => t.id));

function getLocalDateKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function formatDisplayDate(dateStr) {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr || "";
  const [y, m, d] = dateStr.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

function getCurrentHHMM() {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, "0");
  const m = String(now.getMinutes()).padStart(2, "0");
  return `${h}:${m}`;
}

function cloneBoardState(ws) {
  return {
    notes: JSON.parse(JSON.stringify(ws?.notes || [])),
    arrows: JSON.parse(JSON.stringify(ws?.arrows || [])),
    trackers: JSON.parse(JSON.stringify(ws?.trackers || [])),
    dailyLogs: JSON.parse(JSON.stringify(ws?.dailyLogs || {})),
  };
}

export default function App() {
  const [workspace, setWorkspace] = useState(null);
  const [dbMode, setDbMode] = useState("mongodb");
  const [loading, setLoading] = useState(true);
  const [initError, setInitError] = useState("");
  const [syncing, setSyncing] = useState(false);
  const [syncLabel, setSyncLabel] = useState("Synced");
  const [viewMode, setViewMode] = useState("canvas"); // canvas | grid
  const [selectedDate, setSelectedDate] = useState(getLocalDateKey);
  const [zoom, setZoom] = useState(1);

  // Stylish cursor follower (default off)
  const [showCursorTag, setShowCursorTag] = useState(false);
  const [cursorPos, setCursorPos] = useState({
    x: -200,
    y: -200,
    visible: false,
  });

  // Connect arrow mode
  const [connectMode, setConnectMode] = useState(false);
  const [connectSourceId, setConnectSourceId] = useState(null);
  const [arrowStyleOverride, setArrowStyleOverride] = useState("");

  // Auto-Backup (Safe Mode)
  const [autoBackupPin, setAutoBackupPin] = useState(
    () => localStorage.getItem(AUTOBACKUP_PIN_KEY) || "",
  );
  const [autoBackupEnabled, setAutoBackupEnabled] = useState(
    () => localStorage.getItem(AUTOBACKUP_ON_KEY) === "true",
  );

  // Daily Browser Notification / Reminder
  const [reminder, setReminder] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(REMINDER_KEY) || "null");
      return saved || { enabled: false, time: "21:00", lastNotifiedDate: "" };
    } catch {
      return { enabled: false, time: "21:00", lastNotifiedDate: "" };
    }
  });
  const [showReminderModal, setShowReminderModal] = useState(false);
  const [inAppReminderBanner, setInAppReminderBanner] = useState("");

  // Canvas Theme (Original Light + Solid Non-Glass + Glass Dark Themes)
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem(THEME_KEY);
    return saved && VALID_THEME_IDS.has(saved) ? saved : "light";
  });
  const [showThemeMenu, setShowThemeMenu] = useState(false);
  const themeMenuRef = useRef(null);
  const activeThemeMeta = useMemo(
    () => THEME_OPTIONS.find((t) => t.id === theme) || THEME_OPTIONS[0],
    [theme],
  );

  useEffect(() => {
    localStorage.setItem(THEME_KEY, theme);
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (!showThemeMenu) return undefined;
    function handleOutsideClick(e) {
      if (themeMenuRef.current && !themeMenuRef.current.contains(e.target)) {
        setShowThemeMenu(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("touchstart", handleOutsideClick);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("touchstart", handleOutsideClick);
    };
  }, [showThemeMenu]);

  // Modals
  const [pinModalTab, setPinModalTab] = useState(null);
  const [showAddTracker, setShowAddTracker] = useState(false);
  const [editingArrow, setEditingArrow] = useState(null);
  const [showCelebration, setShowCelebration] = useState(false);
  const prevProgressRef = useRef({ date: null, done: 0, total: 0, notDone: 0 });

  // Undo / Redo Stacks
  const undoStackRef = useRef([]);
  const redoStackRef = useRef([]);
  const [historyCounts, setHistoryCounts] = useState({ undo: 0, redo: 0 });
  const dragSnapshotSavedRef = useRef(false);

  // Canvas Pan & Pinch-to-Zoom refs
  const canvasRef = useRef(null);
  const touchGestureRef = useRef(null);
  const mousePanRef = useRef(null);

  // Measured node sizes for smooth arrow anchor points
  const [nodeSizes, setNodeSizes] = useState({});
  const isInteractingRef = useRef(false);

  const handleMeasure = useCallback((id, size) => {
    setNodeSizes((prev) => {
      const existing = prev[id];
      if (existing && existing.w === size.w && existing.h === size.h)
        return prev;
      return { ...prev, [id]: size };
    });
  }, []);

  function syncHistoryCounts() {
    setHistoryCounts({
      undo: undoStackRef.current.length,
      redo: redoStackRef.current.length,
    });
  }

  function pushUndoSnapshot(wsSnapshot) {
    if (!wsSnapshot) return;
    undoStackRef.current = [
      ...undoStackRef.current.slice(-24),
      cloneBoardState(wsSnapshot),
    ];
    redoStackRef.current = [];
    syncHistoryCounts();
  }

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
              setDbMode(data.dbMode || "mongodb");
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
          setDbMode(created.dbMode || "mongodb");
          setSyncLabel(`Synced · PIN ${created.workspace.pin}`);
        }
      } catch (err) {
        console.error("Failed to initialize workspace:", err);
        if (!cancelled)
          setInitError(err.message || "Could not connect to server");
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
        setSyncLabel("Synced just now");
      }
    } catch {
      // ignore transient poll errors
    }
  }, [workspace?.pin]);

  useEffect(() => {
    if (!workspace?.pin) return;
    const interval = setInterval(refreshFromServer, 4000);
    const onFocus = () => refreshFromServer();
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [workspace?.pin, refreshFromServer]);

  // Track mouse for Miro-style floating cursor badge
  useEffect(() => {
    if (!showCursorTag) return;
    const onMove = (e) =>
      setCursorPos({ x: e.clientX, y: e.clientY, visible: true });
    const onLeave = () => setCursorPos((p) => ({ ...p, visible: false }));
    window.addEventListener("mousemove", onMove);
    document.addEventListener("mouseleave", onLeave);
    return () => {
      window.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseleave", onLeave);
    };
  }, [showCursorTag]);

  const dailyMap = useMemo(() => {
    return (workspace?.dailyLogs && workspace.dailyLogs[selectedDate]) || {};
  }, [workspace?.dailyLogs, selectedDate]);

  const progress = useMemo(() => {
    const trackers = workspace?.trackers || [];
    let total = 0;
    let done = 0;
    let noNeed = 0;
    let notDone = 0;
    trackers.forEach((t) => {
      (t.accounts || []).forEach((a) => {
        total += 1;
        const st = normalizeStatus(dailyMap[a.id]);
        if (st === "done") done += 1;
        else if (st === "no_need") noNeed += 1;
        else notDone += 1;
      });
    });
    const effectiveTotal = total - noNeed;
    const pct = effectiveTotal
      ? Math.round((done / effectiveTotal) * 100)
      : total > 0 && noNeed === total
        ? 100
        : 0;
    const allComplete = total > 0 && notDone === 0 && done > 0;
    return { total, done, noNeed, notDone, effectiveTotal, pct, allComplete };
  }, [workspace?.trackers, dailyMap]);

  // Trigger celebration when all required tasks for the selected date finish
  useEffect(() => {
    if (!workspace) return;
    const prev = prevProgressRef.current;
    const isNowComplete = progress.allComplete;
    const wasSameDateIncomplete =
      prev.date === selectedDate && prev.notDone > 0;

    prevProgressRef.current = {
      date: selectedDate,
      done: progress.done,
      total: progress.total,
      notDone: progress.notDone,
    };

    if (isNowComplete && wasSameDateIncomplete) {
      setShowCelebration(true);
    } else if (!isNowComplete && showCelebration) {
      setShowCelebration(false);
    }
  }, [workspace, selectedDate, progress, showCelebration]);

  useEffect(() => {
    if (!showCelebration) return;
    const timer = setTimeout(() => setShowCelebration(false), 5000);
    return () => clearTimeout(timer);
  }, [showCelebration]);

  // System Notification + In-App Reminder Checker
  const fireReminderNotification = useCallback(async (count) => {
    const text =
      count > 0
        ? `You still have ${count} task${count > 1 ? "s" : ""} Not Done today!`
        : "Reminder test: All your daily tasks are checked!";
    setInAppReminderBanner(text);

    if (
      typeof Notification === "undefined" ||
      Notification.permission !== "granted"
    ) {
      return;
    }

    const options = {
      body: text,
      tag: "stickysync-daily-reminder",
      renotify: true,
      requireInteraction: true,
    };

    try {
      if ("serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.ready;
        if (reg && reg.showNotification) {
          await reg.showNotification("StickySync Daily Reminder", options);
          return;
        }
      }
    } catch {
      // Fall back to Window Notification below
    }

    try {
      const n = new Notification("StickySync Daily Reminder", options);
      n.onclick = () => {
        window.focus();
        n.close();
      };
    } catch {
      // ignore if browser blocks Window Notification constructor
    }
  }, []);

  useEffect(() => {
    if (!reminder.enabled || !workspace) return;

    function checkReminder() {
      const todayKey = getLocalDateKey();
      const nowHHMM = getCurrentHHMM();
      if (reminder.lastNotifiedDate === todayKey) return;
      if (nowHHMM < (reminder.time || "21:00")) return;

      const todayLogs =
        (workspace.dailyLogs && workspace.dailyLogs[todayKey]) || {};
      let pendingToday = 0;
      (workspace.trackers || []).forEach((t) => {
        (t.accounts || []).forEach((a) => {
          if (normalizeStatus(todayLogs[a.id]) === "not_done")
            pendingToday += 1;
        });
      });

      if (pendingToday > 0) {
        fireReminderNotification(pendingToday);
        const nextRem = { ...reminder, lastNotifiedDate: todayKey };
        setReminder(nextRem);
        localStorage.setItem(REMINDER_KEY, JSON.stringify(nextRem));
      }
    }

    checkReminder();
    const timer = setInterval(checkReminder, 30000);
    return () => clearInterval(timer);
  }, [reminder, workspace, fireReminderNotification]);

  function handleSaveReminder(nextRem) {
    setReminder(nextRem);
    localStorage.setItem(REMINDER_KEY, JSON.stringify(nextRem));
  }

  function handleSetAutoBackup(pinVal, enabled) {
    setAutoBackupPin(pinVal);
    setAutoBackupEnabled(enabled);
    if (pinVal) localStorage.setItem(AUTOBACKUP_PIN_KEY, pinVal);
    localStorage.setItem(AUTOBACKUP_ON_KEY, enabled ? "true" : "false");
  }

  async function runSyncAction(fn, { skipAutoBackup = false } = {}) {
    setSyncing(true);
    try {
      const res = await fn();
      const nextWs = res?.workspace || workspace;
      if (res?.workspace) {
        setWorkspace(res.workspace);
      }

      if (
        !skipAutoBackup &&
        autoBackupEnabled &&
        autoBackupPin &&
        nextWs?.pin &&
        autoBackupPin !== nextWs.pin
      ) {
        // Safe Mode background auto-backup (never overwrites with empty board)
        api
          .backupWorkspace(nextWs.pin, autoBackupPin, true)
          .then(() => setSyncLabel(`Synced · Auto-Backup → ${autoBackupPin}`))
          .catch(() => setSyncLabel("Saved (Auto-Backup failed)"));
      } else {
        setSyncLabel("Saved & Synced");
      }
      return res;
    } finally {
      setSyncing(false);
    }
  }

  // Undo / Redo handlers
  const handleUndo = useCallback(async () => {
    if (!workspace?.pin || undoStackRef.current.length === 0) return;
    const prevSnap = undoStackRef.current[undoStackRef.current.length - 1];
    undoStackRef.current = undoStackRef.current.slice(0, -1);
    redoStackRef.current = [
      ...redoStackRef.current.slice(-24),
      cloneBoardState(workspace),
    ];
    syncHistoryCounts();

    setWorkspace((prev) => ({ ...prev, ...prevSnap }));
    await runSyncAction(() => api.restoreSnapshot(workspace.pin, prevSnap));
  }, [workspace, autoBackupEnabled, autoBackupPin]);

  const handleRedo = useCallback(async () => {
    if (!workspace?.pin || redoStackRef.current.length === 0) return;
    const nextSnap = redoStackRef.current[redoStackRef.current.length - 1];
    redoStackRef.current = redoStackRef.current.slice(0, -1);
    undoStackRef.current = [
      ...undoStackRef.current.slice(-24),
      cloneBoardState(workspace),
    ];
    syncHistoryCounts();

    setWorkspace((prev) => ({ ...prev, ...nextSnap }));
    await runSyncAction(() => api.restoreSnapshot(workspace.pin, nextSnap));
  }, [workspace, autoBackupEnabled, autoBackupPin]);

  // PIN handlers
  async function handleConnectPin(pin) {
    const data = await api.connectByPin(pin);
    localStorage.setItem(PIN_STORAGE_KEY, data.workspace.pin);
    undoStackRef.current = [];
    redoStackRef.current = [];
    syncHistoryCounts();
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
    undoStackRef.current = [];
    redoStackRef.current = [];
    syncHistoryCounts();
    setWorkspace(data.workspace);
    setSyncLabel(`New empty board · PIN ${data.workspace.pin}`);
  }

  async function handleClearBoard() {
    pushUndoSnapshot(workspace);
    await runSyncAction(() => api.clearWorkspace(workspace.pin), {
      skipAutoBackup: true,
    });
  }

  // Sticky note handlers
  const handleAddNote = useCallback(
    async (color) => {
      if (!workspace) return;
      pushUndoSnapshot(workspace);
      const offset = (workspace.notes.length % 5) * 28;
      await runSyncAction(() =>
        api.addNote(workspace.pin, {
          title: "Quick Note",
          body: "Tap to write your note...",
          color,
          tag: "Note",
          x: 140 + offset,
          y: 130 + offset,
        }),
      );
    },
    [workspace, autoBackupEnabled, autoBackupPin],
  );

  function handleNoteDragMove(noteId, x, y) {
    isInteractingRef.current = true;
    if (!dragSnapshotSavedRef.current) {
      pushUndoSnapshot(workspace);
      dragSnapshotSavedRef.current = true;
    }
    setWorkspace((prev) => ({
      ...prev,
      notes: prev.notes.map((n) => (n.id === noteId ? { ...n, x, y } : n)),
    }));
  }

  async function handleNoteDragEnd(noteId, x, y) {
    isInteractingRef.current = false;
    dragSnapshotSavedRef.current = false;
    await runSyncAction(() => api.updateNote(workspace.pin, noteId, { x, y }));
  }

  async function handleNoteUpdate(noteId, patch) {
    pushUndoSnapshot(workspace);
    await runSyncAction(() => api.updateNote(workspace.pin, noteId, patch));
  }

  async function handleNoteDelete(noteId) {
    pushUndoSnapshot(workspace);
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
    pushUndoSnapshot(workspace);
    const fromId = connectSourceId;
    setConnectSourceId(null);
    setConnectMode(false);
    await runSyncAction(() =>
      api.addArrow(workspace.pin, {
        fromId,
        toId: nodeId,
        label: "Next",
        style: arrowStyleOverride || "curve",
        colorKey: "indigo",
        animated: false,
      }),
    );
  }

  async function handleArrowSave(arrowId, patch) {
    pushUndoSnapshot(workspace);
    await runSyncAction(() => api.updateArrow(workspace.pin, arrowId, patch));
  }

  async function handleArrowDelete(arrowId) {
    pushUndoSnapshot(workspace);
    await runSyncAction(() => api.deleteArrow(workspace.pin, arrowId));
  }

  // Tracker handlers
  function handleTrackerDragMove(trackerId, x, y) {
    isInteractingRef.current = true;
    if (!dragSnapshotSavedRef.current) {
      pushUndoSnapshot(workspace);
      dragSnapshotSavedRef.current = true;
    }
    setWorkspace((prev) => ({
      ...prev,
      trackers: prev.trackers.map((t) =>
        t.id === trackerId ? { ...t, x, y } : t,
      ),
    }));
  }

  async function handleTrackerDragEnd(trackerId, x, y) {
    isInteractingRef.current = false;
    dragSnapshotSavedRef.current = false;
    await runSyncAction(() =>
      api.updateTracker(workspace.pin, trackerId, { x, y }),
    );
  }

  async function handleToggleAccount(accountId, nextStatus) {
    pushUndoSnapshot(workspace);
    const storedVal =
      nextStatus === "done"
        ? true
        : nextStatus === "not_done"
          ? false
          : "no_need";
    setWorkspace((prev) => ({
      ...prev,
      dailyLogs: {
        ...(prev.dailyLogs || {}),
        [selectedDate]: {
          ...((prev.dailyLogs && prev.dailyLogs[selectedDate]) || {}),
          [accountId]: storedVal,
        },
      },
    }));
    await runSyncAction(() =>
      api.toggleDailyTask(workspace.pin, selectedDate, accountId, nextStatus),
    );
  }

  async function handleToggleBulk(accountIds, nextStatus) {
    if (!accountIds || accountIds.length === 0) return;
    pushUndoSnapshot(workspace);
    const storedVal =
      nextStatus === "done"
        ? true
        : nextStatus === "not_done"
          ? false
          : "no_need";
    setWorkspace((prev) => {
      const nextDay = {
        ...((prev.dailyLogs && prev.dailyLogs[selectedDate]) || {}),
      };
      accountIds.forEach((id) => {
        nextDay[id] = storedVal;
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
      api.toggleDailyTasksBulk(
        workspace.pin,
        selectedDate,
        accountIds,
        nextStatus,
      ),
    );
  }

  async function handleToggleAllPlatforms() {
    const allIds = (workspace?.trackers || []).flatMap((t) =>
      (t.accounts || []).map((a) => a.id),
    );
    if (allIds.length === 0) return;
    const targetStatus =
      progress.notDone > 0 || progress.done < progress.effectiveTotal
        ? "done"
        : "not_done";
    await handleToggleBulk(allIds, targetStatus);
  }

  async function handleAddTracker(payload) {
    pushUndoSnapshot(workspace);
    const offset = (workspace.trackers.length % 4) * 32;
    await runSyncAction(() =>
      api.addTracker(workspace.pin, {
        ...payload,
        x: 450 + offset,
        y: 120 + offset,
      }),
    );
  }

  async function handleAddAccount(trackerId, payload) {
    pushUndoSnapshot(workspace);
    await runSyncAction(() =>
      api.addAccount(workspace.pin, trackerId, payload),
    );
  }

  async function handleDeleteAccount(trackerId, accountId) {
    pushUndoSnapshot(workspace);
    await runSyncAction(() =>
      api.deleteAccount(workspace.pin, trackerId, accountId),
    );
  }

  async function handleDeleteTracker(trackerId) {
    pushUndoSnapshot(workspace);
    await runSyncAction(() => api.deleteTracker(workspace.pin, trackerId));
  }

  async function handleUpdateTracker(trackerId, patch) {
    pushUndoSnapshot(workspace);
    await runSyncAction(() =>
      api.updateTracker(workspace.pin, trackerId, patch),
    );
  }

  // Keyboard Shortcuts (Undo/Redo, Add Note, Add Tracker, Connect, View Toggle, Zoom, Esc)
  useEffect(() => {
    function onKeyDown(e) {
      const tag = document.activeElement?.tagName;
      const isEditingText =
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        document.activeElement?.isContentEditable;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        if (isEditingText) return;
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        if (isEditingText) return;
        e.preventDefault();
        handleRedo();
        return;
      }

      if (e.key === "Escape") {
        setConnectMode(false);
        setConnectSourceId(null);
        setPinModalTab(null);
        setShowAddTracker(false);
        setEditingArrow(null);
        setShowReminderModal(false);
        setShowThemeMenu(false);
        return;
      }

      if (isEditingText || e.ctrlKey || e.metaKey || e.altKey) return;

      const k = e.key.toLowerCase();
      if (k === "n") {
        e.preventDefault();
        handleAddNote("yellow");
      } else if (k === "t") {
        e.preventDefault();
        setShowAddTracker(true);
      } else if (k === "c") {
        e.preventDefault();
        setConnectMode((v) => !v);
        setConnectSourceId(null);
      } else if (k === "v") {
        e.preventDefault();
        setViewMode((v) => (v === "canvas" ? "grid" : "canvas"));
      } else if (k === "=" || k === "+") {
        e.preventDefault();
        setZoom((z) => Math.min(1.8, Number((z + 0.1).toFixed(2))));
      } else if (k === "-") {
        e.preventDefault();
        setZoom((z) => Math.max(0.45, Number((z - 0.1).toFixed(2))));
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleUndo, handleRedo, handleAddNote]);

  // Canvas Touch Panning & Two-Finger Pinch-to-Zoom + Mouse Drag Panning
  function handleCanvasTouchStart(e) {
    const el = canvasRef.current;
    if (!el) return;
    if (e.touches.length === 2) {
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      touchGestureRef.current = {
        type: "pinch",
        startDist: dist,
        startZoom: zoom,
      };
    } else if (
      e.touches.length === 1 &&
      !e.target.closest(".sticky-note") &&
      !e.target.closest(".tracker-card") &&
      !e.target.closest("button")
    ) {
      const t = e.touches[0];
      touchGestureRef.current = {
        type: "pan",
        startX: t.clientX,
        startY: t.clientY,
        scrollLeft: el.scrollLeft,
        scrollTop: el.scrollTop,
      };
    }
  }

  function handleCanvasTouchMove(e) {
    const el = canvasRef.current;
    const g = touchGestureRef.current;
    if (!el || !g) return;

    if (g.type === "pinch" && e.touches.length === 2) {
      e.preventDefault();
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      const scale = dist / Math.max(1, g.startDist);
      const nextZoom = Math.min(
        1.8,
        Math.max(0.45, Number((g.startZoom * scale).toFixed(2))),
      );
      setZoom(nextZoom);
    } else if (g.type === "pan" && e.touches.length === 1) {
      const t = e.touches[0];
      el.scrollLeft = g.scrollLeft - (t.clientX - g.startX);
      el.scrollTop = g.scrollTop - (t.clientY - g.startY);
    }
  }

  function handleCanvasTouchEnd() {
    touchGestureRef.current = null;
  }

  function handleCanvasMouseDown(e) {
    if (
      e.button !== 0 ||
      e.target.closest(".sticky-note") ||
      e.target.closest(".tracker-card") ||
      e.target.closest("button") ||
      e.target.closest(".empty-board-card")
    ) {
      return;
    }
    const el = canvasRef.current;
    if (!el) return;
    mousePanRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      scrollLeft: el.scrollLeft,
      scrollTop: el.scrollTop,
    };

    function onMove(ev) {
      if (!mousePanRef.current) return;
      el.scrollLeft =
        mousePanRef.current.scrollLeft -
        (ev.clientX - mousePanRef.current.startX);
      el.scrollTop =
        mousePanRef.current.scrollTop -
        (ev.clientY - mousePanRef.current.startY);
    }
    function onUp() {
      mousePanRef.current = null;
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    }
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }

  function handleCanvasWheel(e) {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.08 : -0.08;
      setZoom((z) =>
        Math.min(1.8, Math.max(0.45, Number((z + delta).toFixed(2)))),
      );
    }
  }

  if (loading || !workspace) {
    return (
      <div
        style={{
          height: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexDirection: "column",
          gap: 12,
          padding: 24,
          textAlign: "center",
        }}
      >
        <div className="logo-box">
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="white"
            strokeWidth="2.3"
          >
            <path d="M15.5 3H5a2 2 0 0 0-2 2v14c0 1.1.9 2 2 2h14a2 2 0 0 0 2-2V8.5L15.5 3Z" />
            <path d="M15 3v6h6" />
            <path d="m8 14 2.5 2.5L16 11" />
          </svg>
        </div>
        {initError ? (
          <>
            <div style={{ fontWeight: 700, fontSize: 16, color: "#b91c1c" }}>
              Connection Error
            </div>
            <div
              style={{
                maxWidth: 420,
                fontSize: 13.5,
                color: "#475569",
                lineHeight: 1.5,
              }}
            >
              {initError}
            </div>
            <button
              type="button"
              className="primary-action"
              style={{ width: "auto", padding: "9px 18px" }}
              onClick={() => window.location.reload()}
            >
              Retry
            </button>
          </>
        ) : (
          <div style={{ fontWeight: 700, fontSize: 15 }}>
            Loading StickySync Board...
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="app-shell" data-theme={theme}>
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
                ? "Pick target node"
                : "Pick source node"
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
            <h1 className="logo">
              StickySync
              {/* <span className={`db-badge ${dbMode === 'mongodb' ? 'mongo' : 'local'}`}>
                {dbMode === 'mongodb' ? 'MongoDB' : 'Local Preview'}
              </span> */}
            </h1>
            <div className="brand-sub">
              <span className={`sync-dot ${syncing ? "syncing" : ""}`} />
              <span>{syncLabel}</span>
            </div>
          </div>
        </div>

        <div className="topbar-center">
          <div className="segmented">
            <button
              type="button"
              className={`seg-btn ${viewMode === "canvas" ? "active" : ""}`}
              onClick={() => setViewMode("canvas")}
            >
              Miro Canvas
            </button>
            <button
              type="button"
              className={`seg-btn ${viewMode === "grid" ? "active" : ""}`}
              onClick={() => setViewMode("grid")}
            >
              Daily Tracker Focus
            </button>
          </div>

          <div
            className={`daily-pill ${progress.allComplete ? "all-complete" : ""}`}
          >
            <input
              type="date"
              className="date-input"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              title="Select date to track or review"
            />

            {!progress.allComplete && (
              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{ width: `${progress.pct}%` }}
                />
              </div>
            )}

            <span className="daily-progress-text">
              {progress.allComplete
                ? `🎉 ${progress.done} / ${progress.effectiveTotal} All Done!`
                : progress.noNeed > 0
                  ? `${progress.done} / ${progress.effectiveTotal} (${progress.noNeed} No Need)`
                  : `${progress.done} / ${progress.total} Done`}
            </span>
          </div>
        </div>

        <div className="topbar-right">
          <div className="theme-menu-wrap" ref={themeMenuRef}>
            <button
              type="button"
              className="theme-menu-btn"
              onClick={() => setShowThemeMenu((v) => !v)}
              aria-haspopup="menu"
              aria-expanded={showThemeMenu}
              title="Switch Canvas & Glass Theme"
            >
              <span
                className="theme-swatch"
                style={{ background: activeThemeMeta.swatch }}
              />
              <span>{activeThemeMeta.icon}</span>
              <span className="btn-label-desktop">Theme</span>
              <span className="theme-caret">{showThemeMenu ? "▴" : "▾"}</span>
            </button>

            {showThemeMenu && (
              <div
                className="theme-menu-popover"
                role="menu"
                aria-label="Choose Canvas Theme"
              >
                <div className="theme-menu-heading">☀️ Light Themes</div>
                <div className="theme-sample-grid">
                  {LIGHT_THEMES.map((t) => {
                    const isActive = theme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={isActive}
                        className={`theme-sample-card sample-${t.id} ${
                          isActive ? "active" : ""
                        }`}
                        onClick={() => {
                          setTheme(t.id);
                          setShowThemeMenu(false);
                        }}
                      >
                        <div className="sample-canvas">
                          <div className="sample-header" />
                          <div className="sample-nodes">
                            <div className="sample-note" />
                            <div className="sample-tracker">
                              <span className="sample-line" />
                              <span className="sample-pill" />
                            </div>
                          </div>
                        </div>
                        <div className="sample-footer">
                          <div className="sample-title-row">
                            <span>
                              {t.icon} {t.label}
                            </span>
                            {isActive && (
                              <span className="sample-check">✓</span>
                            )}
                          </div>
                          <div className="sample-sub">{t.subtitle}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="theme-menu-heading" style={{ marginTop: 12 }}>
                  🌙 Dark Themes
                </div>
                <div className="theme-sample-grid">
                  {DARK_THEMES.map((t) => {
                    const isActive = theme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={isActive}
                        className={`theme-sample-card sample-${t.id} ${
                          isActive ? "active" : ""
                        }`}
                        onClick={() => {
                          setTheme(t.id);
                          setShowThemeMenu(false);
                        }}
                      >
                        <div className="sample-canvas">
                          <div className="sample-header" />
                          <div className="sample-nodes">
                            <div className="sample-note" />
                            <div className="sample-tracker">
                              <span className="sample-line" />
                              <span className="sample-pill" />
                            </div>
                          </div>
                        </div>
                        <div className="sample-footer">
                          <div className="sample-title-row">
                            <span>
                              {t.icon} {t.label}
                            </span>
                            {isActive && (
                              <span className="sample-check">✓</span>
                            )}
                          </div>
                          <div className="sample-sub">{t.subtitle}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {autoBackupEnabled && autoBackupPin && (
            <button
              type="button"
              className="autobackup-pill"
              onClick={() => setPinModalTab("backup")}
              title="Safe Mode Auto-Backup active — click to manage or stop"
            >
              🛡 → {autoBackupPin}
            </button>
          )}
          <button
            type="button"
            className={`secondary-action reminder-btn ${reminder.enabled ? "reminder-on" : ""}`}
            onClick={() => setShowReminderModal(true)}
            aria-label="Daily Browser Reminder"
            title={
              reminder.enabled
                ? `Daily Reminder active (${reminder.time})`
                : "Daily Browser Reminder"
            }
          >
            <span>🔔</span>
            <span className="btn-label-desktop">
              {reminder.enabled ? reminder.time : "Remind"}
            </span>
          </button>
          {((workspace.notes && workspace.notes.length > 0) ||
            (workspace.trackers && workspace.trackers.length > 0)) && (
            <button
              type="button"
              className="secondary-action clear-board-btn"
              title="Clear all notes, arrows, and trackers"
              onClick={() => {
                if (
                  window.confirm(
                    "Clear all notes, arrows, and trackers from this board?",
                  )
                ) {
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
            onClick={() => setPinModalTab("share")}
            title="View, customize PIN, or configure Auto-Backup"
          >
            <span>PIN:</span>
            <span className="pin-code-badge">{workspace.pin}</span>
          </button>
          <button
            type="button"
            className="connect-btn"
            onClick={() => setPinModalTab("enter")}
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
            <span className="connect-label-full">Connect Device</span>
            <span className="connect-label-short">Sync</span>
          </button>
        </div>
      </header>

      {/* In-App Reminder Banner */}
      {inAppReminderBanner && (
        <div className="reminder-toast">
          <span>🔔 {inAppReminderBanner}</span>
          <button type="button" onClick={() => setInAppReminderBanner("")}>
            ✕
          </button>
        </div>
      )}

      {/* Main Workspace */}
      <div className="workspace">
        {viewMode === "canvas" ? (
          <>
            {/* Top Floating Style Switcher */}
            <div className="style-float-bar">
              <span style={{ padding: "0 4px" }}>Cursor Tag:</span>
              <button
                type="button"
                className={`style-chip ${showCursorTag ? "active" : ""}`}
                onClick={() => setShowCursorTag((v) => !v)}
              >
                {showCursorTag ? "✨ On" : "Off"}
              </button>
              <span style={{ padding: "0 4px" }}>| Arrows:</span>
              {[
                { id: "", label: "Per-Link" },
                { id: "curve", label: "Curve" },
                { id: "elbow", label: "Elbow" },
                { id: "sketch", label: "Arc" },
              ].map((st) => (
                <button
                  key={st.label}
                  type="button"
                  className={`style-chip ${arrowStyleOverride === st.id ? "active" : ""}`}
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
                className={`tool-btn ${!connectMode ? "active" : ""}`}
                title="Pointer / Drag Mode (Esc)"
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
                title="Add Sticky Note (Shortcut: N)"
                onClick={() => handleAddNote("yellow")}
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
                className={`tool-btn ${connectMode ? "active" : ""}`}
                title="Connect 2 cards with a stylish arrow (Shortcut: C)"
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
                title="Add Site Daily Tracker Card (Shortcut: T)"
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

              <div
                className="color-palette"
                title="Quick add colored sticky note"
              >
                {[
                  { key: "yellow", hex: "#fef08a" },
                  { key: "mint", hex: "#bbf7d0" },
                  { key: "sky", hex: "#bae6fd" },
                  { key: "rose", hex: "#fecdd3" },
                  { key: "lav", hex: "#e9d5ff" },
                  { key: "peach", hex: "#fed7aa" },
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

            {/* Miro Dot-Grid Canvas (Supports Touch Pan + Pinch-to-Zoom + Mouse Drag Pan) */}
            <main
              ref={canvasRef}
              className="canvas-area"
              onTouchStart={handleCanvasTouchStart}
              onTouchMove={handleCanvasTouchMove}
              onTouchEnd={handleCanvasTouchEnd}
              onMouseDown={handleCanvasMouseDown}
              onWheel={handleCanvasWheel}
            >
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
                    onUpdateTracker={handleUpdateTracker}
                    onMeasure={handleMeasure}
                  />
                ))}

                {(workspace.notes || []).length === 0 &&
                  (workspace.trackers || []).length === 0 && (
                    <div className="empty-board-card">
                      <h3>Your StickySync Board is Ready</h3>
                      <p>
                        Start clean by adding your own sticky notes or daily
                        site trackers—or enter an existing PIN to load your
                        synced data from another device.
                      </p>
                      <div className="empty-board-actions">
                        <button
                          type="button"
                          className="primary-action"
                          style={{ width: "auto", padding: "9px 14px" }}
                          onClick={() => handleAddNote("yellow")}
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
                          onClick={() => setPinModalTab("enter")}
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
                  <strong>Connector Mode:</strong>{" "}
                  {connectSourceId
                    ? "Now click the destination note or tracker card."
                    : "Click the starting note or tracker card."}
                </span>
              ) : (
                <span>
                  <strong>Shortcuts:</strong> <strong>N</strong> Note ·{" "}
                  <strong>T</strong> Tracker · <strong>C</strong> Arrow ·{" "}
                  <strong>Ctrl+Z/Y</strong> Undo/Redo · Pinch/Drag to Pan
                </span>
              )}
            </div>

            <div className="bottom-controls">
              <div className="control-pill">
                <button
                  type="button"
                  className="icon-mini"
                  disabled={historyCounts.undo === 0}
                  title="Undo (Ctrl+Z)"
                  onClick={handleUndo}
                >
                  ↶
                </button>
                <button
                  type="button"
                  className="icon-mini"
                  disabled={historyCounts.redo === 0}
                  title="Redo (Ctrl+Y)"
                  onClick={handleRedo}
                >
                  ↷
                </button>
              </div>
              <div className="control-pill">
                <button
                  type="button"
                  className="icon-mini"
                  onClick={() =>
                    setZoom((z) => Math.max(0.45, Number((z - 0.1).toFixed(2))))
                  }
                >
                  −
                </button>
                <span>{Math.round(zoom * 100)}%</span>
                <button
                  type="button"
                  className="icon-mini"
                  onClick={() =>
                    setZoom((z) => Math.min(1.8, Number((z + 0.1).toFixed(2))))
                  }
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
                  Daily Trackers for {formatDisplayDate(selectedDate)}
                </h2>
                <p style={{ fontSize: 13, color: "#64748b", marginTop: 4 }}>
                  Synced via PIN <strong>{workspace.pin}</strong> — Track from
                  any device.
                </p>
              </div>
              <div
                style={{
                  display: "flex",
                  gap: 8,
                  alignItems: "center",
                  flexWrap: "wrap",
                }}
              >
                {progress.total > 0 && (
                  <button
                    type="button"
                    className={`bulk-global-btn ${
                      progress.notDone === 0 ? "is-all-done" : ""
                    }`}
                    style={{ padding: "9px 14px", fontSize: 13 }}
                    onClick={handleToggleAllPlatforms}
                  >
                    {progress.notDone === 0
                      ? "↺ Mark All Not Done"
                      : "✓ Mark All Done"}
                  </button>
                )}
                <button
                  type="button"
                  className="primary-action"
                  style={{ width: "auto", padding: "9px 16px" }}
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
                  onUpdateTracker={handleUpdateTracker}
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
          autoBackupPin={autoBackupPin}
          autoBackupEnabled={autoBackupEnabled}
          onSetAutoBackup={handleSetAutoBackup}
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

      {showReminderModal && (
        <ReminderModal
          reminder={reminder}
          pendingCount={progress.notDone}
          onSaveReminder={handleSaveReminder}
          onTestNotify={() => fireReminderNotification(progress.notDone)}
          onClose={() => setShowReminderModal(false)}
        />
      )}

      <CelebrationOverlay
        visible={showCelebration}
        date={selectedDate}
        total={progress.effectiveTotal}
        onDismiss={() => setShowCelebration(false)}
      />
    </div>
  );
}
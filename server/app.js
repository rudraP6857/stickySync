const express = require('express');
const cors = require('cors');
const {
  getDbMode,
  findWorkspaceByPin,
  createWorkspace,
  saveWorkspace,
} = require('./store');

const app = express();

app.use(cors());
app.use(express.json({ limit: '1mb' }));

function makeId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, dbMode: getDbMode() });
});

// Create a brand new single-user workspace (auto-generates unique PIN unless valid custom PIN given)
app.post('/api/workspace/create', async (req, res) => {
  try {
    const requestedPin = req.body?.pin ? String(req.body.pin).trim() : '';
    if (requestedPin && !/^\d{4,6}$/.test(requestedPin)) {
      return res.status(400).json({ error: 'PIN must be 4 to 6 digits.' });
    }
    const workspace = await createWorkspace(requestedPin || undefined);
    res.status(201).json({ workspace, dbMode: getDbMode() });
  } catch (err) {
    res.status(err.statusCode || 500).json({ error: err.message || 'Failed to create workspace' });
  }
});

// Clear all notes, arrows, and trackers in the current workspace while keeping its PIN
app.post('/api/workspace/:pin/clear', async (req, res) => {
  try {
    const updated = await saveWorkspace(req.params.pin, (ws) => {
      ws.notes = [];
      ws.arrows = [];
      ws.trackers = [];
      ws.dailyLogs = {};
      return ws;
    });
    if (!updated) return res.status(404).json({ error: 'Workspace not found' });
    res.json({ workspace: updated });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to clear workspace' });
  }
});


// Copy all data from current PIN (e.g. 1234) into backup PIN (e.g. 9876)
app.post('/api/workspace/:pin/backup', async (req, res) => {
  try {
    const sourcePin = String(req.params.pin || '').trim();
    const backupPin = String(req.body?.backupPin || '').trim();

    if (!/^\d{4,6}$/.test(backupPin)) {
      return res.status(400).json({ error: 'Backup PIN must be 4 to 6 digits.' });
    }
    if (sourcePin === backupPin) {
      return res.status(400).json({ error: 'Backup PIN must be different from your active PIN.' });
    }

    const source = await findWorkspaceByPin(sourcePin);
    if (!source) return res.status(404).json({ error: 'Source workspace not found.' });

    const isSourceEmpty =
      (!source.notes || source.notes.length === 0) &&
      (!source.trackers || source.trackers.length === 0);

    // Safe Mode protection: auto-backup never overwrites a backup with an empty/cleared board
    if (req.body?.safeMode && isSourceEmpty) {
      return res.json({ ok: true, skippedEmpty: true, backupPin });
    }

    // Create backup workspace if it doesn't exist yet
    const existingBackup = await findWorkspaceByPin(backupPin);
    if (!existingBackup) {
      await createWorkspace(backupPin);
    }

    const saved = await saveWorkspace(backupPin, (ws) => {
      ws.notes = JSON.parse(JSON.stringify(source.notes || []));
      ws.arrows = JSON.parse(JSON.stringify(source.arrows || []));
      ws.trackers = JSON.parse(JSON.stringify(source.trackers || []));
      ws.dailyLogs = JSON.parse(JSON.stringify(source.dailyLogs || {}));
      return ws;
    });

    res.json({ ok: true, backupPin: saved.pin });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Backup failed' });
  }
});

// Restore full workspace snapshot (used by Undo / Redo across devices)
app.put('/api/workspace/:pin/snapshot', async (req, res) => {
  try {
    const { notes, arrows, trackers, dailyLogs } = req.body || {};
    if (!Array.isArray(notes) || !Array.isArray(arrows) || !Array.isArray(trackers)) {
      return res.status(400).json({ error: 'Valid notes, arrows, and trackers arrays required.' });
    }
    const updated = await saveWorkspace(req.params.pin, (ws) => {
      ws.notes = notes;
      ws.arrows = arrows;
      ws.trackers = trackers;
      ws.dailyLogs = dailyLogs && typeof dailyLogs === 'object' ? dailyLogs : {};
      return ws;
    });
    if (!updated) return res.status(404).json({ error: 'Workspace not found' });
    res.json({ workspace: updated });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to restore snapshot' });
  }
});


// Connect a device using an existing PIN (e.g. "1023")
app.post('/api/workspace/connect', async (req, res) => {
  try {
    const pin = String(req.body?.pin || '').trim();
    if (!/^\d{4,6}$/.test(pin)) {
      return res.status(400).json({ error: 'Please enter a valid 4 to 6 digit PIN.' });
    }
    const workspace = await findWorkspaceByPin(pin);
    if (!workspace) {
      return res.status(404).json({ error: `No workspace found for PIN ${pin}.` });
    }
    res.json({ workspace, dbMode: getDbMode() });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to connect' });
  }
});

// Fetch latest workspace state (used for cross-device sync polling)
app.get('/api/workspace/:pin', async (req, res) => {
  try {
    const workspace = await findWorkspaceByPin(req.params.pin);
    if (!workspace) {
      return res.status(404).json({ error: 'Workspace not found' });
    }
    res.json({ workspace, dbMode: getDbMode() });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to load workspace' });
  }
});

// Customize workspace PIN (e.g. set your favorite PIN like 1023 if not taken)
app.patch('/api/workspace/:pin/pin', async (req, res) => {
  try {
    const currentPin = String(req.params.pin || '').trim();
    const newPin = String(req.body?.newPin || '').trim();

    if (!/^\d{4,6}$/.test(newPin)) {
      return res.status(400).json({ error: 'New PIN must be 4 to 6 digits.' });
    }
    if (currentPin === newPin) {
      const ws = await findWorkspaceByPin(currentPin);
      return res.json({ workspace: ws });
    }

    const collision = await findWorkspaceByPin(newPin);
    if (collision) {
      return res.status(409).json({ error: `PIN ${newPin} is already taken. Try another one.` });
    }

    const updated = await saveWorkspace(currentPin, (ws) => {
      ws.pin = newPin;
      return ws;
    });

    if (!updated) return res.status(404).json({ error: 'Workspace not found' });
    res.json({ workspace: updated });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to update PIN' });
  }
});

// --- STICKY NOTES ---
app.post('/api/workspace/:pin/notes', async (req, res) => {
  try {
    const { title, body, color, tag, x, y } = req.body || {};
    const newNote = {
      id: makeId('note'),
      title: title ?? 'Quick Note',
      body: body ?? 'Double-click or tap to edit note...',
      color: color || 'yellow',
      tag: tag || 'Note',
      x: typeof x === 'number' ? x : 160,
      y: typeof y === 'number' ? y : 160,
      rotation: Number(((Math.random() - 0.5) * 2.4).toFixed(2)),
      updatedAt: new Date().toISOString(),
    };

    const updated = await saveWorkspace(req.params.pin, (ws) => {
      ws.notes.push(newNote);
      return ws;
    });
    if (!updated) return res.status(404).json({ error: 'Workspace not found' });
    res.status(201).json({ note: newNote, workspace: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/workspace/:pin/notes/:noteId', async (req, res) => {
  try {
    const { noteId } = req.params;
    const patch = req.body || {};
    const updated = await saveWorkspace(req.params.pin, (ws) => {
      const idx = ws.notes.findIndex((n) => n.id === noteId);
      if (idx === -1) return false;
      const note = ws.notes[idx];
      if (patch.title !== undefined) note.title = patch.title;
      if (patch.body !== undefined) note.body = patch.body;
      if (patch.color !== undefined) note.color = patch.color;
      if (patch.tag !== undefined) note.tag = patch.tag;
      if (typeof patch.x === 'number') note.x = patch.x;
      if (typeof patch.y === 'number') note.y = patch.y;
      note.updatedAt = new Date().toISOString();
      return ws;
    });
    if (!updated) return res.status(404).json({ error: 'Workspace not found' });
    res.json({ workspace: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/workspace/:pin/notes/:noteId', async (req, res) => {
  try {
    const { noteId } = req.params;
    const updated = await saveWorkspace(req.params.pin, (ws) => {
      ws.notes = ws.notes.filter((n) => n.id !== noteId);
      ws.arrows = ws.arrows.filter((a) => a.fromId !== noteId && a.toId !== noteId);
      return ws;
    });
    if (!updated) return res.status(404).json({ error: 'Workspace not found' });
    res.json({ workspace: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- ARROWS / CONNECTORS ---
app.post('/api/workspace/:pin/arrows', async (req, res) => {
  try {
    const { fromId, toId, label, style, colorKey, animated } = req.body || {};
    if (!fromId || !toId || fromId === toId) {
      return res.status(400).json({ error: 'Valid distinct fromId and toId are required.' });
    }
    const newArrow = {
      id: makeId('arr'),
      fromId,
      toId,
      label: label || '',
      style: style || 'curve',
      colorKey: colorKey || 'indigo',
      animated: Boolean(animated),
    };
    const updated = await saveWorkspace(req.params.pin, (ws) => {
      ws.arrows.push(newArrow);
      return ws;
    });
    if (!updated) return res.status(404).json({ error: 'Workspace not found' });
    res.status(201).json({ arrow: newArrow, workspace: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/workspace/:pin/arrows/:arrowId', async (req, res) => {
  try {
    const { arrowId } = req.params;
    const patch = req.body || {};
    const updated = await saveWorkspace(req.params.pin, (ws) => {
      const arrow = ws.arrows.find((a) => a.id === arrowId);
      if (!arrow) return false;
      if (patch.label !== undefined) arrow.label = patch.label;
      if (patch.style !== undefined) arrow.style = patch.style;
      if (patch.colorKey !== undefined) arrow.colorKey = patch.colorKey;
      if (patch.animated !== undefined) arrow.animated = Boolean(patch.animated);
      return ws;
    });
    if (!updated) return res.status(404).json({ error: 'Workspace not found' });
    res.json({ workspace: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/workspace/:pin/arrows/:arrowId', async (req, res) => {
  try {
    const { arrowId } = req.params;
    const updated = await saveWorkspace(req.params.pin, (ws) => {
      ws.arrows = ws.arrows.filter((a) => a.id !== arrowId);
      return ws;
    });
    if (!updated) return res.status(404).json({ error: 'Workspace not found' });
    res.json({ workspace: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- DAILY TRACKERS & ACCOUNTS ---
app.post('/api/workspace/:pin/trackers', async (req, res) => {
  try {
    const { siteName, shortCode, badgeColor, taskTitle, x, y, accounts } = req.body || {};
    if (!siteName || !siteName.trim()) {
      return res.status(400).json({ error: 'Site name is required.' });
    }
    const cleanName = siteName.trim();
    const newTracker = {
      id: makeId('tracker'),
      siteName: cleanName,
      shortCode: (shortCode || cleanName.slice(0, 3)).toUpperCase(),
      badgeColor: badgeColor || 'amber',
      taskTitle: taskTitle || 'Daily Task',
      x: typeof x === 'number' ? x : 460,
      y: typeof y === 'number' ? y : 180,
      accounts: Array.isArray(accounts) && accounts.length > 0
        ? accounts.map((a) => ({
            id: makeId('acc'),
            label: a.label || 'Account 1',
            handle: a.handle || '',
          }))
        : [{ id: makeId('acc'), label: 'Account 1', handle: '' }],
    };

    const updated = await saveWorkspace(req.params.pin, (ws) => {
      ws.trackers.push(newTracker);
      return ws;
    });
    if (!updated) return res.status(404).json({ error: 'Workspace not found' });
    res.status(201).json({ tracker: newTracker, workspace: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/workspace/:pin/trackers/:trackerId', async (req, res) => {
  try {
    const { trackerId } = req.params;
    const patch = req.body || {};
    const updated = await saveWorkspace(req.params.pin, (ws) => {
      const tracker = ws.trackers.find((t) => t.id === trackerId);
      if (!tracker) return false;
      if (patch.siteName !== undefined) tracker.siteName = patch.siteName;
      if (patch.taskTitle !== undefined) tracker.taskTitle = patch.taskTitle;
      if (patch.badgeColor !== undefined) tracker.badgeColor = patch.badgeColor;
      if (typeof patch.x === 'number') tracker.x = patch.x;
      if (typeof patch.y === 'number') tracker.y = patch.y;
      return ws;
    });
    if (!updated) return res.status(404).json({ error: 'Workspace not found' });
    res.json({ workspace: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/workspace/:pin/trackers/:trackerId', async (req, res) => {
  try {
    const { trackerId } = req.params;
    const updated = await saveWorkspace(req.params.pin, (ws) => {
      ws.trackers = ws.trackers.filter((t) => t.id !== trackerId);
      ws.arrows = ws.arrows.filter((a) => a.fromId !== trackerId && a.toId !== trackerId);
      return ws;
    });
    if (!updated) return res.status(404).json({ error: 'Workspace not found' });
    res.json({ workspace: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/workspace/:pin/trackers/:trackerId/accounts', async (req, res) => {
  try {
    const { trackerId } = req.params;
    const { label, handle } = req.body || {};
    if (!label || !label.trim()) {
      return res.status(400).json({ error: 'Account label is required.' });
    }
    const newAcc = {
      id: makeId('acc'),
      label: label.trim(),
      handle: (handle || '').trim(),
    };
    const updated = await saveWorkspace(req.params.pin, (ws) => {
      const tracker = ws.trackers.find((t) => t.id === trackerId);
      if (!tracker) return false;
      tracker.accounts.push(newAcc);
      return ws;
    });
    if (!updated) return res.status(404).json({ error: 'Workspace not found' });
    res.status(201).json({ account: newAcc, workspace: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/workspace/:pin/trackers/:trackerId/accounts/:accountId', async (req, res) => {
  try {
    const { trackerId, accountId } = req.params;
    const updated = await saveWorkspace(req.params.pin, (ws) => {
      const tracker = ws.trackers.find((t) => t.id === trackerId);
      if (!tracker) return false;
      tracker.accounts = tracker.accounts.filter((a) => a.id !== accountId);
      return ws;
    });
    if (!updated) return res.status(404).json({ error: 'Workspace not found' });
    res.json({ workspace: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

function resolveLogValue(body) {
  const { status, done } = body || {};
  if (status === 'done' || status === 'not_done' || status === 'no_need') {
    return status === 'done' ? true : status === 'not_done' ? false : 'no_need';
  }
  if (typeof done === 'boolean') return done;
  return null;
}

// Toggle Done / Not Done / No Need for an account on a given date (YYYY-MM-DD)
app.patch('/api/workspace/:pin/toggle', async (req, res) => {
  try {
    const { date, accountId } = req.body || {};
    const val = resolveLogValue(req.body);
    if (!date || !accountId || val === null) {
      return res
        .status(400)
        .json({ error: 'date, accountId, and status (or boolean done) are required.' });
    }
    const updated = await saveWorkspace(req.params.pin, (ws) => {
      if (!ws.dailyLogs || typeof ws.dailyLogs !== 'object') {
        ws.dailyLogs = {};
      }
      if (!ws.dailyLogs[date] || typeof ws.dailyLogs[date] !== 'object') {
        ws.dailyLogs[date] = {};
      }
      ws.dailyLogs[date][accountId] = val;
      return ws;
    });
    if (!updated) return res.status(404).json({ error: 'Workspace not found' });
    res.json({ workspace: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Toggle Done / Not Done / No Need for multiple accounts at once (per-platform or all platforms)
app.patch('/api/workspace/:pin/toggle-bulk', async (req, res) => {
  try {
    const { date, accountIds } = req.body || {};
    const val = resolveLogValue(req.body);
    if (!date || !Array.isArray(accountIds) || val === null) {
      return res
        .status(400)
        .json({ error: 'date, accountIds array, and status (or boolean done) are required.' });
    }
    const updated = await saveWorkspace(req.params.pin, (ws) => {
      if (!ws.dailyLogs || typeof ws.dailyLogs !== 'object') {
        ws.dailyLogs = {};
      }
      if (!ws.dailyLogs[date] || typeof ws.dailyLogs[date] !== 'object') {
        ws.dailyLogs[date] = {};
      }
      accountIds.forEach((id) => {
        if (id) ws.dailyLogs[date][id] = val;
      });
      return ws;
    });
    if (!updated) return res.status(404).json({ error: 'Workspace not found' });
    res.json({ workspace: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


module.exports = app;

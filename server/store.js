const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const Workspace = require('./models/Workspace');

const LOCAL_DB_PATH = path.join(__dirname, '.local-db.json');

function getDbMode() {
  return process.env.MONGODB_URI && process.env.MONGODB_URI.trim().length > 0
    ? 'mongodb'
    : 'local-demo';
}

async function connectMongo() {
  const uri = process.env.MONGODB_URI;
  if (!uri || !uri.trim()) {
    if (process.env.VERCEL) {
      const err = new Error(
        'MONGODB_URI is not set. Add MONGODB_URI in Vercel Project Settings -> Environment Variables.'
      );
      err.statusCode = 500;
      throw err;
    }
    return null;
  }

  if (!global.__stickySyncMongoose) {
    global.__stickySyncMongoose = { conn: null, promise: null };
  }
  const cache = global.__stickySyncMongoose;

  if (cache.conn && mongoose.connection.readyState === 1) {
    return cache.conn;
  }

  if (!cache.promise) {
    cache.promise = mongoose
      .connect(uri.trim(), {
        bufferCommands: false,
        maxPoolSize: 5,
        serverSelectionTimeoutMS: 8000,
      })
      .then((m) => m)
      .catch((err) => {
        cache.promise = null;
        throw err;
      });
  }

  cache.conn = await cache.promise;
  return cache.conn;
}

// Local JSON fallback store (used only when MONGODB_URI is not provided locally)
function readLocalAll() {
  try {
    if (!fs.existsSync(LOCAL_DB_PATH)) return {};
    const raw = fs.readFileSync(LOCAL_DB_PATH, 'utf8');
    return JSON.parse(raw || '{}');
  } catch {
    return {};
  }
}

function writeLocalAll(data) {
  fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(data, null, 2), 'utf8');
}

function getTodayKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function buildEmptyWorkspace(pin) {
  return {
    pin,
    title: 'My StickySync Board',
    notes: [],
    arrows: [],
    trackers: [],
    dailyLogs: {},
    updatedAt: new Date().toISOString(),
  };
}

function buildStarterWorkspace(pin) {
  const today = getTodayKey();
  return {
    pin,
    title: 'My StickySync Board',
    notes: [
      {
        id: 'note-1',
        title: 'Morning Coding Routine',
        body: 'Finish LeetCode POTD on both Ac1 and Ac2 before 11 AM so the streak stays safe across all devices.',
        color: 'yellow',
        tag: 'Daily Rule',
        x: 84,
        y: 80,
        rotation: -1.2,
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'note-2',
        title: 'Multi-Device PIN Sync',
        body: `Open this site on mobile and enter PIN ${pin} to connect and toggle Done / Not Done anytime.`,
        color: 'mint',
        tag: 'Sync Tip',
        x: 96,
        y: 370,
        rotation: 1.1,
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'note-3',
        title: 'Weak Topics List',
        body: '1. Monotonic Stack\n2. DP on Trees\n3. Dijkstra Variations\nPick 1 from GFG if POTD is easy.',
        color: 'lav',
        tag: 'DSA Focus',
        x: 880,
        y: 84,
        rotation: 1.2,
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'note-4',
        title: 'Contest Reminder',
        body: 'Check Codeforces & GitHub daily commit before wrapping up tonight.',
        color: 'rose',
        tag: 'Reminder',
        x: 892,
        y: 380,
        rotation: -1.0,
        updatedAt: new Date().toISOString(),
      },
    ],
    arrows: [
      {
        id: 'arr-1',
        fromId: 'note-1',
        toId: 'tracker-lc',
        label: 'Do POTD first',
        style: 'curve',
        colorKey: 'indigo',
        animated: false,
      },
      {
        id: 'arr-2',
        fromId: 'tracker-lc',
        toId: 'note-3',
        label: 'Revise topics',
        style: 'curve',
        colorKey: 'amber',
        animated: true,
      },
      {
        id: 'arr-3',
        fromId: 'note-2',
        toId: 'tracker-gfg',
        label: 'Evening habit',
        style: 'curve',
        colorKey: 'emerald',
        animated: false,
      },
      {
        id: 'arr-4',
        fromId: 'tracker-cf',
        toId: 'note-4',
        label: 'Daily check',
        style: 'curve',
        colorKey: 'rose',
        animated: true,
      },
    ],
    trackers: [
      {
        id: 'tracker-lc',
        siteName: 'LeetCode',
        shortCode: 'LC',
        badgeColor: 'amber',
        taskTitle: 'Daily Task · POTD Today',
        x: 440,
        y: 78,
        accounts: [
          { id: 'acc-lc-1', label: 'Account 1 (Primary)', handle: '@dev_main' },
          { id: 'acc-lc-2', label: 'Account 2 (Alt)', handle: '@practice_ac2' },
        ],
      },
      {
        id: 'tracker-gfg',
        siteName: 'GeeksforGeeks',
        shortCode: 'GFG',
        badgeColor: 'green',
        taskTitle: 'Daily Task · POTD Today',
        x: 440,
        y: 298,
        accounts: [
          { id: 'acc-gfg-1', label: 'Account 1', handle: '@gfg_user1' },
          { id: 'acc-gfg-2', label: 'Account 2', handle: '@gfg_user2' },
        ],
      },
      {
        id: 'tracker-cf',
        siteName: 'Codeforces & GitHub',
        shortCode: 'CF',
        badgeColor: 'blue',
        taskTitle: 'Daily Commitment',
        x: 440,
        y: 516,
        accounts: [
          { id: 'acc-gh-1', label: 'GitHub · Daily Commit', handle: 'Personal Repo' },
          { id: 'acc-cf-1', label: 'Codeforces · 1 Problem', handle: '@cf_handle_1' },
        ],
      },
    ],
    dailyLogs: {
      [today]: {
        'acc-lc-1': true,
        'acc-lc-2': false,
        'acc-gfg-1': true,
        'acc-gfg-2': false,
        'acc-gh-1': true,
        'acc-cf-1': false,
      },
    },
    updatedAt: new Date().toISOString(),
  };
}

function assertLocalFallbackAllowed() {
  if (process.env.VERCEL) {
    const err = new Error(
      'MONGODB_URI is not set. Add MONGODB_URI in Vercel Project Settings -> Environment Variables.'
    );
    err.statusCode = 500;
    throw err;
  }
}

async function findWorkspaceByPin(pin) {
  const cleanPin = String(pin || '').trim();
  if (!cleanPin) return null;

  if (getDbMode() === 'mongodb') {
    await connectMongo();
    const doc = await Workspace.findOne({ pin: cleanPin }).lean();
    return doc;
  }

  assertLocalFallbackAllowed();
  const all = readLocalAll();
  return all[cleanPin] || null;
}

async function generateUniquePin() {
  for (let i = 0; i < 30; i++) {
    const candidate = String(Math.floor(1000 + Math.random() * 9000));
    const exists = await findWorkspaceByPin(candidate);
    if (!exists) return candidate;
  }
  return String(Math.floor(100000 + Math.random() * 900000));
}

async function createWorkspace(requestedPin, useDemo = false) {
  let pin = requestedPin ? String(requestedPin).trim() : '';
  if (pin) {
    const existing = await findWorkspaceByPin(pin);
    if (existing) {
      const err = new Error('PIN already in use. Please choose another PIN or connect to it.');
      err.statusCode = 409;
      throw err;
    }
  } else {
    pin = await generateUniquePin();
  }

  const starter = useDemo ? buildStarterWorkspace(pin) : buildEmptyWorkspace(pin);

  if (getDbMode() === 'mongodb') {
    await connectMongo();
    const created = await Workspace.create(starter);
    return created.toObject();
  }

  assertLocalFallbackAllowed();
  const all = readLocalAll();
  all[pin] = starter;
  writeLocalAll(all);
  return starter;
}

async function saveWorkspace(pin, mutatorFn) {
  const cleanPin = String(pin || '').trim();

  if (getDbMode() === 'mongodb') {
    await connectMongo();
    const doc = await Workspace.findOne({ pin: cleanPin });
    if (!doc) return null;

    const plain = doc.toObject();
    const updated = mutatorFn(plain);
    if (updated === false) return plain;

    doc.pin = updated.pin;
    doc.title = updated.title;
    doc.notes = updated.notes;
    doc.arrows = updated.arrows;
    doc.trackers = updated.trackers;
    doc.dailyLogs = updated.dailyLogs;
    doc.updatedAt = new Date();
    doc.markModified('dailyLogs');
    await doc.save();
    return doc.toObject();
  }

  assertLocalFallbackAllowed();
  const all = readLocalAll();
  const current = all[cleanPin];
  if (!current) return null;

  const updated = mutatorFn(structuredClone(current));
  if (updated === false) return current;
  updated.updatedAt = new Date().toISOString();

  if (updated.pin !== cleanPin) {
    delete all[cleanPin];
  }
  all[updated.pin] = updated;
  writeLocalAll(all);
  return updated;
}

module.exports = {
  getDbMode,
  connectMongo,
  findWorkspaceByPin,
  createWorkspace,
  saveWorkspace,
};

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

async function createWorkspace(requestedPin) {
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

  const starter = buildEmptyWorkspace(pin);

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

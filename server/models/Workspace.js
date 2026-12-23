const mongoose = require('mongoose');

const NoteSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    title: { type: String, default: 'Quick Note' },
    body: { type: String, default: '' },
    color: { type: String, default: 'yellow' },
    tag: { type: String, default: 'Note' },
    x: { type: Number, default: 120 },
    y: { type: Number, default: 120 },
    rotation: { type: Number, default: 0 },
    updatedAt: { type: String, default: () => new Date().toISOString() },
  },
  { _id: false }
);

const ArrowSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    fromId: { type: String, required: true },
    toId: { type: String, required: true },
    label: { type: String, default: '' },
    style: { type: String, default: 'curve' }, // curve | elbow | sketch
    colorKey: { type: String, default: 'indigo' }, // indigo | amber | emerald | rose
    animated: { type: Boolean, default: false },
  },
  { _id: false }
);

const AccountSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    label: { type: String, required: true },
    handle: { type: String, default: '' },
  },
  { _id: false }
);

const TrackerSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    siteName: { type: String, required: true },
    shortCode: { type: String, default: 'TK' },
    badgeColor: { type: String, default: 'amber' }, // amber | green | blue | slate | purple
    taskTitle: { type: String, default: 'Daily Task' },
    x: { type: Number, default: 440 },
    y: { type: Number, default: 100 },
    accounts: { type: [AccountSchema], default: [] },
  },
  { _id: false }
);

const WorkspaceSchema = new mongoose.Schema(
  {
    pin: { type: String, required: true, unique: true, index: true },
    title: { type: String, default: 'My StickySync Board' },
    notes: { type: [NoteSchema], default: [] },
    arrows: { type: [ArrowSchema], default: [] },
    trackers: { type: [TrackerSchema], default: [] },
    dailyLogs: { type: mongoose.Schema.Types.Mixed, default: {} },
    updatedAt: { type: Date, default: Date.now },
  },
  { minimize: false }
);

module.exports =
  mongoose.models.Workspace || mongoose.model('Workspace', WorkspaceSchema);

const mongoose = require('mongoose');
const crypto   = require('crypto');

/* ── Schema ──────────────────────────────────────────────────────── */
const keySchema = new mongoose.Schema({
  _id:              String,
  name:             { type: String, default: 'Unnamed Key' },
  createdAt:        String,
  monthlyLimit:     { type: Number, default: 3000 },
  usageThisMonth:   { type: Number, default: 0 },
  usageMonth:       String,
  allowedEndpoints: { type: [String], default: ['*'] },
  active:           { type: Boolean, default: true },
  totalRequests:    { type: Number, default: 0 },
  lastUsed:         { type: String, default: null },
}, { versionKey: false });

const ApiKey = mongoose.models.ApiKey || mongoose.model('ApiKey', keySchema, 'apiKeys');

/* ── Config schema (used for playground counter, etc.) ───────────── */
const configSchema = new mongoose.Schema({
  _id:   String,
  date:  { type: String, default: '' },
  count: { type: Number, default: 0 },
}, { versionKey: false });

const Config = mongoose.models.Config || mongoose.model('Config', configSchema, 'config');

/* ── Helpers ─────────────────────────────────────────────────────── */
function getMonthKey() {
  const d = new Date();
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

function generateKey() {
  return 'dxt_' + crypto.randomBytes(20).toString('hex');
}

function docToObj(doc) {
  const obj = doc.toObject();
  obj.id = obj._id;
  delete obj._id;
  return obj;
}

/* ── CRUD ────────────────────────────────────────────────────────── */
async function createKey({ name, monthlyLimit = 3000, allowedEndpoints = ['*'] }) {
  const id  = generateKey();
  const doc = await ApiKey.create({
    _id:              id,
    name:             name || 'Unnamed Key',
    createdAt:        new Date().toISOString(),
    monthlyLimit:     Number(monthlyLimit),
    usageThisMonth:   0,
    usageMonth:       getMonthKey(),
    allowedEndpoints: Array.isArray(allowedEndpoints) ? allowedEndpoints : ['*'],
    active:           true,
    totalRequests:    0,
    lastUsed:         null,
  });
  return docToObj(doc);
}

async function getKey(id) {
  const doc = await ApiKey.findById(id).lean();
  if (!doc) return null;
  doc.id = doc._id;
  delete doc._id;
  return doc;
}

async function getAllKeys() {
  const docs = await ApiKey.find().lean();
  return docs.map(doc => { doc.id = doc._id; delete doc._id; return doc; });
}

async function updateKey(id, updates) {
  const allowed = ['name', 'monthlyLimit', 'allowedEndpoints', 'active'];
  const set = {};
  allowed.forEach(f => { if (updates[f] !== undefined) set[f] = updates[f]; });
  if (set.monthlyLimit !== undefined) set.monthlyLimit = Number(set.monthlyLimit);
  const doc = await ApiKey.findByIdAndUpdate(id, { $set: set }, { new: true }).lean();
  if (!doc) return null;
  doc.id = doc._id;
  delete doc._id;
  return doc;
}

async function deleteKey(id) {
  const res = await ApiKey.findByIdAndDelete(id);
  return !!res;
}

async function recordUsage(id) {
  const month = getMonthKey();
  await ApiKey.updateOne(
    { _id: id },
    [{
      $set: {
        usageMonth:     month,
        usageThisMonth: {
          $cond: [{ $eq: ['$usageMonth', month] }, { $add: ['$usageThisMonth', 1] }, 1],
        },
        totalRequests: { $add: ['$totalRequests', 1] },
        lastUsed:      new Date().toISOString(),
      },
    }]
  );
}

/* ── Global request counter (all key types) ──────────────────────── */
async function recordGlobalRequest() {
  const month = getMonthKey();
  const col   = mongoose.connection.db.collection('config');
  await col.findOneAndUpdate(
    { _id: 'stats' },
    [{
      $set: {
        totalRequests:     { $add: [{ $ifNull: ['$totalRequests', 0] }, 1] },
        monthlyKey:        month,
        requestsThisMonth: {
          $cond: [
            { $eq: ['$monthlyKey', month] },
            { $add: [{ $ifNull: ['$requestsThisMonth', 0] }, 1] },
            1,
          ],
        },
      },
    }],
    { upsert: true }
  );
}

async function getGlobalStats() {
  const month = getMonthKey();
  const col   = mongoose.connection.db.collection('config');
  const doc   = await col.findOne({ _id: 'stats' });
  if (!doc) return { totalRequests: 0, requestsThisMonth: 0 };
  return {
    totalRequests:     doc.totalRequests     || 0,
    requestsThisMonth: doc.monthlyKey === month ? (doc.requestsThisMonth || 0) : 0,
  };
}

module.exports = {
  createKey, getKey, getAllKeys, updateKey, deleteKey,
  recordUsage, recordGlobalRequest, getGlobalStats,
  getMonthKey, Config,
};

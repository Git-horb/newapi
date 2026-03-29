const express = require('express');
const crypto  = require('crypto');
const router  = express.Router();
const store   = require('../lib/keyStore');
const auth    = require('../middleware/apiKeyAuth');

/* ── Admin secret guard ──────────────────────────────────────── */
function requireAdmin(req, res, next) {
  const secret = process.env.ADMIN_SECRET;
  if (!secret) {
    return res.status(503).json({ error: 'Admin not configured. Set ADMIN_SECRET env variable.' });
  }
  const provided = req.headers['x-admin-secret'] || req.query.admin_secret;
  if (!provided || !crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(secret))) {
    return res.status(401).json({ error: 'Unauthorized. Invalid admin secret.' });
  }
  next();
}

/* ── Verify admin secret (login) ─────────────────────────────── */
router.post('/login', (req, res) => {
  const secret   = process.env.ADMIN_SECRET;
  if (!secret) return res.status(503).json({ ok: false, error: 'ADMIN_SECRET not set.' });
  const provided = req.body.secret || '';
  try {
    const match = crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(secret));
    if (match) return res.json({ ok: true });
    return res.status(401).json({ ok: false, error: 'Wrong secret.' });
  } catch {
    return res.status(401).json({ ok: false, error: 'Wrong secret.' });
  }
});

/* ── System key info ──────────────────────────────────────────── */
router.get('/system-info', requireAdmin, async (req, res) => {
  try {
    const mask    = val => val ? val.slice(0, 4) + '…' + val.slice(-4) : null;
    const [pgUsage, globalStats] = await Promise.all([
      auth.getPlaygroundUsage(),
      store.getGlobalStats(),
    ]);
    res.json({
      ok: true,
      globalStats,
      masterKey: {
        configured: !!process.env.API_KEY,
        preview:    mask(process.env.API_KEY),
      },
      playgroundKey: {
        configured: !!process.env.PLAYGROUND_API_KEY,
        preview:    mask(process.env.PLAYGROUND_API_KEY),
        dailyLimit: pgUsage.limit,
        used:       pgUsage.used,
        date:       pgUsage.date,
      },
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

/* ── Reset playground usage counter ──────────────────────────── */
router.post('/reset-playground', requireAdmin, async (req, res) => {
  try {
    await auth.resetPlaygroundUsage();
    res.json({ ok: true, message: 'Playground usage reset to 0.' });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

/* ── List all managed keys ───────────────────────────────────── */
router.get('/keys', requireAdmin, async (req, res) => {
  try {
    res.json({ ok: true, keys: await store.getAllKeys() });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

/* ── Create key ──────────────────────────────────────────────── */
router.post('/keys', requireAdmin, async (req, res) => {
  const { name, monthlyLimit, allowedEndpoints } = req.body;
  if (!name || !name.trim()) return res.status(400).json({ error: 'name is required.' });
  try {
    const key = await store.createKey({
      name: name.trim(),
      monthlyLimit: monthlyLimit || 3000,
      allowedEndpoints: Array.isArray(allowedEndpoints) && allowedEndpoints.length ? allowedEndpoints : ['*'],
    });
    res.status(201).json({ ok: true, key });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

/* ── Update key ──────────────────────────────────────────────── */
router.patch('/keys/:id', requireAdmin, async (req, res) => {
  try {
    const updated = await store.updateKey(req.params.id, req.body);
    if (!updated) return res.status(404).json({ error: 'Key not found.' });
    res.json({ ok: true, key: updated });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

/* ── Delete key ──────────────────────────────────────────────── */
router.delete('/keys/:id', requireAdmin, async (req, res) => {
  try {
    const deleted = await store.deleteKey(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Key not found.' });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

module.exports = router;

const mongoose = require('mongoose');
const { getKey, recordUsage, recordGlobalRequest, getMonthKey, Config } = require('../lib/keyStore');

const MASTER_KEY     = process.env.API_KEY;
const PLAYGROUND_KEY = process.env.PLAYGROUND_API_KEY;
const DAILY_LIMIT    = 50;

function getTodayUTC() {
  return new Date().toISOString().slice(0, 10);
}

/* ── Playground usage helpers (MongoDB-backed) ─────────────────── */
async function getPlaygroundUsage() {
  const today = getTodayUTC();
  const doc   = await Config.findById('playground').lean();
  if (!doc || doc.date !== today) return { used: 0, limit: DAILY_LIMIT, date: today };
  return { used: doc.count, limit: DAILY_LIMIT, date: doc.date };
}

async function resetPlaygroundUsage() {
  const today = getTodayUTC();
  await Config.findByIdAndUpdate(
    'playground',
    { $set: { date: today, count: 0 } },
    { upsert: true }
  );
}

/* ── Main middleware ────────────────────────────────────────────── */
async function apiKeyAuth(req, res, next) {
  const key = req.headers['x-api-key'] || req.query.apikey;

  if (!key) {
    return res.status(401).json({
      success: false,
      creator: 'DavidXTech',
      error: 'API key required. Pass it as ?apikey=YOUR_KEY or X-API-Key header.',
    });
  }

  /* ── Master key — unlimited ── */
  if (MASTER_KEY && key === MASTER_KEY) {
    recordGlobalRequest().catch(e => console.error('[Auth] global stat error:', e.message));
    return next();
  }

  /* ── Playground key — persistent daily limit ── */
  if (PLAYGROUND_KEY && key === PLAYGROUND_KEY) {
    const today = getTodayUTC();
    try {
      const col = mongoose.connection.db.collection('config');
      const result = await col.findOneAndUpdate(
        { _id: 'playground' },
        [{
          $set: {
            date:  today,
            count: {
              $cond: [{ $eq: ['$date', today] }, { $add: ['$count', 1] }, 1],
            },
          },
        }],
        { upsert: true, returnDocument: 'after' }
      );
      const doc = result.value ?? result;

      if ((doc.count ?? 0) > DAILY_LIMIT) {
        return res.status(429).json({
          success: false,
          creator: 'DavidXTech',
          error:   `Playground limit reached (${DAILY_LIMIT} req/day). Resets at 00:00 UTC.`,
          used:    doc.count - 1,
          limit:   DAILY_LIMIT,
        });
      }

      recordGlobalRequest().catch(e => console.error('[Auth] global stat error:', e.message));
      res.setHeader('X-RateLimit-Limit', DAILY_LIMIT);
      res.setHeader('X-RateLimit-Remaining', DAILY_LIMIT - (doc.count ?? 1));
      return next();
    } catch (err) {
      console.error('[Auth] Playground DB error:', err.message);
      return next();
    }
  }

  /* ── Managed API key ── */
  try {
    const rec = await getKey(key);

    if (!rec) {
      return res.status(403).json({ success: false, creator: 'DavidXTech', error: 'Invalid API key.' });
    }

    if (!rec.active) {
      return res.status(403).json({ success: false, creator: 'DavidXTech', error: 'This API key has been disabled.' });
    }

    /* Endpoint access check */
    const allowed = rec.allowedEndpoints || ['*'];
    if (!allowed.includes('*')) {
      const reqPath  = req.originalUrl.split('?')[0];
      const hasAccess = allowed.some(p => reqPath === p || reqPath.startsWith(p + '/'));
      if (!hasAccess) {
        return res.status(403).json({
          success: false,
          creator: 'DavidXTech',
          error:   'This API key is not authorized to access this endpoint.',
          allowedEndpoints: allowed,
        });
      }
    }

    /* Monthly usage check */
    const month = getMonthKey();
    const usage = rec.usageMonth === month ? rec.usageThisMonth : 0;

    if (usage >= rec.monthlyLimit) {
      return res.status(429).json({
        success: false,
        creator: 'DavidXTech',
        error:   `Monthly request limit reached (${rec.monthlyLimit}/month). Resets on the 1st.`,
        used:    usage,
        limit:   rec.monthlyLimit,
      });
    }

    /* Record usage (fire-and-forget) */
    recordUsage(key).catch(e => console.error('[Auth] recordUsage error:', e.message));
    recordGlobalRequest().catch(e => console.error('[Auth] global stat error:', e.message));

    res.setHeader('X-RateLimit-Limit', rec.monthlyLimit);
    res.setHeader('X-RateLimit-Remaining', Math.max(0, rec.monthlyLimit - usage - 1));
    res.setHeader('X-RateLimit-Reset', 'monthly');

    return next();
  } catch (err) {
    console.error('[Auth] DB error:', err.message);
    return res.status(503).json({
      success: false,
      creator: 'DavidXTech',
      error:   'Auth service temporarily unavailable.',
    });
  }
}

module.exports = apiKeyAuth;
module.exports.getPlaygroundUsage  = getPlaygroundUsage;
module.exports.resetPlaygroundUsage = resetPlaygroundUsage;

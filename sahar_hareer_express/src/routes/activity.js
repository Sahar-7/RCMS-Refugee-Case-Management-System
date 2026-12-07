const router = require('express').Router();
const { Activity } = require('../models');
const { requireAuth, requireRole } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errors');
const { str, paging, dateRange } = require('../utils/http');

// Audit log: admins only, read-only (no edit/delete routes exist)
router.use(requireAuth, requireRole('admin'));

router.get('/', asyncHandler(async (req, res) => {
  const f = { organization: req.orgId, ...dateRange(req, 'createdAt') };
  ['entity', 'action'].forEach((k) => { const v = str(req.query[k]); if (v) f[k] = v; });
  const user = str(req.query.user);
  if (user && /^[a-f\d]{24}$/i.test(user)) f.user = user;
  const { page, limit, skip } = paging(req, 50);
  const [items, total] = await Promise.all([
    Activity.find(f).sort('-createdAt').skip(skip).limit(limit).select('-ip'),
    Activity.countDocuments(f),
  ]);
  res.json({ items, total, page, pages: Math.ceil(total / limit) || 1 });
}));

module.exports = router;

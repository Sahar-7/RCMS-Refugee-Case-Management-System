const router = require('express').Router();
const { Notification } = require('../models');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errors');
const { str } = require('../utils/http');

// Works for both staff and clients: users only ever see their own notifications
router.use(requireAuth);

router.get('/', asyncHandler(async (req, res) => {
  const f = { recipient: req.user._id, organization: req.orgId };
  if (str(req.query.unread) === 'true') f.readAt = null;
  const category = str(req.query.category);
  if (category) f.category = category;
  const [items, unread] = await Promise.all([
    Notification.find(f).sort('-createdAt').limit(Math.min(parseInt(str(req.query.limit), 10) || 30, 100)),
    Notification.countDocuments({ recipient: req.user._id, readAt: null }),
  ]);
  res.json({ items, unread });
}));

router.patch('/read-all', asyncHandler(async (req, res) => {
  await Notification.updateMany({ recipient: req.user._id, readAt: null }, { readAt: new Date() });
  res.json({ message: 'All caught up' });
}));

router.patch('/:id/read', asyncHandler(async (req, res) => {
  const n = await Notification.findOneAndUpdate({ _id: req.params.id, recipient: req.user._id }, { readAt: new Date() }, { returnDocument: 'after' });
  if (!n) return res.status(404).json({ error: 'Notification not found' });
  return res.json(n);
}));

module.exports = router;

const router = require('express').Router();
const { Referral } = require('../models');
const { requireAuth, requireStaff, canEdit } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errors');
const { logActivity } = require('../utils/activity');
const { clientScope, assertClientAccess } = require('../utils/access');
const {
  str, escapeRegex, pick, paging, httpError,
} = require('../utils/http');

router.use(requireAuth, requireStaff);
const FIELDS = ['category', 'providerName', 'providerContact', 'reason', 'referralDate', 'status', 'followUpDate', 'outcome', 'sharedWithClient', 'case'];

router.get('/', asyncHandler(async (req, res) => {
  const f = await clientScope(req, 'client', [{ referredBy: req.user._id }]);
  ['status', 'category'].forEach((k) => { const v = str(req.query[k]); if (v) f[k] = v; });
  const client = str(req.query.client);
  if (client && /^[a-f\d]{24}$/i.test(client)) f.client = client;
  const search = str(req.query.search);
  if (search) f.providerName = new RegExp(escapeRegex(search), 'i');
  if (str(req.query.followUpDue) === 'true') { f.followUpDate = { $lte: new Date() }; f.status = { $nin: ['Completed', 'Declined', 'Closed'] }; }
  const { page, limit, skip } = paging(req, 20);
  const [items, total] = await Promise.all([
    Referral.find(f).sort('-referralDate').skip(skip).limit(limit).populate('client', 'firstName lastName caseNumber').populate('referredBy', 'name'),
    Referral.countDocuments(f),
  ]);
  res.json({ items, total, page, pages: Math.ceil(total / limit) || 1 });
}));

router.post('/', canEdit, asyncHandler(async (req, res) => {
  const client = await assertClientAccess(req, req.body.client);
  const r = await Referral.create({ ...pick(req.body, FIELDS), client: client._id, organization: req.orgId, referredBy: req.user._id });
  await logActivity(req, 'create', 'Referral', r._id, `Referred ${client.caseNumber} to ${r.providerName} (${r.category})`);
  res.status(201).json(r);
}));

router.put('/:id', canEdit, asyncHandler(async (req, res) => {
  const r = await Referral.findOne({ ...(await clientScope(req, 'client', [{ referredBy: req.user._id }])), _id: req.params.id });
  if (!r) throw httpError(404, 'Referral not found');
  const prev = r.status;
  Object.assign(r, pick(req.body, FIELDS));
  await r.save();
  await logActivity(req, 'update', 'Referral', r._id, `Referral to ${r.providerName}: ${prev} → ${r.status}`);
  res.json(r);
}));

module.exports = router;

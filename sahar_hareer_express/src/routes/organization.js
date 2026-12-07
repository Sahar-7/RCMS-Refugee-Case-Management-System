const router = require('express').Router();
const { Organization } = require('../models');
const { requireAuth, requireStaff, requireRole } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errors');
const { logActivity } = require('../utils/activity');

router.use(requireAuth, requireStaff);

router.get('/', asyncHandler(async (req, res) => {
  res.json(await Organization.findById(req.orgId));
}));

router.put('/', requireRole('admin'), asyncHandler(async (req, res) => {
  const org = await Organization.findById(req.orgId);
  ['name', 'address', 'phone', 'email', 'emergencyInstructions', 'officeHours', 'privacyNotice'].forEach((k) => {
    if (typeof req.body[k] === 'string') org[k] = req.body[k].slice(0, 3000);
  });
  if (req.body.settings && typeof req.body.settings === 'object') {
    const s = req.body.settings;
    if (typeof s.aiEnabled === 'boolean') org.settings.aiEnabled = s.aiEnabled;
    if (typeof s.requireStaffMfa === 'boolean') org.settings.requireStaffMfa = s.requireStaffMfa;
    if (['en', 'fa', 'ps'].includes(s.defaultLanguage)) org.settings.defaultLanguage = s.defaultLanguage;
    if (Number.isFinite(Number(s.documentRetentionYears))) org.settings.documentRetentionYears = Number(s.documentRetentionYears);
  }
  await org.save();
  await logActivity(req, 'security', 'Organization', org._id, 'Updated organization settings');
  res.json(org);
}));

module.exports = router;

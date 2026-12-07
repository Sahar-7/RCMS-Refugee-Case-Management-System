const router = require('express').Router();
const {
  User, Client, Case, Session, Task,
} = require('../models');
const { requireAuth, requireStaff, requireRole } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errors');
const { logActivity } = require('../utils/activity');
const { randomCode, strongPassword } = require('../utils/security');
const { httpError } = require('../utils/http');

router.use(requireAuth, requireStaff);

// GET /api/users -> staff of this organization with workload numbers
router.get('/', asyncHandler(async (req, res) => {
  const users = await User.find({ organization: req.orgId, role: { $in: User.STAFF_ROLES } }).sort('name');
  const [clientCounts, caseCounts, overdue, taskCounts] = await Promise.all([
    Client.aggregate([{ $match: { organization: req.orgId, status: 'Active' } }, { $group: { _id: '$assignedTo', n: { $sum: 1 } } }]),
    Case.aggregate([{ $match: { organization: req.orgId, stage: { $ne: 'Resolved' } } }, { $group: { _id: '$assignedTo', n: { $sum: 1 } } }]),
    Case.aggregate([{ $match: { organization: req.orgId, stage: { $ne: 'Resolved' }, dueDate: { $lt: new Date() } } }, { $group: { _id: '$assignedTo', n: { $sum: 1 } } }]),
    Task.aggregate([{ $match: { organization: req.orgId, audience: 'staff', status: 'Open' } }, { $group: { _id: '$assignedTo', n: { $sum: 1 } } }]),
  ]);
  const m = (arr) => Object.fromEntries(arr.map((x) => [String(x._id), x.n]));
  const [cc, kc, oc, tc] = [m(clientCounts), m(caseCounts), m(overdue), m(taskCounts)];
  const isAdmin = req.user.role === 'admin';
  res.json(users.map((u) => {
    const j = u.toJSON();
    if (!isAdmin) { delete j.permissions; delete j.mfa; delete j.lastLogin; }
    return {
      ...j, activeClients: cc[String(u._id)] || 0, openCases: kc[String(u._id)] || 0, overdueCases: oc[String(u._id)] || 0, openTasks: tc[String(u._id)] || 0,
    };
  }));
}));

// Admin only below
router.post('/', requireRole('admin'), asyncHandler(async (req, res) => {
  const {
    name, email, role, languages, title, phone, permissions,
  } = req.body;
  if (!['admin', 'caseworker', 'viewer'].includes(role)) throw httpError(400, 'Invalid role');
  const password = req.body.password && strongPassword(req.body.password) ? req.body.password : `Tmp${randomCode(6)}${Math.floor(Math.random() * 90 + 10)}`;
  const user = await User.create({
    organization: req.orgId, name, email, role, languages, title, phone, permissions, password, mustChangePassword: true,
  });
  await logActivity(req, 'create', 'User', user._id, `Created ${user.role} account for ${user.name}`);
  res.status(201).json({ user, temporaryPassword: req.body.password ? undefined : password });
}));

router.put('/:id', requireRole('admin'), asyncHandler(async (req, res) => {
  const user = await User.findOne({ _id: req.params.id, organization: req.orgId, role: { $in: User.STAFF_ROLES } });
  if (!user) throw httpError(404, 'User not found');
  if (String(user._id) === String(req.user._id) && (req.body.role && req.body.role !== 'admin' || req.body.isActive === false)) {
    throw httpError(400, 'You cannot remove your own admin access.');
  }
  const changes = [];
  ['name', 'title', 'phone', 'languages'].forEach((k) => { if (req.body[k] !== undefined) user[k] = req.body[k]; });
  if (req.body.role && req.body.role !== user.role) {
    if (!['admin', 'caseworker', 'viewer'].includes(req.body.role)) throw httpError(400, 'Invalid role');
    changes.push(`role ${user.role} → ${req.body.role}`);
    user.role = req.body.role;
  }
  if (Array.isArray(req.body.permissions)) { user.permissions = req.body.permissions; changes.push(`permissions: ${req.body.permissions.join(', ') || 'none'}`); }
  if (typeof req.body.isActive === 'boolean' && req.body.isActive !== user.isActive) {
    user.isActive = req.body.isActive;
    changes.push(user.isActive ? 'activated' : 'deactivated');
    if (!user.isActive) await Session.updateMany({ user: user._id, revokedAt: null }, { revokedAt: new Date() });
  }
  await user.save();
  await logActivity(req, changes.length ? 'security' : 'update', 'User', user._id, `Updated ${user.name}${changes.length ? ` (${changes.join('; ')})` : ''}`);
  return res.json(user);
}));

// POST /api/users/:id/reset-password -> temporary password, user must change it at next sign-in
router.post('/:id/reset-password', requireRole('admin'), asyncHandler(async (req, res) => {
  const user = await User.findOne({ _id: req.params.id, organization: req.orgId });
  if (!user) throw httpError(404, 'User not found');
  const temp = `Tmp${randomCode(6)}${Math.floor(Math.random() * 90 + 10)}`;
  user.password = temp;
  user.mustChangePassword = true;
  await user.save();
  await Session.updateMany({ user: user._id, revokedAt: null }, { revokedAt: new Date() });
  await logActivity(req, 'security', 'User', user._id, `Reset password for ${user.name}`);
  res.json({ temporaryPassword: temp });
}));

// Admin can turn off MFA for a staff member who lost their phone and recovery codes
router.post('/:id/reset-mfa', requireRole('admin'), asyncHandler(async (req, res) => {
  const user = await User.findOne({ _id: req.params.id, organization: req.orgId });
  if (!user) throw httpError(404, 'User not found');
  user.mfa = { enabled: false };
  await user.save();
  await logActivity(req, 'security', 'User', user._id, `Reset two-step verification for ${user.name}`);
  res.json({ message: 'Two-step verification was reset' });
}));

module.exports = router;

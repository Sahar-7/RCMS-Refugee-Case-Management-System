const router = require('express').Router();
const { Program, Enrollment, User } = require('../models');
const { requireAuth, requireStaff, requirePermission, requireRole } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errors');
const { logActivity } = require('../utils/activity');
const { myClientIds } = require('../utils/access');
const { str, escapeRegex, pick, httpError } = require('../utils/http');

router.use(requireAuth, requireStaff);
const FIELDS = ['name', 'description', 'category', 'eligibility', 'startDate', 'endDate', 'capacity', 'coordinator',
  'deliveryMethod', 'location', 'schedule', 'status', 'requiresApproval', 'sessions'];
const canManage = requirePermission('programs.manage');

// GET /api/programs?search=&category=&status=
router.get('/', asyncHandler(async (req, res) => {
  const f = { organization: req.orgId };
  const search = str(req.query.search);
  if (search) f.name = new RegExp(escapeRegex(search), 'i');
  ['category', 'status'].forEach((k) => { const v = str(req.query[k]); if (v) f[k] = v; });
  const programs = await Program.find(f).sort('name').populate('coordinator', 'name').lean();
  const stats = await Enrollment.aggregate([
    { $match: { organization: req.orgId, program: { $in: programs.map((p) => p._id) } } },
    { $group: { _id: { program: '$program', status: '$status' }, n: { $sum: 1 } } },
  ]);
  const by = {};
  stats.forEach((s) => { const k = String(s._id.program); by[k] = by[k] || {}; by[k][s._id.status] = s.n; });
  res.json(programs.map((p) => {
    const s = by[String(p._id)] || {};
    const active = (s.Active || 0) + (s.Pending || 0);
    return { ...p, enrollmentCounts: s, enrolled: active, completed: s.Completed || 0, seatsLeft: Math.max(p.capacity - active, 0) };
  }));
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const program = await Program.findOne({ _id: req.params.id, organization: req.orgId }).populate('coordinator', 'name email phone');
  if (!program) return res.status(404).json({ error: 'Program not found' });
  const ids = await myClientIds(req);
  const ef = { organization: req.orgId, program: program._id };
  if (ids) ef.client = { $in: ids }; // caseworkers see only their own clients' enrollments
  const enrollments = await Enrollment.find(ef).populate('client', 'firstName lastName caseNumber primaryLanguage').sort('-enrolledAt');
  return res.json({ program, enrollments });
}));

async function checkCoordinator(req, id) {
  if (id && !(await User.exists({ _id: id, organization: req.orgId, role: { $in: ['admin', 'caseworker'] } }))) {
    throw httpError(400, 'Coordinator is not valid');
  }
}

router.post('/', canManage, asyncHandler(async (req, res) => {
  const body = pick(req.body, FIELDS);
  await checkCoordinator(req, body.coordinator);
  const count = await Program.countDocuments({ organization: req.orgId });
  const code = `${String(body.category || 'PRG').slice(0, 3).toUpperCase()}-${String(count + 101)}`;
  const program = await Program.create({ ...body, organization: req.orgId, programCode: code });
  await logActivity(req, 'create', 'Program', program._id, `Created program "${program.name}"`);
  res.status(201).json(program);
}));

router.put('/:id', canManage, asyncHandler(async (req, res) => {
  const body = pick(req.body, FIELDS);
  await checkCoordinator(req, body.coordinator);
  const program = await Program.findOneAndUpdate({ _id: req.params.id, organization: req.orgId }, body, { returnDocument: 'after', runValidators: true });
  if (!program) return res.status(404).json({ error: 'Program not found' });
  await logActivity(req, 'update', 'Program', program._id, `Updated program "${program.name}"`);
  return res.json(program);
}));

router.delete('/:id', requireRole('admin'), asyncHandler(async (req, res) => {
  const active = await Enrollment.countDocuments({ program: req.params.id, status: { $in: ['Active', 'Pending'] } });
  if (active) return res.status(409).json({ error: `This program has ${active} active enrollments. Pause or complete it instead.` });
  const program = await Program.findOneAndDelete({ _id: req.params.id, organization: req.orgId });
  if (!program) return res.status(404).json({ error: 'Program not found' });
  await Enrollment.deleteMany({ program: program._id });
  await logActivity(req, 'delete', 'Program', program._id, `Deleted program "${program.name}"`);
  return res.json({ message: 'Program deleted' });
}));

module.exports = router;

const router = require('express').Router();
const { Enrollment, Program } = require('../models');
const { requireAuth, requireStaff, canEdit } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errors');
const { logActivity } = require('../utils/activity');
const { notify, clientUserId } = require('../utils/notify');
const { clientScope, assertClientAccess } = require('../utils/access');
const { str, httpError } = require('../utils/http');

router.use(requireAuth, requireStaff);

router.get('/', asyncHandler(async (req, res) => {
  const f = await clientScope(req);
  ['status'].forEach((k) => { const v = str(req.query[k]); if (v) f[k] = v; });
  ['program', 'client'].forEach((k) => { const v = str(req.query[k]); if (v && /^[a-f\d]{24}$/i.test(v)) f[k] = v; });
  res.json(await Enrollment.find(f).sort('-enrolledAt').limit(300)
    .populate('client', 'firstName lastName caseNumber').populate('program', 'name category programCode'));
}));

// POST /api/enrollments { client, program }
router.post('/', canEdit, asyncHandler(async (req, res) => {
  const client = await assertClientAccess(req, req.body.client);
  const program = await Program.findOne({ _id: req.body.program, organization: req.orgId });
  if (!program) throw httpError(404, 'Program not found');
  if (['Completed', 'Paused'].includes(program.status)) throw httpError(409, `This program is ${program.status.toLowerCase()}.`);
  const active = await Enrollment.countDocuments({ program: program._id, status: { $in: ['Active', 'Pending'] } });
  let status = program.requiresApproval ? 'Pending' : 'Active';
  if (active >= program.capacity) status = 'Waitlisted';
  const e = await Enrollment.create({
    organization: req.orgId, client: client._id, program: program._id, status, approvedBy: status === 'Active' ? req.user._id : undefined,
  });
  await logActivity(req, 'create', 'Enrollment', e._id, `Enrolled ${client.caseNumber} in "${program.name}" (${status})`);
  await notify(req.orgId, [await clientUserId(req.orgId, client._id), program.coordinator].filter((id) => id && String(id) !== String(req.user._id)), {
    title: status === 'Waitlisted' ? 'Added to a program waitlist' : 'Program enrollment', message: program.name, category: 'programs', link: '/portal/programs',
  });
  res.status(201).json(e);
}));

async function findEnrollment(req) {
  const e = await Enrollment.findOne({ ...(await clientScope(req)), _id: req.params.id }).populate('program', 'name');
  if (!e) throw httpError(404, 'Enrollment not found');
  return e;
}

// PATCH /api/enrollments/:id { status, progress, notes }
router.patch('/:id', canEdit, asyncHandler(async (req, res) => {
  const e = await findEnrollment(req);
  const prev = e.status;
  if (req.body.status) e.status = req.body.status;
  if (req.body.progress !== undefined) e.progress = Math.max(0, Math.min(100, Number(req.body.progress) || 0));
  if (req.body.notes !== undefined) e.notes = String(req.body.notes).slice(0, 1000);
  if (e.status === 'Active' && prev !== 'Active') e.approvedBy = req.user._id;
  if (e.status === 'Completed' && prev !== 'Completed') { e.completionDate = new Date(); e.progress = 100; }
  await e.save();
  await logActivity(req, 'update', 'Enrollment', e._id, `Enrollment in "${e.program.name}": ${prev} → ${e.status}`);
  if (prev !== e.status) {
    await notify(req.orgId, [await clientUserId(req.orgId, e.client)], {
      title: 'Program status updated', message: `${e.program.name}: ${e.status}`, category: 'programs', link: '/portal/programs',
    });
  }
  return res.json(e);
}));

// POST /api/enrollments/:id/attendance { date, session, present }
router.post('/:id/attendance', canEdit, asyncHandler(async (req, res) => {
  const e = await findEnrollment(req);
  e.attendance.push({ date: req.body.date || new Date(), session: String(req.body.session || 'Session').slice(0, 120), present: !!req.body.present });
  const rate = e.attendance.filter((a) => a.present).length;
  if (e.status === 'Active') e.progress = Math.min(99, Math.round((rate / Math.max(e.attendance.length, 1)) * 100));
  await e.save();
  await logActivity(req, 'update', 'Enrollment', e._id, `Recorded attendance (${req.body.present ? 'present' : 'absent'})`);
  return res.status(201).json(e);
}));

router.delete('/:id', canEdit, asyncHandler(async (req, res) => {
  const e = await findEnrollment(req);
  await e.deleteOne();
  await logActivity(req, 'delete', 'Enrollment', e._id, `Removed enrollment from "${e.program.name}"`);
  return res.json({ message: 'Enrollment removed' });
}));

module.exports = router;

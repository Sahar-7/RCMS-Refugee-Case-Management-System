const router = require('express').Router();
const { Appointment, User, Case } = require('../models');
const { requireAuth, requireStaff, canEdit } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errors');
const { logActivity } = require('../utils/activity');
const { notify, clientUserId } = require('../utils/notify');
const { clientScope, assertClientAccess } = require('../utils/access');
const {
  str, pick, httpError, dateRange,
} = require('../utils/http');

router.use(requireAuth, requireStaff);
const FIELDS = ['client', 'caseworker', 'case', 'title', 'type', 'startsAt', 'durationMin', 'mode', 'location', 'meetingLink', 'interpreterNeeded', 'status', 'internalNotes'];
const scope = (req) => clientScope(req, 'client', [{ caseworker: req.user._id }]);

// Backend double-booking check for the caseworker
async function assertNoClash(orgId, caseworker, startsAt, durationMin, excludeId) {
  const start = new Date(startsAt);
  if (Number.isNaN(start.getTime())) throw httpError(400, 'Invalid date/time');
  const end = new Date(start.getTime() + (durationMin || 60) * 60000);
  const nearby = await Appointment.find({
    organization: orgId, caseworker, _id: { $ne: excludeId }, status: { $in: ['Scheduled', 'Confirmed'] },
    startsAt: { $lt: end, $gte: new Date(start.getTime() - 8 * 3600000) },
  });
  const clash = nearby.find((a) => new Date(a.startsAt.getTime() + a.durationMin * 60000) > start);
  if (clash) throw httpError(409, `This caseworker already has "${clash.title}" at that time.`);
}

async function validate(req, body) {
  if (body.client) await assertClientAccess(req, body.client);
  if (body.caseworker && !(await User.exists({ _id: body.caseworker, organization: req.orgId, role: { $in: ['admin', 'caseworker'] } }))) {
    throw httpError(400, 'Caseworker is not valid');
  }
  if (body.case && !(await Case.exists({ _id: body.case, organization: req.orgId, client: body.client }))) throw httpError(400, 'Case does not belong to this client');
  if (body.mode === 'Virtual' && body.meetingLink && !/^https:\/\//.test(body.meetingLink)) throw httpError(400, 'Meeting link must start with https://');
}

// GET /api/appointments?from=&to=&status=&mine=true&client=&changeRequests=true
router.get('/', asyncHandler(async (req, res) => {
  const f = { ...(await scope(req)), ...dateRange(req, 'startsAt') };
  const status = str(req.query.status);
  if (status) f.status = status;
  const client = str(req.query.client);
  if (client && /^[a-f\d]{24}$/i.test(client)) f.client = client;
  if (str(req.query.mine) === 'true') f.caseworker = req.user._id;
  if (str(req.query.changeRequests) === 'true') f['changeRequest.status'] = 'Pending';
  res.json(await Appointment.find(f).sort('startsAt').limit(300)
    .populate('client', 'firstName lastName caseNumber primaryLanguage').populate('caseworker', 'name').populate('case', 'title'));
}));

router.post('/', canEdit, asyncHandler(async (req, res) => {
  const body = pick(req.body, FIELDS);
  if (!body.caseworker) body.caseworker = req.user._id;
  await validate(req, body);
  await assertNoClash(req.orgId, body.caseworker, body.startsAt, body.durationMin);
  const appt = await Appointment.create({ ...body, organization: req.orgId });
  await logActivity(req, 'create', 'Appointment', appt._id, `Scheduled "${appt.title}"`);
  await notify(req.orgId, [await clientUserId(req.orgId, appt.client), String(appt.caseworker) !== String(req.user._id) ? appt.caseworker : null], {
    title: 'New appointment', message: `${appt.title} – ${appt.startsAt.toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/New_York' })}`,
    category: 'appointments', link: '/portal/appointments',
  });
  return res.status(201).json(appt);
}));

async function findAppt(req) {
  const a = await Appointment.findOne({ ...(await scope(req)), _id: req.params.id });
  if (!a) throw httpError(404, 'Appointment not found');
  return a;
}

router.put('/:id', canEdit, asyncHandler(async (req, res) => {
  const appt = await findAppt(req);
  const body = pick(req.body, FIELDS);
  await validate(req, { ...appt.toObject(), ...body });
  const timeChanged = (body.startsAt && new Date(body.startsAt).getTime() !== appt.startsAt.getTime()) || body.durationMin || body.caseworker;
  if (timeChanged) await assertNoClash(req.orgId, body.caseworker || appt.caseworker, body.startsAt || appt.startsAt, body.durationMin || appt.durationMin, appt._id);
  Object.assign(appt, body);
  await appt.save();
  await logActivity(req, 'update', 'Appointment', appt._id, `Updated "${appt.title}" (${appt.status})`);
  if (timeChanged || body.status === 'Cancelled') {
    await notify(req.orgId, [await clientUserId(req.orgId, appt.client)], {
      title: body.status === 'Cancelled' ? 'Appointment cancelled' : 'Appointment changed', message: appt.title, category: 'appointments', link: '/portal/appointments',
    });
  }
  return res.json(appt);
}));

// PATCH /api/appointments/:id/change-request { decision: 'Approved'|'Declined', startsAt? }
router.patch('/:id/change-request', canEdit, asyncHandler(async (req, res) => {
  const appt = await findAppt(req);
  if (appt.changeRequest?.status !== 'Pending') throw httpError(400, 'There is no pending request');
  const decision = req.body.decision === 'Approved' ? 'Approved' : 'Declined';
  appt.changeRequest.status = decision;
  if (decision === 'Approved') {
    if (appt.changeRequest.type === 'Cancel') appt.status = 'Cancelled';
    else if (req.body.startsAt) {
      await assertNoClash(req.orgId, appt.caseworker, req.body.startsAt, appt.durationMin, appt._id);
      appt.startsAt = new Date(req.body.startsAt);
      appt.status = 'Scheduled';
    }
  }
  await appt.save();
  await logActivity(req, 'update', 'Appointment', appt._id, `${decision} client's ${appt.changeRequest.type.toLowerCase()} request`);
  await notify(req.orgId, [await clientUserId(req.orgId, appt.client)], {
    title: `Your ${appt.changeRequest.type.toLowerCase()} request was ${decision.toLowerCase()}`, message: appt.title, category: 'appointments', link: '/portal/appointments',
  });
  return res.json(appt);
}));

// POST /api/appointments/:id/remind -> in-app reminder to the client
router.post('/:id/remind', canEdit, asyncHandler(async (req, res) => {
  const appt = await findAppt(req);
  const cu = await clientUserId(req.orgId, appt.client);
  if (!cu) throw httpError(400, 'This client does not have a portal account yet');
  await notify(req.orgId, [cu], {
    title: 'Appointment reminder',
    message: `${appt.title} – ${appt.startsAt.toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/New_York' })}`,
    category: 'appointments', link: '/portal/appointments',
  });
  appt.lastReminderAt = new Date();
  await appt.save();
  await logActivity(req, 'update', 'Appointment', appt._id, 'Sent appointment reminder');
  return res.json({ message: 'Reminder sent', lastReminderAt: appt.lastReminderAt });
}));

router.delete('/:id', canEdit, asyncHandler(async (req, res) => {
  const appt = await findAppt(req);
  await appt.deleteOne();
  await logActivity(req, 'delete', 'Appointment', appt._id, `Deleted "${appt.title}"`);
  return res.json({ message: 'Appointment deleted' });
}));

module.exports = router;

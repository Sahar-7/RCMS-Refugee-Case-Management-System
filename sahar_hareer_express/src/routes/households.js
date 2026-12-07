const router = require('express').Router();
const { Household, Client, Appointment, Referral, Enrollment } = require('../models');
const { requireAuth, requireStaff, canEdit } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errors');
const { logActivity } = require('../utils/activity');
const { myClientIds } = require('../utils/access');
const {
  str, escapeRegex, pick, paging, httpError,
} = require('../utils/http');

router.use(requireAuth, requireStaff);
const FIELDS = ['name', 'primaryContact', 'address', 'size', 'housingType', 'monthlyRent', 'arrivalDate', 'assignedTo', 'status'];

// Caseworkers see households that contain at least one of their clients (or that they manage)
async function scope(req) {
  const ids = await myClientIds(req);
  const f = { organization: req.orgId };
  if (ids) {
    const hh = await Client.find({ _id: { $in: ids }, household: { $ne: null } }).distinct('household');
    f.$or = [{ _id: { $in: hh } }, { assignedTo: req.user._id }];
  }
  return f;
}

router.get('/', asyncHandler(async (req, res) => {
  const { page, limit, skip } = paging(req, 12);
  const filter = await scope(req);
  const search = str(req.query.search);
  if (search) filter.name = new RegExp(escapeRegex(search), 'i');
  const [items, total] = await Promise.all([
    Household.find(filter).sort('name').skip(skip).limit(limit).populate('primaryContact', 'firstName lastName').populate('assignedTo', 'name').lean(),
    Household.countDocuments(filter),
  ]);
  const counts = await Client.aggregate([
    { $match: { organization: req.orgId, household: { $in: items.map((h) => h._id) } } },
    { $group: { _id: '$household', members: { $sum: 1 }, names: { $push: { $concat: ['$firstName', ' ', '$lastName'] } } } },
  ]);
  const map = Object.fromEntries(counts.map((c) => [String(c._id), c]));
  res.json({
    items: items.map((h) => ({ ...h, memberCount: map[String(h._id)]?.members || 0, memberNames: map[String(h._id)]?.names || [] })),
    total, page, pages: Math.ceil(total / limit) || 1,
  });
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const household = await Household.findOne({ ...(await scope(req)), _id: req.params.id })
    .populate('primaryContact', 'firstName lastName contact').populate('assignedTo', 'name');
  if (!household) return res.status(404).json({ error: 'Household not found' });
  const ids = await myClientIds(req);
  const allMembers = await Client.find({ organization: req.orgId, household: household._id }).populate('assignedTo', 'name').sort('dateOfBirth');
  // Members outside the caseworker's caseload are shown with limited details only
  const members = allMembers.map((m) => {
    const full = !ids || ids.some((id) => String(id) === String(m._id));
    return full ? { ...m.toJSON(), restricted: false }
      : { _id: m._id, firstName: m.firstName, lastName: m.lastName, relationshipToHead: m.relationshipToHead, restricted: true };
  });
  const visibleIds = allMembers.filter((m) => !ids || ids.some((id) => String(id) === String(m._id))).map((m) => m._id);
  const [appointments, referrals, enrollments] = await Promise.all([
    Appointment.find({ organization: req.orgId, client: { $in: visibleIds } }).sort('-startsAt').limit(10).populate('client', 'firstName lastName'),
    Referral.find({ organization: req.orgId, client: { $in: visibleIds } }).sort('-referralDate').limit(10).populate('client', 'firstName lastName'),
    Enrollment.find({ organization: req.orgId, client: { $in: visibleIds } }).populate('program', 'name category').populate('client', 'firstName lastName'),
  ]);
  return res.json({ household, members, appointments, referrals, enrollments });
}));

router.post('/', canEdit, asyncHandler(async (req, res) => {
  const body = pick(req.body, FIELDS);
  const count = await Household.countDocuments({ organization: req.orgId });
  const household = await Household.create({
    ...body, organization: req.orgId, householdNumber: `HH-${String(count + 1).padStart(4, '0')}`, assignedTo: body.assignedTo || req.user._id,
  });
  // Optionally link existing clients
  if (Array.isArray(req.body.members)) {
    const ids = await myClientIds(req);
    const allowed = req.body.members.filter((m) => !ids || ids.some((id) => String(id) === String(m)));
    await Client.updateMany({ organization: req.orgId, _id: { $in: allowed } }, { household: household._id });
  }
  await logActivity(req, 'create', 'Household', household._id, `Created household ${household.name}`);
  res.status(201).json(household);
}));

router.put('/:id', canEdit, asyncHandler(async (req, res) => {
  const body = pick(req.body, FIELDS);
  if (body.primaryContact && !(await Client.exists({ _id: body.primaryContact, organization: req.orgId, household: req.params.id }))) {
    throw httpError(400, 'Primary contact must be a member of the household');
  }
  const household = await Household.findOneAndUpdate({ ...(await scope(req)), _id: req.params.id }, body, { returnDocument: 'after', runValidators: true });
  if (!household) return res.status(404).json({ error: 'Household not found' });
  await logActivity(req, 'update', 'Household', household._id, `Updated household ${household.name}`);
  return res.json(household);
}));

// Link / unlink a client to this household
router.post('/:id/members', canEdit, asyncHandler(async (req, res) => {
  const household = await Household.findOne({ ...(await scope(req)), _id: req.params.id });
  if (!household) return res.status(404).json({ error: 'Household not found' });
  const ids = await myClientIds(req);
  const clientId = String(req.body.client || '');
  if (ids && !ids.some((id) => String(id) === clientId)) return res.status(404).json({ error: 'Client not found' });
  const client = await Client.findOneAndUpdate(
    { _id: clientId, organization: req.orgId },
    req.body.remove ? { $unset: { household: 1 } } : { household: household._id, relationshipToHead: req.body.relationshipToHead || 'Other relative' },
    { returnDocument: 'after', runValidators: true },
  );
  if (!client) return res.status(404).json({ error: 'Client not found' });
  await logActivity(req, 'update', 'Household', household._id, `${req.body.remove ? 'Removed' : 'Added'} ${client.caseNumber} ${req.body.remove ? 'from' : 'to'} household`);
  return res.json(client);
}));

module.exports = router;

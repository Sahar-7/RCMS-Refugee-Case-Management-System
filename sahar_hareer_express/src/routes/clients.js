const router = require('express').Router();
const {
  Client, Case, Appointment, Note, Enrollment, Document, Referral, Task, Conversation, User,
} = require('../models');
const { requireAuth, requireStaff, canEdit, requireRole } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errors');
const { logActivity } = require('../utils/activity');
const { notify, adminsOf } = require('../utils/notify');
const { myClientIds, assertClientAccess } = require('../utils/access');
const {
  str, escapeRegex, pick, paging, sortParam, httpError,
} = require('../utils/http');

router.use(requireAuth, requireStaff);

const FIELDS = ['firstName', 'lastName', 'dateOfBirth', 'gender', 'countryOfOrigin', 'primaryLanguage', 'needsInterpreter',
  'householdSize', 'household', 'relationshipToHead', 'arrivalDate', 'registrationDate', 'immigrationCategory', 'contact',
  'emergencyContact', 'status', 'vulnerabilities', 'assignedTo', 'consent'];

async function buildFilter(req) {
  const ids = await myClientIds(req);
  const filter = { organization: req.orgId };
  if (ids) filter._id = { $in: ids };
  const search = str(req.query.search);
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ firstName: rx }, { lastName: rx }, { caseNumber: rx }, { countryOfOrigin: rx }];
  }
  const status = str(req.query.status);
  if (status && status !== 'all') filter.status = status;
  else if (!status) filter.status = { $ne: 'Archived' };
  const language = str(req.query.language);
  if (language) filter.primaryLanguage = language;
  const category = str(req.query.category);
  if (category) filter.immigrationCategory = category;
  const assigned = str(req.query.assignedTo);
  if (assigned === 'me') filter.assignedTo = req.user._id;
  else if (assigned && /^[a-f\d]{24}$/i.test(assigned)) filter.assignedTo = assigned;
  const hh = str(req.query.household);
  if (hh && /^[a-f\d]{24}$/i.test(hh)) filter.household = hh;
  return filter;
}

// Make sure assignedTo / household point to records in the same organization
async function validateRefs(req, body) {
  if (body.assignedTo) {
    const ok = await User.exists({ _id: body.assignedTo, organization: req.orgId, role: { $in: ['admin', 'caseworker'] } });
    if (!ok) throw httpError(400, 'Assigned caseworker is not valid');
  }
  if (body.household) {
    const { Household } = require('../models');
    const ok = await Household.exists({ _id: body.household, organization: req.orgId });
    if (!ok) throw httpError(400, 'Household is not valid');
  }
  if (req.user.role === 'caseworker') body.assignedTo = body.assignedTo || req.user._id;
}

// GET /api/clients?search=&status=&language=&category=&assignedTo=&page=&limit=&sort=
router.get('/', asyncHandler(async (req, res) => {
  const { page, limit, skip } = paging(req);
  const sort = sortParam(req, ['lastName', 'caseNumber', 'arrivalDate', 'householdSize', 'createdAt', 'registrationDate'], '-createdAt');
  const filter = await buildFilter(req);
  const [items, total] = await Promise.all([
    Client.find(filter).sort(sort).skip(skip).limit(limit).populate('assignedTo', 'name').populate('household', 'name householdNumber'),
    Client.countDocuments(filter),
  ]);
  res.json({ items, total, page, pages: Math.ceil(total / limit) || 1 });
}));

// GET /api/clients/export -> CSV (only the clients this user may see)
router.get('/export', requireRole('admin', 'caseworker'), asyncHandler(async (req, res) => {
  const clients = await Client.find(await buildFilter(req)).sort('caseNumber').populate('assignedTo', 'name').populate('household', 'name');
  const cols = ['Client ID', 'First Name', 'Last Name', 'Date of Birth', 'Gender', 'Country of Origin', 'Language', 'Interpreter',
    'Household', 'Relationship', 'Arrival Date', 'Category', 'Status', 'Caseworker', 'City'];
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""').replace(/^[=+\-@]/, "'$&")}"`; // also blocks CSV formula injection
  const d = (v) => (v ? new Date(v).toISOString().slice(0, 10) : '');
  const rows = clients.map((c) => [c.caseNumber, c.firstName, c.lastName, d(c.dateOfBirth), c.gender, c.countryOfOrigin,
    c.primaryLanguage, c.needsInterpreter ? 'Yes' : 'No', c.household?.name, c.relationshipToHead, d(c.arrivalDate),
    c.immigrationCategory, c.status, c.assignedTo?.name, c.contact?.city].map(esc).join(','));
  await logActivity(req, 'export', 'Client', null, `Exported ${clients.length} client records (CSV)`);
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="rcms-clients.csv"');
  res.send([cols.map(esc).join(','), ...rows].join('\n'));
}));

// GET /api/clients/:id -> full profile with related history
router.get('/:id', asyncHandler(async (req, res) => {
  await assertClientAccess(req, req.params.id);
  const client = await Client.findById(req.params.id).populate('assignedTo', 'name email phone').populate('household');
  const orgId = req.orgId;
  const [cases, appointments, enrollments, documents, referrals, tasks, conversations, householdMembers] = await Promise.all([
    Case.find({ organization: orgId, client: client._id }).sort('-openedAt').populate('assignedTo', 'name'),
    Appointment.find({ organization: orgId, client: client._id }).sort('-startsAt').populate('caseworker', 'name'),
    Enrollment.find({ organization: orgId, client: client._id }).populate('program', 'name category programCode'),
    Document.find({ organization: orgId, client: client._id }).sort('-updatedAt').select('-versions.file'),
    Referral.find({ organization: orgId, client: client._id }).sort('-referralDate'),
    Task.find({ organization: orgId, client: client._id }).sort('dueDate'),
    req.user.role === 'viewer' ? [] : Conversation.find({ organization: orgId, client: client._id }).populate('staff', 'name'),
    client.household ? Client.find({ organization: orgId, household: client.household._id, _id: { $ne: client._id } })
      .select('firstName lastName relationshipToHead dateOfBirth caseNumber') : [],
  ]);
  const portalUser = await User.findOne({ organization: orgId, role: 'client', client: client._id }).select('email isActive lastLogin');
  await logActivity(req, 'view', 'Client', client._id, `Viewed profile of ${client.caseNumber}`);
  res.json({
    client, cases, appointments, enrollments, documents, referrals, tasks, conversations, householdMembers, portalUser,
  });
}));

router.post('/', canEdit, asyncHandler(async (req, res) => {
  const body = pick(req.body, FIELDS);
  await validateRefs(req, body);
  if (!body.assignedTo) body.assignedTo = req.user._id;
  const client = await Client.create({ ...body, organization: req.orgId });
  await logActivity(req, 'create', 'Client', client._id, `Registered client ${client.caseNumber}`);
  await notify(req.orgId, [...(await adminsOf(req.orgId)), client.assignedTo].filter((id) => String(id) !== String(req.user._id)), {
    title: 'New client registered', message: `${client.fullName} (${client.caseNumber})`, category: 'clients', link: `/clients/${client._id}`,
  });
  res.status(201).json(client);
}));

router.put('/:id', canEdit, asyncHandler(async (req, res) => {
  await assertClientAccess(req, req.params.id);
  const body = pick(req.body, FIELDS);
  await validateRefs(req, body);
  if (req.user.role !== 'admin') delete body.assignedTo; // only admins reassign clients
  const client = await Client.findOneAndUpdate({ _id: req.params.id, organization: req.orgId }, body, { returnDocument: 'after', runValidators: true });
  await logActivity(req, 'update', 'Client', client._id, `Updated client ${client.caseNumber}`);
  return res.json(client);
}));

// Archive is the normal way to close a record; hard delete is admin-only
router.patch('/:id/archive', canEdit, asyncHandler(async (req, res) => {
  await assertClientAccess(req, req.params.id);
  const client = await Client.findOneAndUpdate({ _id: req.params.id, organization: req.orgId }, { status: 'Archived' }, { returnDocument: 'after' });
  await User.updateMany({ organization: req.orgId, role: 'client', client: client._id }, { isActive: false });
  await logActivity(req, 'update', 'Client', client._id, `Archived client ${client.caseNumber}`);
  res.json(client);
}));

router.delete('/:id', requireRole('admin'), asyncHandler(async (req, res) => {
  const client = await Client.findOneAndDelete({ _id: req.params.id, organization: req.orgId });
  if (!client) return res.status(404).json({ error: 'Client not found' });
  const caseIds = await Case.find({ client: client._id }).distinct('_id');
  const { DocumentFile, Message } = require('../models');
  const docs = await Document.find({ client: client._id }).select('versions.file');
  const convIds = await Conversation.find({ client: client._id }).distinct('_id');
  await Promise.all([
    Case.deleteMany({ client: client._id }),
    Note.deleteMany({ case: { $in: caseIds } }),
    Appointment.deleteMany({ client: client._id }),
    Enrollment.deleteMany({ client: client._id }),
    Task.deleteMany({ client: client._id }),
    Referral.deleteMany({ client: client._id }),
    Document.deleteMany({ client: client._id }),
    DocumentFile.deleteMany({ _id: { $in: docs.flatMap((d) => d.versions.map((v) => v.file)) } }),
    Message.deleteMany({ conversation: { $in: convIds } }),
    Conversation.deleteMany({ client: client._id }),
    User.deleteMany({ organization: req.orgId, role: 'client', client: client._id }),
  ]);
  await logActivity(req, 'delete', 'Client', client._id, `Permanently deleted client ${client.caseNumber} and all related records`);
  return res.json({ message: 'Client deleted', id: client._id });
}));

// POST /api/clients/:id/portal-access -> create or reset the client's portal login (admin/caseworker)
router.post('/:id/portal-access', canEdit, asyncHandler(async (req, res) => {
  const client = await assertClientAccess(req, req.params.id);
  const { strongPassword, randomCode } = require('../utils/security');
  const email = String(req.body.email || client.contact?.email || '').toLowerCase().trim();
  if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ error: 'A valid email is required for portal access.' });
  const tempPassword = `Rc${randomCode(6)}${Math.floor(Math.random() * 90 + 10)}`;
  if (!strongPassword(tempPassword)) throw httpError(500, 'Could not create password');
  let user = await User.findOne({ organization: req.orgId, role: 'client', client: client._id });
  if (user) {
    user.password = tempPassword;
    user.mustChangePassword = true;
    user.isActive = true;
  } else {
    if (await User.exists({ email })) return res.status(409).json({ error: 'That email is already used by another account.' });
    user = new User({
      organization: req.orgId, name: client.fullName, email, password: tempPassword, role: 'client', client: client._id, mustChangePassword: true,
      preferredLanguage: { Dari: 'fa', Farsi: 'fa', Pashto: 'ps' }[client.primaryLanguage] || 'en',
    });
  }
  await user.save();
  await logActivity(req, 'security', 'User', user._id, `Issued portal access for ${client.caseNumber}`);
  res.json({ email: user.email, temporaryPassword: tempPassword, message: 'Share this temporary password with the client in person. They must change it at first sign-in.' });
}));

module.exports = router;

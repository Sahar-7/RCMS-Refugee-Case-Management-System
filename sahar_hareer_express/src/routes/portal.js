// Refugee self-service portal API.
// The client's identity ALWAYS comes from the validated session (req.user.client),
// never from an id sent by the browser. Internal notes, staff-only fields and
// organizational analytics are never returned here.
const router = require('express').Router();
const {
  Client, Case, Enrollment, Task, Appointment, Document, Conversation, Message, Notification, Organization, User, Referral,
} = require('../models');
const { requireAuth, requireClient } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errors');
const { logActivity } = require('../utils/activity');
const { notify } = require('../utils/notify');
const { single, storeFile, sendFile } = require('../utils/upload');
const { httpError } = require('../utils/http');
const { postMessage } = require('./conversations');

router.use(requireAuth, requireClient);

// Resolve the signed-in client's own record
router.use(asyncHandler(async (req, res, next) => {
  const client = await Client.findOne({ _id: req.user.client, organization: req.orgId }).populate('assignedTo', 'name email phone title languages');
  if (!client || client.status === 'Archived') throw httpError(403, 'Your account is not linked to an active client record.');
  req.client = client;
  req.mine = { organization: req.orgId, client: client._id };
  next();
}));

const CASE_FIELDS = 'title type stage priority openedAt dueDate followUpDate resolvedAt statusHistory.to statusHistory.at clientUpdates createdAt';
const APPT_FIELDS = '-internalNotes';
const caseworkerCard = (c) => (c.assignedTo ? {
  name: c.assignedTo.name, email: c.assignedTo.email, phone: c.assignedTo.phone, title: c.assignedTo.title, languages: c.assignedTo.languages,
} : null);

// GET /api/portal/dashboard
router.get('/dashboard', asyncHandler(async (req, res) => {
  const now = new Date();
  const [org, cases, enrollments, tasks, appointments, docs, unread, notifications] = await Promise.all([
    Organization.findById(req.orgId).select('name phone email officeHours emergencyInstructions'),
    Case.find(req.mine).select(CASE_FIELDS).sort('-updatedAt'),
    Enrollment.find({ ...req.mine, status: { $in: ['Active', 'Pending', 'Waitlisted'] } }).populate('program', 'name category schedule'),
    Task.find({ ...req.mine, audience: 'client', status: 'Open' }).sort('dueDate').select('title dueDate priority status'),
    Appointment.find({ ...req.mine, startsAt: { $gte: now }, status: { $in: ['Scheduled', 'Confirmed'] } }).sort('startsAt').limit(3).select(APPT_FIELDS).populate('caseworker', 'name'),
    Document.find({ ...req.mine, status: { $in: ['Requested', 'Resubmission Required', 'Rejected'] } }).select('title status dueDate'),
    Conversation.aggregate([{ $match: { organization: req.orgId, clientUser: req.user._id } }, { $group: { _id: null, n: { $sum: '$unreadForClient' } } }]),
    Notification.countDocuments({ recipient: req.user._id, readAt: null }),
  ]);
  const updates = cases.flatMap((c) => c.clientUpdates.map((u) => ({ caseType: c.type, message: u.message, byName: u.byName, at: u.at })))
    .sort((a, b) => b.at - a.at).slice(0, 4);

  // "What do I need to do next?" in priority order
  const nextSteps = [];
  docs.forEach((d) => nextSteps.push({ kind: 'document', id: d._id, title: d.title, status: d.status, dueDate: d.dueDate }));
  tasks.forEach((t) => nextSteps.push({ kind: 'task', id: t._id, title: t.title, dueDate: t.dueDate, overdue: !!(t.dueDate && t.dueDate < now) }));
  if (appointments[0]) nextSteps.push({ kind: 'appointment', id: appointments[0]._id, title: appointments[0].title, dueDate: appointments[0].startsAt });

  res.json({
    client: { firstName: req.client.firstName, lastName: req.client.lastName, caseNumber: req.client.caseNumber, preferredLanguage: req.user.preferredLanguage },
    caseworker: caseworkerCard(req.client),
    organization: org,
    counts: {
      activeCases: cases.filter((c) => c.stage !== 'Resolved').length, programs: enrollments.length, tasks: tasks.length,
      appointments: appointments.length, documents: docs.length, unreadMessages: unread[0]?.n || 0, notifications,
    },
    cases: cases.filter((c) => c.stage !== 'Resolved').map((c) => ({ _id: c._id, title: c.title, type: c.type, stage: c.stage })),
    nextSteps: nextSteps.slice(0, 5),
    upcomingAppointments: appointments,
    programs: enrollments,
    recentUpdates: updates,
  });
}));

// GET /api/portal/my-case
router.get('/my-case', asyncHandler(async (req, res) => {
  const [cases, tasks, referrals] = await Promise.all([
    Case.find(req.mine).select(CASE_FIELDS).sort('-openedAt'),
    Task.find({ ...req.mine, audience: 'client' }).select('title dueDate status case').sort('dueDate'),
    Referral.find({ ...req.mine, sharedWithClient: true }).select('category providerName providerContact status referralDate followUpDate'),
  ]);
  res.json({
    caseworker: caseworkerCard(req.client),
    cases: cases.map((c) => ({
      _id: c._id, title: c.title, type: c.type, stage: c.stage, openedAt: c.openedAt, dueDate: c.dueDate, followUpDate: c.followUpDate, resolvedAt: c.resolvedAt,
      timeline: c.statusHistory.map((h) => ({ stage: h.to, at: h.at })),
      updates: [...c.clientUpdates].sort((a, b) => b.at - a.at).map((u) => ({ message: u.message, byName: u.byName, at: u.at })),
      requirements: tasks.filter((t) => String(t.case) === String(c._id)),
    })),
    otherTasks: tasks.filter((t) => !t.case),
    referrals,
  });
}));

// GET /api/portal/my-programs
router.get('/my-programs', asyncHandler(async (req, res) => {
  const enrollments = await Enrollment.find(req.mine).select('-notes').sort('-enrolledAt')
    .populate({ path: 'program', select: 'name description category schedule location deliveryMethod startDate endDate sessions coordinator status', populate: { path: 'coordinator', select: 'name email phone' } });
  const tasks = await Task.find({ ...req.mine, audience: 'client', program: { $in: enrollments.map((e) => e.program?._id) } }).select('title dueDate status program');
  const now = new Date();
  res.json(enrollments.map((e) => ({
    _id: e._id, status: e.status, enrolledAt: e.enrolledAt, completionDate: e.completionDate, progress: e.progress, attendanceRate: e.attendanceRate,
    program: e.program, upcomingSessions: (e.program?.sessions || []).filter((s) => s.date >= now).sort((a, b) => a.date - b.date).slice(0, 3),
    tasks: tasks.filter((t) => String(t.program) === String(e.program?._id)),
  })));
}));

// ---------- Tasks ----------
router.get('/my-tasks', asyncHandler(async (req, res) => {
  res.json(await Task.find({ ...req.mine, audience: 'client', status: { $ne: 'Cancelled' } }).select('-createdBy -completedBy').sort({ status: 1, dueDate: 1 })
    .populate('program', 'name').populate('case', 'type'));
}));

// PATCH /api/portal/my-tasks/:id/complete { note }
router.patch('/my-tasks/:id/complete', asyncHandler(async (req, res) => {
  const t = await Task.findOne({ ...req.mine, audience: 'client', _id: req.params.id });
  if (!t) throw httpError(404, 'Task not found');
  if (t.status !== 'Open') throw httpError(400, 'This task is already done.');
  t.status = t.requiresVerification ? 'Submitted' : 'Completed';
  t.clientNote = String(req.body.note || '').slice(0, 1000);
  if (t.status === 'Completed') { t.completedAt = new Date(); t.completedBy = req.user._id; }
  await t.save();
  await logActivity(req, 'update', 'Task', t._id, `Client marked task "${t.title}" as done`);
  await notify(req.orgId, [t.createdBy, req.client.assignedTo?._id], {
    title: t.status === 'Submitted' ? 'Task submitted for review' : 'Client completed a task', message: `${req.client.fullName}: ${t.title}`, category: 'tasks', link: '/tasks',
  });
  res.json(t);
}));

// ---------- Appointments ----------
router.get('/my-appointments', asyncHandler(async (req, res) => {
  res.json(await Appointment.find(req.mine).select(APPT_FIELDS).sort('-startsAt').populate('caseworker', 'name'));
}));

// POST /api/portal/my-appointments/:id/request { type: 'Reschedule'|'Cancel', reason, preferredTime }
router.post('/my-appointments/:id/request', asyncHandler(async (req, res) => {
  const a = await Appointment.findOne({ ...req.mine, _id: req.params.id });
  if (!a) throw httpError(404, 'Appointment not found');
  if (!['Scheduled', 'Confirmed'].includes(a.status) || a.startsAt < new Date()) throw httpError(400, 'This appointment can no longer be changed.');
  const type = req.body.type === 'Cancel' ? 'Cancel' : 'Reschedule';
  a.changeRequest = {
    type, reason: String(req.body.reason || '').slice(0, 500), preferredTime: String(req.body.preferredTime || '').slice(0, 120), status: 'Pending', requestedAt: new Date(),
  };
  await a.save();
  await logActivity(req, 'update', 'Appointment', a._id, `Client requested to ${type.toLowerCase()} "${a.title}"`);
  await notify(req.orgId, [a.caseworker], {
    title: `${type} request from a client`, message: `${req.client.fullName}: ${a.title}`, category: 'appointments', link: '/appointments',
  });
  res.json(a);
}));

// PATCH /api/portal/my-appointments/:id/confirm
router.patch('/my-appointments/:id/confirm', asyncHandler(async (req, res) => {
  const a = await Appointment.findOne({ ...req.mine, _id: req.params.id, status: 'Scheduled' });
  if (!a) throw httpError(404, 'Appointment not found');
  a.status = 'Confirmed';
  await a.save();
  await notify(req.orgId, [a.caseworker], { title: 'Client confirmed an appointment', message: `${req.client.fullName}: ${a.title}`, category: 'appointments', link: '/appointments' });
  res.json(a);
}));

// ---------- Documents ----------
router.get('/my-documents', asyncHandler(async (req, res) => {
  res.json(await Document.find(req.mine).select('title documentType instructions status dueDate requestedAt reviewNote reviewedAt expirationDate versions.filename versions.uploadedAt versions.size createdAt')
    .sort('-updatedAt'));
}));

// POST /api/portal/my-documents/:id/upload (multipart "file") -> answer a request or resubmit
router.post('/my-documents/:id/upload', single('file'), asyncHandler(async (req, res) => {
  const doc = await Document.findOne({ ...req.mine, _id: req.params.id });
  if (!doc) throw httpError(404, 'Document not found');
  if (doc.status === 'Approved') throw httpError(400, 'This document was already approved.');
  const version = await storeFile(req.orgId, req.file);
  doc.versions.push({ ...version, uploadedBy: req.user._id });
  doc.status = 'Submitted';
  await doc.save();
  await logActivity(req, 'create', 'Document', doc._id, `Client uploaded "${doc.title}" (version ${doc.versions.length})`);
  await notify(req.orgId, [doc.requestedBy, req.client.assignedTo?._id], {
    title: 'New document submitted', message: `${req.client.fullName}: ${doc.title}`, category: 'documents', link: '/documents',
  });
  res.status(201).json({ _id: doc._id, status: doc.status, versions: doc.versions.length });
}));

// POST /api/portal/my-documents (multipart "file", title, documentType) -> share a document that was not requested
router.post('/my-documents', single('file'), asyncHandler(async (req, res) => {
  const version = await storeFile(req.orgId, req.file);
  const doc = await Document.create({
    ...req.mine, title: String(req.body.title || version.filename).slice(0, 160), documentType: req.body.documentType || 'Other',
    status: 'Submitted', versions: [{ ...version, uploadedBy: req.user._id }],
  });
  await logActivity(req, 'create', 'Document', doc._id, `Client shared a new document "${doc.title}"`);
  await notify(req.orgId, [req.client.assignedTo?._id], { title: 'New document submitted', message: `${req.client.fullName}: ${doc.title}`, category: 'documents', link: '/documents' });
  res.status(201).json({ _id: doc._id, status: doc.status });
}));

router.get('/my-documents/:id/download', asyncHandler(async (req, res) => {
  const doc = await Document.findOne({ ...req.mine, _id: req.params.id });
  if (!doc || !doc.versions.length) throw httpError(404, 'Document not found');
  await sendFile(res, doc.versions[doc.versions.length - 1], req.orgId);
}));

// ---------- Messages with my caseworker ----------
const myConvFilter = (req) => ({ organization: req.orgId, clientUser: req.user._id, client: req.client._id });

router.get('/my-conversations', asyncHandler(async (req, res) => {
  res.json(await Conversation.find(myConvFilter(req)).sort('-lastMessageAt').populate('staff', 'name title')
    .select('subject status lastMessageAt lastMessagePreview unreadForClient staff'));
}));

router.post('/my-conversations', asyncHandler(async (req, res) => {
  if (!req.client.assignedTo) throw httpError(400, 'You do not have an assigned caseworker yet. Please call the office.');
  const conv = await Conversation.create({
    organization: req.orgId, client: req.client._id, clientUser: req.user._id, staff: req.client.assignedTo._id, subject: String(req.body.subject || 'Question').slice(0, 160),
  });
  await postMessage(req, conv, req.body.body, 'client');
  res.status(201).json(conv);
}));

async function myConv(req) {
  const conv = await Conversation.findOne({ ...myConvFilter(req), _id: req.params.id }).populate('staff', 'name title');
  if (!conv) throw httpError(404, 'Conversation not found');
  return conv;
}

router.get('/my-conversations/:id/messages', asyncHandler(async (req, res) => {
  const conv = await myConv(req);
  const messages = await Message.find({ conversation: conv._id }).sort('createdAt').limit(500).populate('sender', 'name role');
  await Message.updateMany({ conversation: conv._id, senderRole: 'staff', readAt: null }, { readAt: new Date() });
  if (conv.unreadForClient) { conv.unreadForClient = 0; await conv.save(); }
  res.json({ conversation: { _id: conv._id, subject: conv.subject, status: conv.status, staff: conv.staff }, messages });
}));

router.post('/my-conversations/:id/messages', asyncHandler(async (req, res) => {
  const conv = await myConv(req);
  const msg = await postMessage(req, conv, req.body.body, 'client');
  await msg.populate('sender', 'name role');
  res.status(201).json(msg);
}));

// ---------- Profile ----------
router.get('/my-profile', asyncHandler(async (req, res) => {
  const c = req.client;
  const org = await Organization.findById(req.orgId).select('name privacyNotice phone email officeHours emergencyInstructions');
  res.json({
    profile: {
      firstName: c.firstName, lastName: c.lastName, caseNumber: c.caseNumber, dateOfBirth: c.dateOfBirth, primaryLanguage: c.primaryLanguage,
      contact: c.contact, emergencyContact: c.emergencyContact, consent: c.consent,
    },
    account: { email: req.user.email, preferredLanguage: req.user.preferredLanguage, notificationPrefs: req.user.notificationPrefs },
    caseworker: caseworkerCard(c),
    organization: org,
  });
}));

// PUT /api/portal/my-profile -> only contact details, emergency contact, consent and language
router.put('/my-profile', asyncHandler(async (req, res) => {
  const c = req.client;
  const b = req.body || {};
  if (b.contact && typeof b.contact === 'object') {
    ['phone', 'email', 'address', 'city', 'state'].forEach((k) => { if (typeof b.contact[k] === 'string') c.contact[k] = b.contact[k].slice(0, 200); });
  }
  if (b.emergencyContact && typeof b.emergencyContact === 'object') {
    ['name', 'relationship', 'phone'].forEach((k) => { if (typeof b.emergencyContact[k] === 'string') c.emergencyContact[k] = b.emergencyContact[k].slice(0, 120); });
  }
  if (b.consent && typeof b.consent === 'object') {
    ['privacyNoticeAccepted', 'dataSharingConsent', 'aiProcessingConsent'].forEach((k) => { if (typeof b.consent[k] === 'boolean') c.consent[k] = b.consent[k]; });
    c.consent.consentDate = new Date();
  }
  await c.save();
  if (['en', 'fa', 'ps'].includes(b.preferredLanguage)) await User.updateOne({ _id: req.user._id }, { preferredLanguage: b.preferredLanguage });
  await logActivity(req, 'update', 'Client', c._id, 'Client updated their own profile');
  if (b.contact) {
    await notify(req.orgId, [c.assignedTo?._id], { title: 'Client updated contact details', message: c.fullName, category: 'clients', link: `/clients/${c._id}` });
  }
  res.json({ message: 'Saved' });
}));

module.exports = router;

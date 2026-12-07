const router = require('express').Router();
const { Case, Note, User } = require('../models');
const { requireAuth, requireStaff, canEdit, requireRole } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errors');
const { logActivity } = require('../utils/activity');
const { summarizeCase, draftClientMessage } = require('../utils/ai');
const { notify, adminsOf, clientUserId } = require('../utils/notify');
const { clientScope, assertClientAccess } = require('../utils/access');
const {
  str, escapeRegex, pick, httpError, sortParam,
} = require('../utils/http');

router.use(requireAuth, requireStaff);

const FIELDS = ['title', 'type', 'priority', 'stage', 'description', 'dueDate', 'followUpDate', 'tasks', 'assignedTo', 'client'];
const scope = (req) => clientScope(req, 'client', [{ assignedTo: req.user._id }]);

async function findCase(req, id) {
  const c = await Case.findOne({ ...(await scope(req)), _id: id });
  if (!c) throw httpError(404, 'Case not found');
  return c;
}

async function checkAssignee(req, userId) {
  if (!userId) return;
  if (!(await User.exists({ _id: userId, organization: req.orgId, role: { $in: ['admin', 'caseworker'] }, isActive: true }))) {
    throw httpError(400, 'Assigned caseworker is not valid');
  }
}

function recordStage(c, from, to, user) {
  if (from === to) return;
  c.statusHistory.push({ from, to, by: user._id, byName: user.name, at: new Date() });
}

// GET /api/cases?stage=&type=&priority=&assignedTo=me&overdue=true&escalated=true&search=&client=
router.get('/', asyncHandler(async (req, res) => {
  const f = await scope(req);
  const and = [];
  ['stage', 'type', 'priority'].forEach((k) => { const v = str(req.query[k]); if (v) f[k] = v; });
  const client = str(req.query.client);
  if (client && /^[a-f\d]{24}$/i.test(client)) f.client = client;
  const assigned = str(req.query.assignedTo);
  if (assigned === 'me') f.assignedTo = req.user._id;
  else if (assigned && /^[a-f\d]{24}$/i.test(assigned)) f.assignedTo = assigned;
  if (str(req.query.overdue) === 'true') { f.dueDate = { $lt: new Date() }; f.stage = { $ne: 'Resolved' }; }
  if (str(req.query.escalated) === 'true') f['escalation.isEscalated'] = true;
  const search = str(req.query.search);
  if (search) and.push({ title: new RegExp(escapeRegex(search), 'i') });
  if (and.length) f.$and = and;
  const cases = await Case.find(f)
    .sort(sortParam(req, ['updatedAt', 'dueDate', 'openedAt', 'priority'], '-updatedAt'))
    .limit(500)
    .select('-aiSummary -clientUpdates')
    .populate('client', 'firstName lastName caseNumber primaryLanguage needsInterpreter')
    .populate('assignedTo', 'name');
  res.json(cases);
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const c = await findCase(req, req.params.id);
  await c.populate([{ path: 'client' }, { path: 'assignedTo', select: 'name email' }]);
  const notes = await Note.find({ organization: req.orgId, case: c._id }).sort('-createdAt').populate('author', 'name role');
  return res.json({ case: c, notes });
}));

router.post('/', canEdit, asyncHandler(async (req, res) => {
  const body = pick(req.body, FIELDS);
  const client = await assertClientAccess(req, body.client);
  await checkAssignee(req, body.assignedTo);
  const c = new Case({ ...body, organization: req.orgId, assignedTo: body.assignedTo || client.assignedTo || req.user._id });
  c.statusHistory.push({ from: null, to: c.stage, by: req.user._id, byName: req.user.name });
  await c.save();
  await logActivity(req, 'create', 'Case', c._id, `Opened ${c.type} case "${c.title}"`);
  await notify(req.orgId, [c.assignedTo].filter((id) => String(id) !== String(req.user._id)), {
    title: 'New case assigned to you', message: c.title, category: 'cases', link: `/cases/${c._id}`,
  });
  res.status(201).json(c);
}));

router.put('/:id', canEdit, asyncHandler(async (req, res) => {
  const c = await findCase(req, req.params.id);
  const body = pick(req.body, FIELDS);
  if (body.client && String(body.client) !== String(c.client)) await assertClientAccess(req, body.client);
  if (body.assignedTo && String(body.assignedTo) !== String(c.assignedTo)) {
    await checkAssignee(req, body.assignedTo);
    await notify(req.orgId, [body.assignedTo], { title: 'Case reassigned to you', message: c.title, category: 'cases', link: `/cases/${c._id}` });
  }
  const from = c.stage;
  Object.assign(c, body);
  recordStage(c, from, c.stage, req.user);
  await c.save();
  await logActivity(req, 'update', 'Case', c._id, `Updated case "${c.title}"`);
  return res.json(c);
}));

// PATCH /api/cases/:id/stage { stage } (kanban drag & drop)
router.patch('/:id/stage', canEdit, asyncHandler(async (req, res) => {
  const c = await findCase(req, req.params.id);
  const from = c.stage;
  if (!Case.STAGES.includes(req.body.stage)) throw httpError(400, 'Invalid stage');
  c.stage = req.body.stage;
  recordStage(c, from, c.stage, req.user);
  await c.save();
  await logActivity(req, 'update', 'Case', c._id, `Moved "${c.title}" from ${from} to ${c.stage}`);
  const cu = await clientUserId(req.orgId, c.client);
  await notify(req.orgId, [cu], { title: 'Your case was updated', message: `${c.type} support`, category: 'cases', link: '/portal/case' });
  return res.json(c);
}));

// PATCH /api/cases/:id/tasks/:taskId { done }
router.patch('/:id/tasks/:taskId', canEdit, asyncHandler(async (req, res) => {
  const c = await findCase(req, req.params.id);
  const task = c.tasks.id(req.params.taskId);
  if (!task) return res.status(404).json({ error: 'Checklist item not found' });
  task.done = !!req.body.done;
  await c.save();
  await logActivity(req, 'update', 'Case', c._id, `${task.done ? 'Completed' : 'Reopened'} checklist item "${task.title}"`);
  return res.json(c);
}));

// PATCH /api/cases/:id/escalate { escalate: true|false, reason }
router.patch('/:id/escalate', canEdit, asyncHandler(async (req, res) => {
  const c = await findCase(req, req.params.id);
  const on = req.body.escalate !== false;
  c.escalation = on
    ? { isEscalated: true, reason: String(req.body.reason || '').slice(0, 500), at: new Date(), by: req.user._id }
    : { isEscalated: false };
  if (on && c.priority !== 'Urgent') c.priority = 'Urgent';
  await c.save();
  await logActivity(req, 'update', 'Case', c._id, `${on ? 'Escalated' : 'De-escalated'} case "${c.title}"`);
  if (on) {
    await notify(req.orgId, (await adminsOf(req.orgId)).filter((id) => String(id) !== String(req.user._id)), {
      title: 'Case escalated', message: `${c.title}: ${c.escalation.reason || 'no reason given'}`, category: 'cases', link: `/cases/${c._id}`,
    });
  }
  return res.json(c);
}));

// POST /api/cases/:id/updates { message }  -> plain-language update the client can see
router.post('/:id/updates', canEdit, asyncHandler(async (req, res) => {
  const c = await findCase(req, req.params.id);
  const message = String(req.body.message || '').trim();
  if (!message) throw httpError(400, 'Message is required');
  c.clientUpdates.push({ message: message.slice(0, 1000), by: req.user._id, byName: req.user.name });
  await c.save();
  await logActivity(req, 'update', 'Case', c._id, 'Shared an update with the client');
  const cu = await clientUserId(req.orgId, c.client);
  await notify(req.orgId, [cu], { title: 'New update on your case', message: message.slice(0, 120), category: 'cases', link: '/portal/case' });
  return res.status(201).json(c.clientUpdates);
}));

router.delete('/:id', requireRole('admin'), asyncHandler(async (req, res) => {
  const c = await Case.findOneAndDelete({ _id: req.params.id, organization: req.orgId });
  if (!c) return res.status(404).json({ error: 'Case not found' });
  await Note.deleteMany({ case: c._id });
  await logActivity(req, 'delete', 'Case', c._id, `Deleted case "${c.title}"`);
  return res.json({ message: 'Case deleted', id: c._id });
}));

// POST /api/cases/:id/summary  -> AI summary (assistive only)
router.post('/:id/summary', canEdit, asyncHandler(async (req, res) => {
  const c = await findCase(req, req.params.id);
  await c.populate('client');
  const notes = await Note.find({ case: c._id }).sort('createdAt');
  const result = await summarizeCase(req, c, notes);
  c.aiSummary = { text: result.text, source: result.source, generatedAt: new Date() };
  await c.save();
  await logActivity(req, 'ai', 'Case', c._id, `Generated AI summary (${result.source})`);
  return res.json(c.aiSummary);
}));

// POST /api/cases/:id/draft-message { purpose } -> AI draft of a routine client message (not sent)
router.post('/:id/draft-message', canEdit, asyncHandler(async (req, res) => {
  const c = await findCase(req, req.params.id);
  await c.populate('client');
  const result = await draftClientMessage(req, c, String(req.body.purpose || 'general update').slice(0, 200));
  await logActivity(req, 'ai', 'Case', c._id, `Drafted client message (${result.source})`);
  return res.json(result);
}));

// ---------- Internal notes (never shown to clients) ----------
router.post('/:id/notes', canEdit, asyncHandler(async (req, res) => {
  const c = await findCase(req, req.params.id);
  const note = await Note.create({
    organization: req.orgId, case: c._id, author: req.user._id, body: req.body.body, category: req.body.category,
  });
  await note.populate('author', 'name role');
  await logActivity(req, 'create', 'Note', note._id, `Added internal note to "${c.title}"`);
  return res.status(201).json(note);
}));

router.delete('/:id/notes/:noteId', canEdit, asyncHandler(async (req, res) => {
  await findCase(req, req.params.id);
  const note = await Note.findOne({ _id: req.params.noteId, case: req.params.id, organization: req.orgId });
  if (!note) return res.status(404).json({ error: 'Note not found' });
  if (req.user.role !== 'admin' && String(note.author) !== String(req.user._id)) {
    return res.status(403).json({ error: 'You can only delete your own notes.' });
  }
  await note.deleteOne();
  await logActivity(req, 'delete', 'Note', note._id, 'Deleted an internal note');
  return res.json({ message: 'Note deleted' });
}));

module.exports = router;

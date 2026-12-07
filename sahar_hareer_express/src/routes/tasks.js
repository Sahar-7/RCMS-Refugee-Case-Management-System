const router = require('express').Router();
const { Task, User, Case, Program } = require('../models');
const { requireAuth, requireStaff, canEdit } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errors');
const { logActivity } = require('../utils/activity');
const { notify, clientUserId } = require('../utils/notify');
const { clientScope, assertClientAccess } = require('../utils/access');
const {
  str, escapeRegex, pick, paging, httpError,
} = require('../utils/http');

router.use(requireAuth, requireStaff);
const FIELDS = ['title', 'description', 'audience', 'client', 'assignedTo', 'case', 'program', 'dueDate', 'priority', 'requiresVerification'];
const scope = (req) => clientScope(req, 'client', [{ assignedTo: req.user._id }, { createdBy: req.user._id }]);

async function validate(req, body) {
  if (body.client) await assertClientAccess(req, body.client);
  if (body.audience === 'staff') {
    if (!body.assignedTo || !(await User.exists({ _id: body.assignedTo, organization: req.orgId, role: { $in: ['admin', 'caseworker'] } }))) {
      throw httpError(400, 'Choose a staff member for staff tasks');
    }
  } else {
    if (!body.client) throw httpError(400, 'Choose a client for client tasks');
    body.assignedTo = await clientUserId(req.orgId, body.client); // may be empty if no portal account yet
  }
  if (body.case && !(await Case.exists({ _id: body.case, organization: req.orgId }))) throw httpError(400, 'Case not found');
  if (body.program && !(await Program.exists({ _id: body.program, organization: req.orgId }))) throw httpError(400, 'Program not found');
}

// GET /api/tasks?status=&audience=&priority=&mine=true&overdue=true&search=&client=&case=
router.get('/', asyncHandler(async (req, res) => {
  const f = await scope(req);
  const and = [];
  ['status', 'audience', 'priority'].forEach((k) => { const v = str(req.query[k]); if (v) f[k] = v; });
  ['client', 'case', 'program'].forEach((k) => { const v = str(req.query[k]); if (v && /^[a-f\d]{24}$/i.test(v)) f[k] = v; });
  if (str(req.query.mine) === 'true') and.push({ $or: [{ assignedTo: req.user._id }, { createdBy: req.user._id }] });
  if (str(req.query.overdue) === 'true') { f.status = 'Open'; f.dueDate = { $lt: new Date() }; }
  const search = str(req.query.search);
  if (search) and.push({ title: new RegExp(escapeRegex(search), 'i') });
  if (and.length) f.$and = and;
  const { page, limit, skip } = paging(req, 20);
  const [items, total] = await Promise.all([
    Task.find(f).sort({ status: 1, dueDate: 1 }).skip(skip).limit(limit)
      .populate('client', 'firstName lastName caseNumber').populate('assignedTo', 'name role')
      .populate('case', 'title').populate('program', 'name'),
    Task.countDocuments(f),
  ]);
  res.json({ items, total, page, pages: Math.ceil(total / limit) || 1 });
}));

router.post('/', canEdit, asyncHandler(async (req, res) => {
  const body = pick(req.body, FIELDS);
  await validate(req, body);
  const task = await Task.create({ ...body, organization: req.orgId, createdBy: req.user._id });
  await logActivity(req, 'create', 'Task', task._id, `Assigned task "${task.title}"`);
  if (task.assignedTo && String(task.assignedTo) !== String(req.user._id)) {
    await notify(req.orgId, [task.assignedTo], {
      title: 'New task for you', message: task.title, category: 'tasks', link: task.audience === 'client' ? '/portal/tasks' : '/tasks',
    });
  }
  res.status(201).json(task);
}));

async function findTask(req) {
  const t = await Task.findOne({ ...(await scope(req)), _id: req.params.id });
  if (!t) throw httpError(404, 'Task not found');
  return t;
}

router.get('/:id', asyncHandler(async (req, res) => {
  const t = await findTask(req);
  await t.populate([{ path: 'client', select: 'firstName lastName caseNumber' }, { path: 'assignedTo', select: 'name' }, { path: 'case', select: 'title' }]);
  res.json(t);
}));

router.put('/:id', canEdit, asyncHandler(async (req, res) => {
  const t = await findTask(req);
  const body = pick(req.body, FIELDS);
  await validate(req, { ...t.toObject(), ...body });
  Object.assign(t, body);
  if (t.audience === 'client' && t.client) t.assignedTo = await clientUserId(req.orgId, t.client);
  await t.save();
  await logActivity(req, 'update', 'Task', t._id, `Updated task "${t.title}"`);
  res.json(t);
}));

// PATCH /api/tasks/:id/status { status }  (complete, verify, reopen, cancel)
router.patch('/:id/status', canEdit, asyncHandler(async (req, res) => {
  const t = await findTask(req);
  const status = req.body.status;
  if (!['Open', 'Submitted', 'Completed', 'Cancelled'].includes(status)) throw httpError(400, 'Invalid status');
  const prev = t.status;
  t.status = status;
  if (status === 'Completed') { t.completedAt = new Date(); t.completedBy = req.user._id; } else { t.completedAt = undefined; }
  await t.save();
  await logActivity(req, 'update', 'Task', t._id, `Task "${t.title}": ${prev} → ${status}`);
  if (t.audience === 'client' && t.assignedTo && prev !== status) {
    await notify(req.orgId, [t.assignedTo], {
      title: status === 'Completed' ? 'Task verified as complete' : status === 'Open' ? 'Task needs more work' : 'Task updated',
      message: t.title, category: 'tasks', link: '/portal/tasks',
    });
  }
  res.json(t);
}));

router.delete('/:id', canEdit, asyncHandler(async (req, res) => {
  const t = await findTask(req);
  await t.deleteOne();
  await logActivity(req, 'delete', 'Task', t._id, `Deleted task "${t.title}"`);
  res.json({ message: 'Task deleted' });
}));

module.exports = router;

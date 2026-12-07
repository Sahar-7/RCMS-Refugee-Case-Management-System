const router = require('express').Router();
const {
  Client, Case, Appointment, Program, Enrollment, Task, Document, Referral, Household, Conversation, User,
} = require('../models');
const { requireAuth, requireStaff, requirePermission } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errors');
const { logActivity } = require('../utils/activity');
const { clientScope, myClientIds } = require('../utils/access');
const { str, httpError } = require('../utils/http');

router.use(requireAuth, requireStaff);

// Date range from ?from=YYYY-MM-DD&to=YYYY-MM-DD (defaults: last 12 months)
function range(req) {
  const to = str(req.query.to) && !Number.isNaN(Date.parse(req.query.to)) ? new Date(`${req.query.to}T23:59:59`) : new Date();
  const from = str(req.query.from) && !Number.isNaN(Date.parse(req.query.from)) ? new Date(req.query.from) : new Date(to.getTime() - 365 * 86400000);
  return { from, to };
}

// Everything is scoped: admins/viewers see the organization, caseworkers see their caseload
async function scopes(req) {
  const ids = await myClientIds(req);
  const me = req.user._id;
  const org = { organization: req.orgId };
  return {
    clients: ids ? { ...org, _id: { $in: ids } } : org,
    cases: await clientScope(req, 'client', [{ assignedTo: me }]),
    linked: await clientScope(req),
    appts: await clientScope(req, 'client', [{ caseworker: me }]),
    tasks: await clientScope(req, 'client', [{ assignedTo: me }, { createdBy: me }]),
    org,
    ids,
  };
}

const toMap = (arr) => Object.fromEntries(arr.map((x) => [x._id ?? 'Unknown', x.count]));
const round1 = (n) => Math.round((n || 0) * 10) / 10;

// GET /api/reports/overview -> dashboard
router.get('/overview', asyncHandler(async (req, res) => {
  const s = await scopes(req);
  const { from, to } = range(req);
  const now = new Date();
  const weekAhead = new Date(now.getTime() + 7 * 86400000);
  const inRange = { $gte: from, $lte: to };

  const [
    activeClients, households, casesByStage, casesByType, openByPriority, overdueCases, escalated, upcoming,
    activePrograms, enrollStats, pendingDocs, taskStats, overdueTasks, unread, languages, caseload, avgResolution,
    opened, resolved, programRows,
  ] = await Promise.all([
    Client.countDocuments({ ...s.clients, status: 'Active' }),
    s.ids ? Client.distinct('household', { ...s.clients, household: { $ne: null } }).then((h) => h.length) : Household.countDocuments({ ...s.org, status: 'Active' }),
    Case.aggregate([{ $match: s.cases }, { $group: { _id: '$stage', count: { $sum: 1 } } }]),
    Case.aggregate([{ $match: { ...s.cases, openedAt: inRange } }, { $group: { _id: '$type', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
    Case.aggregate([{ $match: { ...s.cases, stage: { $ne: 'Resolved' } } }, { $group: { _id: '$priority', count: { $sum: 1 } } }]),
    Case.countDocuments({ ...s.cases, stage: { $ne: 'Resolved' }, dueDate: { $lt: now } }),
    Case.countDocuments({ ...s.cases, stage: { $ne: 'Resolved' }, 'escalation.isEscalated': true }),
    Appointment.countDocuments({ ...s.appts, status: { $in: ['Scheduled', 'Confirmed'] }, startsAt: { $gte: now, $lte: weekAhead } }),
    Program.countDocuments({ ...s.org, status: 'Active' }),
    Enrollment.aggregate([{ $match: s.linked }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    Document.countDocuments({ ...s.linked, status: { $in: ['Submitted', 'Under Review'] } }),
    Task.aggregate([{ $match: { ...s.tasks, createdAt: inRange } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    Task.countDocuments({ ...s.tasks, status: 'Open', dueDate: { $lt: now } }),
    req.user.role === 'viewer' ? [] : Conversation.aggregate([{ $match: { organization: req.orgId, staff: req.user._id } }, { $group: { _id: null, n: { $sum: '$unreadForStaff' } } }]),
    Client.aggregate([{ $match: { ...s.clients, status: { $ne: 'Archived' } } }, { $group: { _id: '$primaryLanguage', count: { $sum: 1 } } }, { $sort: { count: -1 } }, { $limit: 8 }]),
    Case.aggregate([
      { $match: { ...s.cases, stage: { $ne: 'Resolved' } } },
      { $group: { _id: '$assignedTo', open: { $sum: 1 } } },
      { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'user' } },
      { $unwind: '$user' },
      { $project: { _id: 0, userId: '$user._id', name: '$user.name', open: 1 } },
      { $sort: { open: -1 } },
    ]),
    Case.aggregate([
      { $match: { ...s.cases, stage: 'Resolved', resolvedAt: inRange } },
      { $project: { type: 1, days: { $divide: [{ $subtract: ['$resolvedAt', '$openedAt'] }, 86400000] } } },
      { $group: { _id: '$type', avgDays: { $avg: '$days' }, count: { $sum: 1 } } },
      { $sort: { avgDays: 1 } },
    ]),
    Case.aggregate([{ $match: { ...s.cases, openedAt: inRange } }, { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$openedAt' } }, count: { $sum: 1 } } }]),
    Case.aggregate([{ $match: { ...s.cases, resolvedAt: inRange } }, { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$resolvedAt' } }, count: { $sum: 1 } } }]),
    Enrollment.aggregate([
      { $match: s.linked },
      { $group: { _id: { program: '$program', status: '$status' }, count: { $sum: 1 } } },
      { $group: { _id: '$_id.program', statuses: { $push: { k: '$_id.status', v: '$count' } } } },
      { $lookup: { from: 'programs', localField: '_id', foreignField: '_id', as: 'p' } },
      { $unwind: '$p' },
      { $project: { _id: 0, programId: '$p._id', name: '$p.name', capacity: '$p.capacity', statuses: { $arrayToObject: '$statuses' } } },
      { $sort: { name: 1 } },
    ]),
  ]);

  // Build a continuous month axis so the trend chart has no gaps
  const months = [];
  const cursor = new Date(from.getFullYear(), from.getMonth(), 1);
  while (cursor <= to && months.length < 36) {
    months.push(`${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`);
    cursor.setMonth(cursor.getMonth() + 1);
  }
  const om = toMap(opened); const rm = toMap(resolved);
  const ts = toMap(taskStats);
  const es = toMap(enrollStats);
  const stageMap = toMap(casesByStage);
  const tasksDone = ts.Completed || 0;
  const tasksTotal = Object.values(ts).reduce((a, b) => a + b, 0) - (ts.Cancelled || 0);

  res.json({
    range: { from, to },
    scope: s.ids ? 'my caseload' : 'organization',
    totals: {
      activeClients,
      households,
      openCases: Object.entries(stageMap).filter(([k]) => k !== 'Resolved').reduce((a, [, v]) => a + v, 0),
      resolvedCases: stageMap.Resolved || 0,
      overdueCases,
      escalatedCases: escalated,
      upcomingAppointments: upcoming,
      activePrograms,
      activeEnrollments: (es.Active || 0) + (es.Pending || 0),
      totalEnrollments: Object.values(es).reduce((a, b) => a + b, 0),
      pendingDocuments: pendingDocs,
      overdueTasks,
      unreadMessages: unread[0]?.n || 0,
    },
    casesByStage: stageMap,
    casesByType: casesByType.map((x) => ({ type: x._id, count: x.count })),
    openByPriority: toMap(openByPriority),
    languages: languages.map((x) => ({ language: x._id, count: x.count })),
    caseloadByWorker: caseload,
    avgResolutionDays: avgResolution.map((x) => ({ type: x._id, avgDays: round1(x.avgDays), count: x.count })),
    monthly: months.map((m) => ({ month: m, opened: om[m] || 0, resolved: rm[m] || 0 })),
    taskCompletion: {
      completed: tasksDone, open: ts.Open || 0, submitted: ts.Submitted || 0, overdue: overdueTasks,
      rate: tasksTotal ? Math.round((tasksDone / tasksTotal) * 100) : 0,
    },
    programs: programRows.map((p) => {
      const st = p.statuses || {};
      const total = Object.values(st).reduce((a, b) => a + b, 0);
      const finished = (st.Completed || 0) + (st.Withdrawn || 0);
      return {
        programId: p.programId, name: p.name, capacity: p.capacity, active: (st.Active || 0) + (st.Pending || 0), completed: st.Completed || 0,
        waitlisted: st.Waitlisted || 0, total, completionRate: finished ? Math.round(((st.Completed || 0) / finished) * 100) : null,
      };
    }),
  });
}));

// ---------- Tabular reports (shown on the Reports page and exportable) ----------
const REPORTS = {
  async clients(req, s, { from, to }) {
    const rows = await Client.aggregate([
      { $match: { ...s.clients, registrationDate: { $gte: from, $lte: to } } },
      { $group: { _id: { month: { $dateToString: { format: '%Y-%m', date: '$registrationDate' } }, cat: '$immigrationCategory' }, n: { $sum: 1 } } },
      { $sort: { '_id.month': 1 } },
    ]);
    return { title: 'Client registrations', columns: ['Month', 'Category', 'Registrations'], rows: rows.map((r) => [r._id.month, r._id.cat, r.n]) };
  },
  async cases(req, s, { from, to }) {
    const rows = await Case.aggregate([
      { $match: { ...s.cases, openedAt: { $gte: from, $lte: to } } },
      { $group: {
        _id: '$type', opened: { $sum: 1 }, resolved: { $sum: { $cond: [{ $eq: ['$stage', 'Resolved'] }, 1, 0] } },
        avgDays: { $avg: { $cond: [{ $eq: ['$stage', 'Resolved'] }, { $divide: [{ $subtract: ['$resolvedAt', '$openedAt'] }, 86400000] }, null] } },
      } },
      { $sort: { opened: -1 } },
    ]);
    return { title: 'Cases opened and resolved by type', columns: ['Case type', 'Opened', 'Resolved', 'Resolution rate', 'Avg. days to resolve'],
      rows: rows.map((r) => [r._id, r.opened, r.resolved, `${Math.round((r.resolved / r.opened) * 100)}%`, r.avgDays ? round1(r.avgDays) : '—']) };
  },
  async programs(req, s) {
    const rows = await Enrollment.aggregate([
      { $match: s.linked },
      { $group: { _id: '$program', total: { $sum: 1 }, active: { $sum: { $cond: [{ $in: ['$status', ['Active', 'Pending']] }, 1, 0] } },
        completed: { $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] } }, withdrawn: { $sum: { $cond: [{ $eq: ['$status', 'Withdrawn'] }, 1, 0] } },
        avgProgress: { $avg: '$progress' } } },
      { $lookup: { from: 'programs', localField: '_id', foreignField: '_id', as: 'p' } }, { $unwind: '$p' }, { $sort: { 'p.name': 1 } },
    ]);
    return { title: 'Program enrollment and completion', columns: ['Program', 'Category', 'Capacity', 'Enrolled (all time)', 'Active', 'Completed', 'Completion rate', 'Avg. progress'],
      rows: rows.map((r) => [r.p.name, r.p.category, r.p.capacity, r.total, r.active, r.completed,
        r.completed + r.withdrawn ? `${Math.round((r.completed / (r.completed + r.withdrawn)) * 100)}%` : '—', `${Math.round(r.avgProgress || 0)}%`]) };
  },
  async caseworkers(req, s) {
    const staff = await User.find({ ...s.org, role: { $in: ['admin', 'caseworker'] }, isActive: true, ...(s.ids ? { _id: req.user._id } : {}) }).select('name role');
    const now = new Date();
    const count = async (M, f) => Object.fromEntries((await M.aggregate([{ $match: f.match }, { $group: { _id: f.by, n: { $sum: 1 } } }])).map((x) => [String(x._id), x.n]));
    const [clients, open, overdue, tasks, appts] = await Promise.all([
      count(Client, { match: { ...s.org, status: 'Active' }, by: '$assignedTo' }),
      count(Case, { match: { ...s.org, stage: { $ne: 'Resolved' } }, by: '$assignedTo' }),
      count(Case, { match: { ...s.org, stage: { $ne: 'Resolved' }, dueDate: { $lt: now } }, by: '$assignedTo' }),
      count(Task, { match: { ...s.org, status: 'Open', dueDate: { $lt: now } }, by: '$createdBy' }),
      count(Appointment, { match: { ...s.org, status: { $in: ['Scheduled', 'Confirmed'] }, startsAt: { $gte: now } }, by: '$caseworker' }),
    ]);
    return { title: 'Caseworker workload', columns: ['Staff member', 'Role', 'Active clients', 'Open cases', 'Overdue cases', 'Overdue tasks created', 'Upcoming appointments'],
      rows: staff.map((u) => { const k = String(u._id); return [u.name, u.role, clients[k] || 0, open[k] || 0, overdue[k] || 0, tasks[k] || 0, appts[k] || 0]; }) };
  },
  async tasks(req, s) {
    const items = await Task.find({ ...s.tasks, status: 'Open', dueDate: { $lt: new Date() } }).sort('dueDate').limit(500)
      .populate('client', 'caseNumber').populate('createdBy', 'name');
    return { title: 'Overdue tasks', columns: ['Task', 'For', 'Client ID', 'Due date', 'Days overdue', 'Created by'],
      rows: items.map((t) => [t.title, t.audience, t.client?.caseNumber || '—', t.dueDate.toISOString().slice(0, 10),
        Math.floor((Date.now() - t.dueDate) / 86400000), t.createdBy?.name || '—']) };
  },
  async appointments(req, s, { from, to }) {
    const rows = await Appointment.aggregate([
      { $match: { ...s.appts, startsAt: { $gte: from, $lte: to } } },
      { $group: { _id: '$type', total: { $sum: 1 }, completed: { $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] } },
        noShow: { $sum: { $cond: [{ $eq: ['$status', 'No-show'] }, 1, 0] } }, cancelled: { $sum: { $cond: [{ $eq: ['$status', 'Cancelled'] }, 1, 0] } } } },
      { $sort: { total: -1 } },
    ]);
    return { title: 'Appointment attendance', columns: ['Type', 'Total', 'Completed', 'No-show', 'Cancelled', 'Attendance rate'],
      rows: rows.map((r) => [r._id, r.total, r.completed, r.noShow, r.cancelled, r.completed + r.noShow ? `${Math.round((r.completed / (r.completed + r.noShow)) * 100)}%` : '—']) };
  },
  async referrals(req, s, { from, to }) {
    const rows = await Referral.aggregate([
      { $match: { ...(await clientScope(req, 'client', [{ referredBy: req.user._id }])), referralDate: { $gte: from, $lte: to } } },
      { $group: { _id: '$category', total: { $sum: 1 }, completed: { $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] } },
        declined: { $sum: { $cond: [{ $eq: ['$status', 'Declined'] }, 1, 0] } }, open: { $sum: { $cond: [{ $in: ['$status', ['Pending', 'Sent', 'Accepted']] }, 1, 0] } } } },
      { $sort: { total: -1 } },
    ]);
    return { title: 'Referral outcomes', columns: ['Category', 'Referrals', 'Completed', 'Declined', 'Still open', 'Success rate'],
      rows: rows.map((r) => [r._id, r.total, r.completed, r.declined, r.open, r.completed + r.declined ? `${Math.round((r.completed / (r.completed + r.declined)) * 100)}%` : '—']) };
  },
};

// GET /api/reports/:report  (clients | cases | programs | caseworkers | tasks | appointments | referrals)
router.get('/:report', asyncHandler(async (req, res, next) => {
  if (req.params.report === 'export') return next();
  const fn = REPORTS[req.params.report];
  if (!fn) throw httpError(404, 'Unknown report');
  const r = range(req);
  return res.json({ ...(await fn(req, await scopes(req), r)), range: r });
}));

// GET /api/reports/export?report=cases&format=csv|pdf&from=&to=
router.get('/export', requirePermission('reports.export'), asyncHandler(async (req, res) => {
  const name = str(req.query.report);
  const fn = REPORTS[name];
  if (!fn) throw httpError(400, 'Unknown report');
  const r = range(req);
  const data = await fn(req, await scopes(req), r);
  const stamp = new Date().toISOString().slice(0, 10);
  await logActivity(req, 'export', 'Report', null, `Exported "${data.title}" (${str(req.query.format) === 'pdf' ? 'PDF' : 'CSV'})`);

  if (str(req.query.format) === 'pdf') {
    const PDFDocument = require('pdfkit'); // loaded only when a PDF is requested
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="rcms-${name}-${stamp}.pdf"`);
    const doc = new PDFDocument({ size: 'LETTER', margin: 50 });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => res.send(Buffer.concat(chunks)));
    doc.fillColor('#0f2a47').fontSize(18).text(`RCMS – ${data.title}`);
    doc.moveDown(0.3).fontSize(9).fillColor('#64748b')
      .text(`Period: ${r.from.toISOString().slice(0, 10)} to ${r.to.toISOString().slice(0, 10)} · Generated ${new Date().toLocaleString('en-US')} by ${req.user.name} · Confidential`);
    doc.moveDown();
    const width = doc.page.width - 100;
    const colW = width / data.columns.length;
    const drawRow = (cells, bold) => {
      if (doc.y > doc.page.height - 80) doc.addPage();
      const y = doc.y;
      if (bold) doc.rect(50, y - 3, width, 18).fill('#eaf2fb');
      doc.fillColor(bold ? '#0f2a47' : '#1b2432').font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(8.5);
      cells.forEach((c, i) => doc.text(String(c ?? ''), 52 + i * colW, y, { width: colW - 6, ellipsis: true, lineBreak: false }));
      doc.moveDown(0.9);
      doc.x = 50;
    };
    drawRow(data.columns, true);
    data.rows.forEach((row) => drawRow(row));
    if (!data.rows.length) doc.font('Helvetica').fillColor('#64748b').text('No records for this period.');
    doc.end();
    return undefined;
  }
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""').replace(/^[=+\-@]/, "'$&")}"`;
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="rcms-${name}-${stamp}.csv"`);
  return res.send([data.columns, ...data.rows].map((row) => row.map(esc).join(',')).join('\n'));
}));

module.exports = router;

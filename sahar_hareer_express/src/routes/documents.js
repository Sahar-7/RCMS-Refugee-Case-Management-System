const router = require('express').Router();
const { Document, DocumentFile } = require('../models');
const { requireAuth, canEdit, requireRole } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errors');
const { logActivity } = require('../utils/activity');
const { notify, clientUserId } = require('../utils/notify');
const { clientScope, assertClientAccess } = require('../utils/access');
const { single, storeFile, sendFile } = require('../utils/upload');
const {
  str, escapeRegex, paging, httpError,
} = require('../utils/http');

// Viewers cannot open document files
router.use(requireAuth, requireRole('admin', 'caseworker'));

// GET /api/documents?status=&client=&search=&expiring=true
router.get('/', asyncHandler(async (req, res) => {
  const f = await clientScope(req);
  const status = str(req.query.status);
  if (status) f.status = status;
  const client = str(req.query.client);
  if (client && /^[a-f\d]{24}$/i.test(client)) f.client = client;
  const search = str(req.query.search);
  if (search) f.title = new RegExp(escapeRegex(search), 'i');
  if (str(req.query.expiring) === 'true') f.expirationDate = { $lte: new Date(Date.now() + 60 * 86400000) };
  const { page, limit, skip } = paging(req, 20);
  const [items, total] = await Promise.all([
    Document.find(f).sort('-updatedAt').skip(skip).limit(limit).populate('client', 'firstName lastName caseNumber')
      .populate('requestedBy', 'name').populate('reviewedBy', 'name'),
    Document.countDocuments(f),
  ]);
  res.json({ items, total, page, pages: Math.ceil(total / limit) || 1 });
}));

// POST /api/documents  { client, title, documentType, instructions, dueDate }  -> request a document from a client
router.post('/', canEdit, asyncHandler(async (req, res) => {
  const client = await assertClientAccess(req, req.body.client);
  const doc = await Document.create({
    organization: req.orgId, client: client._id, case: req.body.case || undefined, title: req.body.title, documentType: req.body.documentType,
    instructions: req.body.instructions, dueDate: req.body.dueDate || undefined, expirationDate: req.body.expirationDate || undefined,
    requestedBy: req.user._id, requestedAt: new Date(), status: 'Requested',
  });
  await logActivity(req, 'create', 'Document', doc._id, `Requested document "${doc.title}" from ${client.caseNumber}`);
  await notify(req.orgId, [await clientUserId(req.orgId, client._id)], {
    title: 'Document requested', message: doc.title, category: 'documents', link: '/portal/documents',
  });
  res.status(201).json(doc);
}));

// POST /api/documents/upload (multipart: file, client, title, documentType) -> staff uploads on the client's behalf
router.post('/upload', canEdit, single('file'), asyncHandler(async (req, res) => {
  const client = await assertClientAccess(req, req.body.client);
  const version = await storeFile(req.orgId, req.file);
  const doc = await Document.create({
    organization: req.orgId, client: client._id, title: req.body.title || version.filename, documentType: req.body.documentType || 'Other',
    status: 'Approved', requestedBy: req.user._id, reviewedBy: req.user._id, reviewedAt: new Date(),
    expirationDate: req.body.expirationDate || undefined, versions: [{ ...version, uploadedBy: req.user._id }],
  });
  await logActivity(req, 'create', 'Document', doc._id, `Uploaded "${doc.title}" for ${client.caseNumber}`);
  res.status(201).json(doc);
}));

async function findDoc(req) {
  const doc = await Document.findOne({ ...(await clientScope(req)), _id: req.params.id });
  if (!doc) throw httpError(404, 'Document not found');
  return doc;
}

router.get('/:id', asyncHandler(async (req, res) => {
  const doc = await findDoc(req);
  await doc.populate([{ path: 'client', select: 'firstName lastName caseNumber' }, { path: 'versions.uploadedBy', select: 'name role' }, { path: 'reviewedBy', select: 'name' }]);
  res.json(doc);
}));

// GET /api/documents/:id/download?version=n  -> authorized file download (never a public URL)
router.get('/:id/download', asyncHandler(async (req, res) => {
  const doc = await findDoc(req);
  if (!doc.versions.length) throw httpError(404, 'No file has been uploaded yet');
  const i = Math.min(parseInt(str(req.query.version), 10) || doc.versions.length, doc.versions.length) - 1;
  await logActivity(req, 'view', 'Document', doc._id, `Downloaded "${doc.title}" (version ${i + 1})`);
  await sendFile(res, doc.versions[i], req.orgId);
}));

// PATCH /api/documents/:id/review { status: 'Under Review'|'Approved'|'Rejected'|'Resubmission Required', reviewNote, expirationDate }
router.patch('/:id/review', canEdit, asyncHandler(async (req, res) => {
  const doc = await findDoc(req);
  const status = req.body.status;
  if (!['Under Review', 'Approved', 'Rejected', 'Resubmission Required', 'Expired'].includes(status)) throw httpError(400, 'Invalid review status');
  if (['Rejected', 'Resubmission Required'].includes(status) && !String(req.body.reviewNote || '').trim()) {
    throw httpError(400, 'Please explain what needs to change so the client can fix it.');
  }
  doc.status = status;
  doc.reviewNote = String(req.body.reviewNote || '').slice(0, 1000);
  doc.reviewedBy = req.user._id;
  doc.reviewedAt = new Date();
  if (req.body.expirationDate) doc.expirationDate = req.body.expirationDate;
  await doc.save();
  await logActivity(req, 'review', 'Document', doc._id, `Marked "${doc.title}" as ${status}`);
  await notify(req.orgId, [await clientUserId(req.orgId, doc.client)], {
    title: `Document ${status.toLowerCase()}`, message: doc.title, category: 'documents', link: '/portal/documents',
  });
  res.json(doc);
}));

router.delete('/:id', requireRole('admin'), asyncHandler(async (req, res) => {
  const doc = await findDoc(req);
  await DocumentFile.deleteMany({ _id: { $in: doc.versions.map((v) => v.file) } });
  await doc.deleteOne();
  await logActivity(req, 'delete', 'Document', doc._id, `Deleted document "${doc.title}" and its files`);
  res.json({ message: 'Document deleted' });
}));

module.exports = router;

const router = require('express').Router();
const { Conversation, Message } = require('../models');
const { requireAuth, requireRole } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errors');
const { logActivity } = require('../utils/activity');
const { notify, clientUserId } = require('../utils/notify');
const { assertClientAccess } = require('../utils/access');
const { str, escapeRegex, httpError } = require('../utils/http');

// Staff side of secure messaging. (Clients use /api/portal/conversations.)
// Only the two participants can read a conversation. Admins can see conversation
// metadata for oversight but not message content of other staff members' threads.
router.use(requireAuth, requireRole('admin', 'caseworker'));

const participantFilter = (req) => ({ organization: req.orgId, staff: req.user._id });

router.get('/', asyncHandler(async (req, res) => {
  const f = participantFilter(req);
  const status = str(req.query.status);
  if (status) f.status = status;
  if (str(req.query.unread) === 'true') f.unreadForStaff = { $gt: 0 };
  let list = await Conversation.find(f).sort('-lastMessageAt').limit(200)
    .populate('client', 'firstName lastName caseNumber primaryLanguage');
  const search = str(req.query.search);
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    list = list.filter((c) => rx.test(`${c.client?.firstName} ${c.client?.lastName}`) || rx.test(c.subject) || rx.test(c.lastMessagePreview));
  }
  res.json(list);
}));

router.get('/unread-count', asyncHandler(async (req, res) => {
  const [r] = await Conversation.aggregate([{ $match: participantFilter(req) }, { $group: { _id: null, n: { $sum: '$unreadForStaff' } } }]);
  res.json({ unread: r?.n || 0 });
}));

// POST /api/conversations { client, subject, body }
router.post('/', asyncHandler(async (req, res) => {
  const client = await assertClientAccess(req, req.body.client);
  const clientUser = await clientUserId(req.orgId, client._id);
  if (!clientUser) throw httpError(400, 'This client does not have a portal account yet. Give portal access first.');
  const conv = await Conversation.create({
    organization: req.orgId, client: client._id, clientUser, staff: req.user._id, subject: String(req.body.subject || 'General').slice(0, 160),
  });
  if (req.body.body) await postMessage(req, conv, String(req.body.body), 'staff');
  await logActivity(req, 'message', 'Conversation', conv._id, `Started conversation with ${client.caseNumber}`);
  res.status(201).json(conv);
}));

async function findConv(req) {
  const conv = await Conversation.findOne({ ...participantFilter(req), _id: req.params.id }).populate('client', 'firstName lastName caseNumber primaryLanguage');
  if (!conv) throw httpError(404, 'Conversation not found');
  return conv;
}

// Shared by staff and portal routes
async function postMessage(req, conv, body, senderRole, attachment) {
  const text = String(body || '').trim();
  if (!text) throw httpError(400, 'Message cannot be empty');
  const msg = await Message.create({
    organization: conv.organization, conversation: conv._id, sender: req.user._id, senderRole, body: text.slice(0, 4000), attachment,
  });
  conv.lastMessageAt = msg.createdAt;
  conv.lastMessagePreview = text.slice(0, 90);
  if (senderRole === 'staff') conv.unreadForClient += 1; else conv.unreadForStaff += 1;
  if (conv.status === 'Closed') conv.status = 'Open';
  await conv.save();
  await notify(conv.organization, [senderRole === 'staff' ? conv.clientUser : conv.staff], {
    title: senderRole === 'staff' ? 'New message from your caseworker' : 'New message from a client',
    message: text.slice(0, 100), category: 'messages',
    link: senderRole === 'staff' ? '/portal/messages' : `/messages/${conv._id}`,
  });
  return msg;
}

// GET /api/conversations/:id/messages  (marks client messages as read)
router.get('/:id/messages', asyncHandler(async (req, res) => {
  const conv = await findConv(req);
  const messages = await Message.find({ conversation: conv._id }).sort('createdAt').limit(500)
    .populate('sender', 'name role').populate('attachment', 'title status');
  await Message.updateMany({ conversation: conv._id, senderRole: 'client', readAt: null }, { readAt: new Date() });
  if (conv.unreadForStaff) { conv.unreadForStaff = 0; await conv.save(); }
  res.json({ conversation: conv, messages });
}));

router.post('/:id/messages', asyncHandler(async (req, res) => {
  const conv = await findConv(req);
  const msg = await postMessage(req, conv, req.body.body, 'staff');
  await msg.populate('sender', 'name role');
  res.status(201).json(msg);
}));

router.patch('/:id', asyncHandler(async (req, res) => {
  const conv = await findConv(req);
  if (['Open', 'Closed'].includes(req.body.status)) conv.status = req.body.status;
  await conv.save();
  res.json(conv);
}));

module.exports = router;
module.exports.postMessage = postMessage;

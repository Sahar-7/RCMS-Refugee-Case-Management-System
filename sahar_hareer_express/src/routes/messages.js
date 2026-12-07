const router = require('express').Router();
const { Message, Conversation } = require('../models');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errors');

router.use(requireAuth);

// PATCH /api/messages/:id/read -> only the recipient can mark a message as read
router.patch('/:id/read', asyncHandler(async (req, res) => {
  const msg = await Message.findOne({ _id: req.params.id, organization: req.orgId });
  if (!msg) return res.status(404).json({ error: 'Message not found' });
  const conv = await Conversation.findById(msg.conversation);
  const isStaffRecipient = msg.senderRole === 'client' && String(conv.staff) === String(req.user._id);
  const isClientRecipient = msg.senderRole === 'staff' && String(conv.clientUser) === String(req.user._id);
  if (!isStaffRecipient && !isClientRecipient) return res.status(404).json({ error: 'Message not found' });
  if (!msg.readAt) { msg.readAt = new Date(); await msg.save(); }
  return res.json(msg);
}));

module.exports = router;

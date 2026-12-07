const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true },
    conversation: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', required: true, index: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    senderRole: { type: String, enum: ['staff', 'client'], required: true },
    body: { type: String, required: true, trim: true, maxlength: 4000 },
    attachment: { type: mongoose.Schema.Types.ObjectId, ref: 'Document' },
    readAt: Date,
  },
  { timestamps: true }
);

module.exports = mongoose.models.Message || mongoose.model('Message', messageSchema);

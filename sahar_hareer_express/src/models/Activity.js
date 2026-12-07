const mongoose = require('mongoose');

// Append-only audit trail. There are no API routes to edit or delete entries.
const activitySchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    userName: String,
    userRole: String,
    action: {
      type: String,
      enum: ['create', 'update', 'delete', 'login', 'logout', 'login_failed', 'ai', 'export', 'view', 'review', 'security', 'message'],
      required: true,
    },
    entity: { type: String, required: true },
    entityId: mongoose.Schema.Types.ObjectId,
    message: String,
    ip: String,
  },
  { timestamps: true }
);

activitySchema.index({ organization: 1, createdAt: -1 });

module.exports = mongoose.models.Activity || mongoose.model('Activity', activitySchema);

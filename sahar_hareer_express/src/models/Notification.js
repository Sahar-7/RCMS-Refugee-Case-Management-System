const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true },
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, maxlength: 160 },
    message: { type: String, maxlength: 500 },
    category: { type: String, enum: ['messages', 'documents', 'tasks', 'appointments', 'cases', 'programs', 'clients', 'system'], default: 'system' },
    link: String, // frontend route to open
    readAt: Date,
  },
  { timestamps: true }
);

notificationSchema.index({ recipient: 1, readAt: 1, createdAt: -1 });
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 180 }); // keep 6 months

module.exports = mongoose.models.Notification || mongoose.model('Notification', notificationSchema);

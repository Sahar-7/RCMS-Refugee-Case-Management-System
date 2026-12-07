const mongoose = require('mongoose');

// One record per login. Logging out (or an admin deactivating a user) revokes it,
// so a stolen token stops working even before it expires.
const sessionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true },
    jti: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    revokedAt: Date,
    userAgent: String,
    ip: String,
  },
  { timestamps: true }
);

sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // auto-delete expired sessions

module.exports = mongoose.models.Session || mongoose.model('Session', sessionSchema);

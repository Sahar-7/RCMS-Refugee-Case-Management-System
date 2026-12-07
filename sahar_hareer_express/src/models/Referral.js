const mongoose = require('mongoose');

const CATEGORIES = ['Housing', 'Healthcare', 'Employment', 'Education', 'Legal assistance', 'Transportation', 'Food assistance', 'Community services'];

const referralSchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    client: { type: mongoose.Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    case: { type: mongoose.Schema.Types.ObjectId, ref: 'Case' },
    category: { type: String, enum: CATEGORIES, required: true },
    providerName: { type: String, required: true, trim: true },
    providerContact: String,
    reason: { type: String, maxlength: 1000 },
    referredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    referralDate: { type: Date, default: Date.now },
    status: { type: String, enum: ['Pending', 'Sent', 'Accepted', 'Completed', 'Declined', 'Closed'], default: 'Pending' },
    followUpDate: Date,
    outcome: { type: String, maxlength: 1000 },
    sharedWithClient: { type: Boolean, default: true },
  },
  { timestamps: true }
);

referralSchema.statics.CATEGORIES = CATEGORIES;

module.exports = mongoose.models.Referral || mongoose.model('Referral', referralSchema);

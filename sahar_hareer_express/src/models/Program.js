const mongoose = require('mongoose');

const CATEGORIES = ['Employment', 'Language', 'Housing', 'Health', 'Education', 'Transportation', 'Financial', 'Orientation', 'Youth & Family'];

const programSchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    programCode: { type: String, required: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, default: '', maxlength: 2000 },
    category: { type: String, enum: CATEGORIES, required: true },
    eligibility: { type: String, default: '' },
    startDate: Date,
    endDate: Date,
    capacity: { type: Number, min: 1, max: 10000, default: 20 },
    coordinator: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    deliveryMethod: { type: String, enum: ['In person', 'Virtual', 'Hybrid'], default: 'In person' },
    location: String,
    schedule: String, // e.g. "Tue & Thu, 6–8 PM"
    status: { type: String, enum: ['Planned', 'Active', 'Paused', 'Completed'], default: 'Active' },
    requiresApproval: { type: Boolean, default: false },
    sessions: [{ title: String, date: Date, location: String }],
  },
  { timestamps: true }
);

programSchema.index({ organization: 1, programCode: 1 }, { unique: true });
programSchema.statics.CATEGORIES = CATEGORIES;

module.exports = mongoose.models.Program || mongoose.model('Program', programSchema);

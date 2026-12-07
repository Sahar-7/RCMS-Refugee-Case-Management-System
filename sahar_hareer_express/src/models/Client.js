const mongoose = require('mongoose');

const clientSchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    caseNumber: { type: String }, // client ID, e.g. RC-2026-0001
    firstName: { type: String, required: true, trim: true, maxlength: 80 },
    lastName: { type: String, required: true, trim: true, maxlength: 80 },
    dateOfBirth: { type: Date, required: true },
    gender: { type: String, enum: ['Female', 'Male', 'Other'], required: true },
    countryOfOrigin: { type: String, required: true },
    primaryLanguage: { type: String, required: true },
    needsInterpreter: { type: Boolean, default: false },
    householdSize: { type: Number, min: 1, max: 20, default: 1 },
    household: { type: mongoose.Schema.Types.ObjectId, ref: 'Household', index: true },
    relationshipToHead: { type: String, enum: ['Head', 'Spouse', 'Child', 'Parent', 'Sibling', 'Other relative', 'Other'], default: 'Head' },
    arrivalDate: { type: Date, required: true },
    registrationDate: { type: Date, default: Date.now },
    immigrationCategory: {
      type: String,
      enum: ['Refugee', 'Asylee', 'SIV', 'Humanitarian Parolee', 'TPS'],
      required: true,
    },
    contact: { phone: String, email: String, address: String, city: String, state: String },
    emergencyContact: { name: String, relationship: String, phone: String },
    status: { type: String, enum: ['Active', 'On Hold', 'Closed', 'Archived'], default: 'Active' },
    vulnerabilities: [{ type: String }],
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    consent: {
      privacyNoticeAccepted: { type: Boolean, default: false },
      dataSharingConsent: { type: Boolean, default: false },
      aiProcessingConsent: { type: Boolean, default: false },
      consentDate: Date,
    },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

clientSchema.index({ organization: 1, caseNumber: 1 }, { unique: true });
clientSchema.index({ organization: 1, lastName: 1, firstName: 1 });

clientSchema.virtual('fullName').get(function fullName() {
  return `${this.firstName} ${this.lastName}`;
});

clientSchema.virtual('daysSinceArrival').get(function days() {
  if (!this.arrivalDate) return null;
  return Math.floor((Date.now() - this.arrivalDate.getTime()) / 86400000);
});

clientSchema.pre('save', async function assignNumber() {
  if (this.caseNumber) return;
  const year = new Date().getFullYear();
  const prefix = `RC-${year}-`;
  const last = await mongoose
    .model('Client')
    .findOne({ organization: this.organization, caseNumber: new RegExp(`^${prefix}`) })
    .sort({ caseNumber: -1 })
    .select('caseNumber')
    .lean();
  const next = last ? parseInt(last.caseNumber.slice(prefix.length), 10) + 1 : 1;
  this.caseNumber = `${prefix}${String(next).padStart(4, '0')}`;
});

module.exports = mongoose.models.Client || mongoose.model('Client', clientSchema);

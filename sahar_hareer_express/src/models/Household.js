const mongoose = require('mongoose');

const householdSchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    householdNumber: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    primaryContact: { type: mongoose.Schema.Types.ObjectId, ref: 'Client' },
    address: { street: String, city: String, state: String, zip: String },
    size: { type: Number, min: 1, max: 30, default: 1 }, // total people incl. those without client records
    housingType: { type: String, enum: ['Temporary', 'Apartment', 'House', 'Shared', 'Other'], default: 'Apartment' },
    monthlyRent: { type: Number, min: 0 },
    arrivalDate: Date,
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    status: { type: String, enum: ['Active', 'Inactive'], default: 'Active' },
  },
  { timestamps: true }
);

householdSchema.index({ organization: 1, householdNumber: 1 }, { unique: true });

module.exports = mongoose.models.Household || mongoose.model('Household', householdSchema);

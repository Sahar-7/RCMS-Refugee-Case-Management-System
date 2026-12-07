const mongoose = require('mongoose');

const STATUSES = ['Requested', 'Submitted', 'Under Review', 'Approved', 'Rejected', 'Resubmission Required', 'Expired'];
const TYPES = ['Identity', 'Immigration', 'Proof of Address', 'Income', 'Medical', 'Education', 'Employment', 'Other'];

// Metadata only. The file bytes live in the private DocumentFile collection
// and are only served through an authorized download endpoint.
const documentSchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    client: { type: mongoose.Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    case: { type: mongoose.Schema.Types.ObjectId, ref: 'Case' },
    task: { type: mongoose.Schema.Types.ObjectId, ref: 'Task' },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    documentType: { type: String, enum: TYPES, default: 'Other' },
    instructions: { type: String, maxlength: 1000 },
    status: { type: String, enum: STATUSES, default: 'Requested' },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    requestedAt: Date,
    dueDate: Date,
    versions: [{
      file: { type: mongoose.Schema.Types.ObjectId, ref: 'DocumentFile' },
      filename: String,
      mimeType: String,
      size: Number,
      uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      uploadedAt: { type: Date, default: Date.now },
    }],
    reviewNote: { type: String, maxlength: 1000 }, // shown to the client
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: Date,
    expirationDate: Date,
  },
  { timestamps: true }
);

documentSchema.index({ organization: 1, status: 1 });
documentSchema.statics.STATUSES = STATUSES;
documentSchema.statics.TYPES = TYPES;

module.exports = mongoose.models.Document || mongoose.model('Document', documentSchema);

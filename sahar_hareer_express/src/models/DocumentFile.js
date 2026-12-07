const mongoose = require('mongoose');

// Private file storage inside MongoDB Atlas (encrypted at rest by Atlas).
// Never exposed through a public URL.
const documentFileSchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true },
    data: { type: Buffer, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    sha256: String,
  },
  { timestamps: true }
);

module.exports = mongoose.models.DocumentFile || mongoose.model('DocumentFile', documentFileSchema);

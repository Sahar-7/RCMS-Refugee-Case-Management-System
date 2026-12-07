const crypto = require('crypto');
const multer = require('multer');
const { DocumentFile } = require('../models');
const { httpError } = require('./http');

// 4 MB limit: Netlify Functions accept request bodies up to ~6 MB (base64-encoded)
const MAX_BYTES = 4 * 1024 * 1024;
const ALLOWED = {
  'application/pdf': (b) => b.slice(0, 4).toString() === '%PDF',
  'image/png': (b) => b.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  'image/jpeg': (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
};

const upload = multer({
  storage: multer.memoryStorage(), // nothing is written to disk or a public folder
  limits: { fileSize: MAX_BYTES, files: 1 },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED[file.mimetype]) return cb(httpError(400, 'Only PDF, JPG and PNG files are allowed.'));
    return cb(null, true);
  },
});

// Checks the real file content (magic bytes), not just the extension/MIME header, then stores it privately
async function storeFile(orgId, file) {
  if (!file) throw httpError(400, 'Please choose a file to upload.');
  if (!ALLOWED[file.mimetype]?.(file.buffer)) throw httpError(400, 'The file content does not match its type. Please upload a real PDF, JPG or PNG.');
  const stored = await DocumentFile.create({
    organization: orgId,
    data: file.buffer,
    mimeType: file.mimetype,
    size: file.size,
    sha256: crypto.createHash('sha256').update(file.buffer).digest('hex'),
  });
  return {
    file: stored._id,
    filename: String(file.originalname || 'upload').replace(/[^\w.\- ]/g, '_').slice(0, 120),
    mimeType: file.mimetype,
    size: file.size,
  };
}

// Single-file upload middleware that turns multer errors into friendly messages
const single = (field) => (req, res, next) => upload.single(field)(req, res, (err) => {
  if (!err) return next();
  if (err.code === 'LIMIT_FILE_SIZE') return next(httpError(400, 'File is too large (maximum 4 MB).'));
  return next(err.status ? err : httpError(400, err.message));
});

async function sendFile(res, version, orgId) {
  const f = await DocumentFile.findOne({ _id: version.file, organization: orgId });
  if (!f) throw httpError(404, 'File not found');
  res.setHeader('Content-Type', f.mimeType);
  res.setHeader('Content-Disposition', `attachment; filename="${version.filename || 'document'}"`);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.send(f.data);
}

module.exports = { single, storeFile, sendFile, MAX_BYTES };

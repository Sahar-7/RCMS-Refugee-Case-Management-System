// Wraps async route handlers so thrown errors reach the error handler
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function notFound(req, res) {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl.split('?')[0]}` });
}

// Safe error handling: never leaks stack traces or internal details to the browser
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err.name === 'ValidationError') {
    const details = Object.values(err.errors).map((e) => (e.kind === 'enum' ? `${e.path} has an invalid value` : e.message));
    return res.status(400).json({ error: 'Please check the form', details });
  }
  if (err.name === 'CastError') return res.status(400).json({ error: `Invalid value for ${err.path}` });
  if (err.code === 11000) return res.status(409).json({ error: 'A record with that value already exists.' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request is too large.' });
  if (err.status && err.status < 500) return res.status(err.status).json({ error: err.message });
  console.error(err);
  return res.status(500).json({ error: 'Something went wrong on the server. Please try again.' });
}

module.exports = { asyncHandler, notFound, errorHandler };

// Removes MongoDB operator keys ($gt, $where, ...) and dotted keys from request bodies,
// blocking NoSQL-injection payloads like { "email": { "$ne": null } }.
function clean(value, depth = 0) {
  if (depth > 10) return undefined;
  if (Array.isArray(value)) return value.map((v) => clean(v, depth + 1));
  if (value && typeof value === 'object' && !(value instanceof Date) && !Buffer.isBuffer(value)) {
    const out = {};
    Object.keys(value).forEach((k) => {
      if (k.startsWith('$') || k.includes('.') || k === '__proto__' || k === 'constructor') return;
      out[k] = clean(value[k], depth + 1);
    });
    return out;
  }
  return value;
}

module.exports = function sanitize(req, res, next) {
  if (req.body && typeof req.body === 'object') req.body = clean(req.body);
  if (req.params) Object.keys(req.params).forEach((k) => { if (typeof req.params[k] !== 'string') delete req.params[k]; });
  next();
};

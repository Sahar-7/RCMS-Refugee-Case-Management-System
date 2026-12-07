// Small helpers shared by all routes.

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

// Read a query-string value safely (rejects arrays/objects -> blocks NoSQL operator injection)
const str = (v) => (typeof v === 'string' && v.length <= 200 ? v.trim() : undefined);

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Mass-assignment protection: copy only allowed fields from the request body
function pick(body, fields) {
  const out = {};
  fields.forEach((f) => { if (body && body[f] !== undefined) out[f] = body[f]; });
  return out;
}

// Pagination params with sane limits
function paging(req, defLimit = 10) {
  const page = Math.max(parseInt(str(req.query.page), 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(str(req.query.limit), 10) || defLimit, 1), 100);
  return { page, limit, skip: (page - 1) * limit };
}

// Only allow sorting on whitelisted fields
function sortParam(req, allowed, def) {
  const s = str(req.query.sort);
  if (!s) return def;
  const field = s.replace(/^-/, '');
  return allowed.includes(field) ? s : def;
}

function dateRange(req, field) {
  const from = str(req.query.from);
  const to = str(req.query.to);
  if (!from && !to) return {};
  const r = {};
  if (from && !Number.isNaN(Date.parse(from))) r.$gte = new Date(from);
  if (to && !Number.isNaN(Date.parse(to))) r.$lte = new Date(to);
  return Object.keys(r).length ? { [field]: r } : {};
}

module.exports = { httpError, str, escapeRegex, pick, paging, sortParam, dateRange };

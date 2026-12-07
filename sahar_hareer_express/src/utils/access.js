// Record-level authorization helpers.
// Every query on organizational data goes through these so that:
//  - users only ever see their own organization's records
//  - caseworkers only see clients assigned to them
//  - clients (refugees) only see themselves
const { Client } = require('../models');
const { httpError } = require('./http');

async function myClientIds(req) {
  if (req._clientIds !== undefined) return req._clientIds;
  const { role } = req.user;
  if (role === 'admin' || role === 'viewer') req._clientIds = null; // whole organization
  else if (role === 'caseworker') {
    req._clientIds = await Client.find({ organization: req.orgId, assignedTo: req.user._id }).distinct('_id');
  } else if (role === 'client') req._clientIds = req.user.client ? [req.user.client] : [];
  else req._clientIds = [];
  return req._clientIds;
}

// Filter for collections linked to a client (cases, appointments, documents, referrals, ...)
async function clientScope(req, field = 'client', extraOr = []) {
  const ids = await myClientIds(req);
  const filter = { organization: req.orgId };
  if (ids) {
    filter.$or = [{ [field]: { $in: ids } }, ...extraOr];
  }
  return filter;
}

// Throws 404 (not 403, to avoid revealing that the record exists) if not allowed
async function assertClientAccess(req, clientId) {
  if (!clientId) throw httpError(400, 'Client is required');
  const ids = await myClientIds(req);
  const client = await Client.findOne({ _id: clientId, organization: req.orgId });
  if (!client || (ids && !ids.some((id) => String(id) === String(clientId)))) {
    throw httpError(404, 'Client not found');
  }
  return client;
}

module.exports = { myClientIds, clientScope, assertClientAccess };

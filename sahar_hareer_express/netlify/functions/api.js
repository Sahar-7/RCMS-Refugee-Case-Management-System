// Netlify serverless entry point: wraps the Express app.
// Binary types are listed so file downloads and PDF exports are returned correctly.
const serverless = require('serverless-http');
const app = require('../../src/app');

module.exports.handler = serverless(app, {
  binary: ['application/pdf', 'image/png', 'image/jpeg', 'application/octet-stream', 'multipart/form-data'],
});

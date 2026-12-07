const mongoose = require('mongoose');

// Cache the connection so serverless functions (Netlify) reuse it between requests.
let cached = global.__rcmsMongoose;
if (!cached) cached = global.__rcmsMongoose = { conn: null, promise: null };

async function connectDB() {
  if (cached.conn) return cached.conn;
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI environment variable is not set');
  if (!cached.promise) {
    mongoose.set('strictQuery', true);
    cached.promise = mongoose.connect(process.env.MONGODB_URI, {
      dbName: process.env.DB_NAME || 'rcms',
      serverSelectionTimeoutMS: 10000,
    });
  }
  cached.conn = await cached.promise;
  return cached.conn;
}

module.exports = connectDB;

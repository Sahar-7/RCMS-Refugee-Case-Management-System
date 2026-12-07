/* Resets MongoDB and loads synthetic sample data. Run: npm run seed
   WARNING: clears the RCMS collections first. */
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../src/db');
const { seedDatabase } = require('../src/seed');

connectDB()
  .then(() => seedDatabase({ reset: true }))
  .then(() => mongoose.disconnect())
  .catch(async (err) => {
    console.error('Seeding failed:', err);
    await mongoose.disconnect();
    process.exit(1);
  });

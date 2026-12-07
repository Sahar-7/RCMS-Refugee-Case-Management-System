/* Loads synthetic sample data. Run: npm run seed
   If the database already has data, it refuses to run unless you add --force,
   because seeding clears the RCMS collections first:  npm run seed -- --force */
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../src/db');
const { seedDatabase } = require('../src/seed');
const Organization = require('../src/models/Organization');

const force = process.argv.includes('--force');

connectDB()
  .then(async () => {
    const existing = await Organization.countDocuments({});
    if (existing > 0 && !force) {
      console.log(`The database already has ${existing} organization(s). Nothing was changed.`);
      console.log('To delete everything and reload the sample data, run: npm run seed -- --force');
      return;
    }
    await seedDatabase({ reset: true });
  })
  .then(() => mongoose.disconnect())
  .catch(async (err) => {
    console.error('Seeding failed:', err);
    await mongoose.disconnect();
    process.exit(1);
  });

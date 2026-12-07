require('dotenv').config();
const app = require('./src/app');
const connectDB = require('./src/db');

const PORT = process.env.PORT || 3000;

connectDB()
  .then(() => {
    app.listen(PORT, () => console.log(`RCMS API running at http://localhost:${PORT}/api`));
  })
  .catch((err) => {
    console.error('Could not connect to MongoDB:', err.message);
    process.exit(1);
  });

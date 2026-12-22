// Creates the single admin account using ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD from .env.
// Run once with:  npm run seed:admin
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');
const { validateEmail, validatePassword } = require('./utils/validators');

async function seedAdmin() {
  const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;

  const problem = validateEmail(ADMIN_EMAIL) || validatePassword(ADMIN_PASSWORD);
  if (problem) {
    console.error(`Cannot create admin: ${problem} Check ADMIN_EMAIL and ADMIN_PASSWORD in .env.`);
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGO_URI);

  const existing = await User.findOne({ email: ADMIN_EMAIL.toLowerCase() });
  if (existing) {
    console.log(`An account with ${ADMIN_EMAIL} already exists. Nothing to do.`);
  } else {
    await User.create({
      name: ADMIN_NAME || 'Healthpulse Admin',
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
      role: 'admin',
    });
    console.log(`Admin account created for ${ADMIN_EMAIL}.`);
  }

  await mongoose.disconnect();
}

seedAdmin().catch((error) => {
  console.error(`Seeding failed: ${error.message}`);
  process.exit(1);
});

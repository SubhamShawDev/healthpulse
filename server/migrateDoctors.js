// One-time script: moves doctor accounts from the "users" collection to the new
// "doctors" collection. Run it once with:   npm run migrate:doctors
//
// - Each doctor keeps the same _id, so their slots, appointments, messages,
//   reviews and shared records still point to them.
// - The password hash is copied as it is, so doctors log in with the same password.
// - It is safe to run more than once: doctors that were already moved are skipped.
require('dotenv').config();
const mongoose = require('mongoose');
const Doctor = require('./models/Doctor');

async function migrate() {
  await mongoose.connect(process.env.MONGO_URI);
  const db = mongoose.connection.db;
  const users = db.collection('users');

  // Make sure the doctors collection and its unique email index exist
  await Doctor.init();

  const oldDoctors = await users.find({ role: 'doctor' }).toArray();
  let moved = 0;
  let skipped = 0;

  for (const old of oldDoctors) {
    const profile = old.doctorProfile || {};
    const alreadyMoved = await Doctor.exists({ _id: old._id });

    if (!alreadyMoved) {
      // insertOne on the raw collection copies the password hash without hashing it again
      await Doctor.collection.insertOne({
        _id: old._id,
        name: old.name,
        email: old.email,
        password: old.password,
        role: 'doctor',
        isActive: old.isActive !== false,
        specialization: profile.specialization,
        qualification: profile.qualification,
        experienceYears: profile.experienceYears,
        clinicAddress: profile.clinicAddress,
        about: profile.about || '',
        approvalStatus: profile.approvalStatus || 'pending',
        interests: old.interests || [],
        readingList: old.readingList || [],
        createdAt: old.createdAt || new Date(),
        updatedAt: new Date(),
      });
      moved += 1;
    } else {
      skipped += 1;
    }
    await users.deleteOne({ _id: old._id });

    // Forum posts, replies and library reviews written by this doctor now point to the Doctor model
    await db.collection('forumposts').updateMany({ author: old._id }, { $set: { authorModel: 'Doctor' } });
    await db.collection('forumposts').updateMany(
      { 'replies.author': old._id },
      { $set: { 'replies.$[r].authorModel': 'Doctor' } },
      { arrayFilters: [{ 'r.author': old._id }] }
    );
    await db.collection('resources').updateMany(
      { 'reviews.user': old._id },
      { $set: { 'reviews.$[r].userModel': 'Doctor' } },
      { arrayFilters: [{ 'r.user': old._id }] }
    );
  }

  console.log(`Doctors moved: ${moved}. Already moved before: ${skipped}.`);
  await mongoose.disconnect();
}

migrate().catch((error) => {
  console.error('Migration failed:', error.message);
  process.exit(1);
});

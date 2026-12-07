import 'dotenv/config';
import mongoose from 'mongoose';
import connectDB from './config/db.js';
import User from './models/User.js';

const DEFAULT_ADMIN_EMAIL = 'admin@facesecurity.com';
const DEFAULT_ADMIN_PASSWORD = 'admin123';

/**
 * Seeds the default admin account (or overrides via CLI args:
 * `node seedAdmin.js <email> <password>`). No .env admin credentials needed.
 */
const seedAdmin = async () => {
  try {
    await connectDB();

    const email = (process.argv[2] || DEFAULT_ADMIN_EMAIL).toLowerCase().trim();
    const password = process.argv[3] || DEFAULT_ADMIN_PASSWORD;

    const existingAdmin = await User.findOne({ email });

    if (existingAdmin) {
      console.log(`Admin already exists: ${existingAdmin.email}`);
    } else {
      const admin = await User.create({
        email,
        password,
        role: 'admin',
      });
      console.log(`Admin created: ${admin.email}`);
    }

    await mongoose.connection.close();
    process.exit(0);
  } catch (err) {
    console.error('Failed to seed admin:', err.message);
    process.exit(1);
  }
};

seedAdmin();

import mongoose from 'mongoose';
import User from '../models/User.js';

/**
 * Connects the application to MongoDB using Mongoose and ensures
 * a default admin account exists if no admin has been created yet.
 */
const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('MongoDB connected');

    const adminCount = await User.countDocuments({ role: 'admin' });
    if (adminCount === 0) {
      await User.create({
        email: 'admin@facesecurity.com',
        password: 'admin123',
        role: 'admin',
      });
      console.log('Default admin created: admin@facesecurity.com');
    }
  } catch (error) {
    console.error(`MongoDB connection error: ${error.message}`);
    process.exit(1);
  }
};

export default connectDB;

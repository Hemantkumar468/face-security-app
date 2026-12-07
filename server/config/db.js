import mongoose from 'mongoose';

/**
 * Connects the application to MongoDB using Mongoose.
 * Exits the Node process if the connection fails so the server
 * does not run without a database.
 */
const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('MongoDB connected');
  } catch (error) {
    console.error(`MongoDB connection error: ${error.message}`);
    process.exit(1);
  }
};

export default connectDB;

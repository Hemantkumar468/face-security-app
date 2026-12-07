import mongoose from 'mongoose';

/**
 * Schema for security alerts triggered when an unknown face is detected.
 */
const alertSchema = new mongoose.Schema({
  type: {
    type: String,
    default: 'stranger',
  },
  snapshotPath: {
    type: String,
    default: '',
  },
  imageUrl: {
    type: String,
    default: '',
  },
  message: {
    type: String,
    default: 'Stranger detected by security camera',
  },
  notificationStatus: {
    type: String,
    enum: ['pending', 'sent', 'failed', 'skipped'],
    default: 'pending',
  },
  notificationError: {
    type: String,
    default: '',
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

export default mongoose.model('Alert', alertSchema);

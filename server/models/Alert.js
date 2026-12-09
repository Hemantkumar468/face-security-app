const mongoose = require('mongoose');

/**
 * Schema for security alerts triggered when an unknown face is detected.
 */
const alertSchema = new mongoose.Schema({
  type: {
    type: String,
    default: 'stranger',
  },
  snapshotUrl: {
    type: String,
    default: '',
  },
  snapshotKey: {
    type: String,
    default: '',
  },
  uploadError: {
    type: String,
    default: '',
  },
  // Kept for backwards compatibility with older records
  snapshotPath: {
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
  whatsappError: {
    type: String,
    default: '',
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('Alert', alertSchema);

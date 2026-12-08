const mongoose = require('mongoose');

/**
 * Validates that descriptors is an array of 1 to 10 face descriptors,
 * where each descriptor is an array of exactly 128 finite numbers.
 */
const validateDescriptors = (value) => {
  if (!Array.isArray(value) || value.length < 1 || value.length > 10) {
    return false;
  }

  return value.every(
    (desc) =>
      Array.isArray(desc) &&
      desc.length === 128 &&
      desc.every((num) => typeof num === 'number' && Number.isFinite(num))
  );
};

/**
 * Schema for known/registered persons used by face recognition.
 */
const personSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
    minlength: [2, 'Name must be at least 2 characters'],
    maxlength: [50, 'Name must be at most 50 characters'],
  },
  role: {
    type: String,
    trim: true,
    default: 'Resident',
    maxlength: [40, 'Role must be at most 40 characters'],
  },
  aadhaarNumber: {
    type: String,
    trim: true,
    default: '',
    maxlength: [20, 'Aadhaar number must be at most 20 characters'],
  },
  dob: {
    type: String,
    trim: true,
    default: '',
    maxlength: [20, 'DOB must be at most 20 characters'],
  },
  gender: {
    type: String,
    trim: true,
    default: '',
    maxlength: [20, 'Gender must be at most 20 characters'],
  },
  descriptors: {
    type: [[Number]],
    required: [true, 'At least one face descriptor is required'],
    validate: {
      validator: validateDescriptors,
      message: 'Descriptors must contain 1 to 10 arrays, each with exactly 128 numbers',
    },
  },
  photoPath: {
    type: String,
    default: '',
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('Person', personSchema);

const Person = require('../models/Person');
const {
  isCloudinaryConfigured,
  uploadBufferToCloudinary,
  deleteFromCloudinary,
} = require('../utils/cloudinary');
const {
  isS3Configured,
  uploadBufferToS3,
  getPresignedImageUrl,
  deleteFromS3,
} = require('../utils/s3');

/**
 * Converts a base64 image string (data URI or raw base64) into a Buffer + metadata.
 */
const parseBase64Image = (photoBase64) => {
  const match = photoBase64.match(/^data:(image\/(jpeg|jpg|png|webp));base64,(.+)$/i);
  if (match) {
    const mime = match[1].toLowerCase();
    const ext = match[2].toLowerCase() === 'jpeg' ? 'jpg' : match[2].toLowerCase();
    return {
      buffer: Buffer.from(match[3], 'base64'),
      contentType: mime,
      extension: ext,
    };
  }

  return {
    buffer: Buffer.from(photoBase64, 'base64'),
    contentType: 'image/jpeg',
    extension: 'jpg',
  };
};

/**
 * Attaches a fresh presigned S3 URL only when the photo is stored in S3.
 */
const attachSignedPhotoUrl = async (personDoc) => {
  const obj = personDoc.toObject ? personDoc.toObject() : { ...personDoc };
  if (obj.photoPath && isS3Configured() && obj.photoPath.includes('amazonaws.com')) {
    try {
      obj.photoPath = await getPresignedImageUrl(obj.photoPath);
    } catch (err) {
      console.warn('Failed to presign person photo URL:', err.message);
    }
  }
  return obj;
};

/**
 * POST /api/persons
 * Registers a known person with name, role, optional Aadhaar details,
 * 1-10 face descriptors, and an optional base64 photo uploaded to Cloudinary or S3.
 */
const createPerson = async (req, res, next) => {
  let uploadedPhotoUrl = '';

  try {
    const { name, role, aadhaarNumber, dob, gender, descriptors, photo } = req.body;

    if (!name || typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 50) {
      const err = new Error('Name must be between 2 and 50 characters');
      err.status = 400;
      return next(err);
    }

    if (!Array.isArray(descriptors) || descriptors.length < 1 || descriptors.length > 10) {
      const err = new Error('Provide between 1 and 10 face descriptors');
      err.status = 400;
      return next(err);
    }

    if (photo && typeof photo === 'string') {
      if (photo.startsWith('data:') && !/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(photo)) {
        const err = new Error('Only JPEG, PNG, or WEBP image uploads are allowed');
        err.status = 400;
        return next(err);
      }

      const { buffer, contentType, extension } = parseBase64Image(photo);

      if (isCloudinaryConfigured()) {
        const uploaded = await uploadBufferToCloudinary(buffer, 'face-security/persons');
        uploadedPhotoUrl = uploaded.url;
      } else {
        const uploaded = await uploadBufferToS3(buffer, {
          folder: 'persons',
          contentType,
          extension,
        });
        uploadedPhotoUrl = uploaded.url;
      }
    }

    const person = await Person.create({
      name: name.trim(),
      role: typeof role === 'string' && role.trim() ? role.trim() : 'Resident',
      aadhaarNumber: typeof aadhaarNumber === 'string' ? aadhaarNumber.trim() : '',
      dob: typeof dob === 'string' ? dob.trim() : '',
      gender: typeof gender === 'string' ? gender.trim() : '',
      descriptors,
      photoPath: uploadedPhotoUrl,
    });

    const signedPerson = await attachSignedPhotoUrl(person);
    return res.status(201).json(signedPerson);
  } catch (err) {
    if (uploadedPhotoUrl) {
      if (uploadedPhotoUrl.includes('res.cloudinary.com')) {
        deleteFromCloudinary(uploadedPhotoUrl);
      } else {
        deleteFromS3(uploadedPhotoUrl);
      }
    }
    if (err.name === 'ValidationError') {
      err.status = 400;
    }
    return next(err);
  }
};

/**
 * GET /api/persons
 * Returns all registered persons, newest first.
 */
const getPersons = async (req, res, next) => {
  try {
    const persons = await Person.find().sort({ createdAt: -1 });
    const signedPersons = await Promise.all(persons.map(attachSignedPhotoUrl));
    return res.status(200).json(signedPersons);
  } catch (err) {
    return next(err);
  }
};

/**
 * DELETE /api/persons/:id
 * Permanently deletes a registered person from MongoDB and removes their photo from Cloudinary or S3.
 */
const deletePerson = async (req, res, next) => {
  try {
    const person = await Person.findById(req.params.id);

    if (!person) {
      const err = new Error('Person not found');
      err.status = 404;
      return next(err);
    }

    const photoToRemove = person.photoPath;

    if (photoToRemove) {
      if (photoToRemove.includes('res.cloudinary.com')) {
        await deleteFromCloudinary(photoToRemove);
      } else {
        await deleteFromS3(photoToRemove);
      }
    }

    await person.deleteOne();

    return res.status(200).json({ message: 'Person and photo permanently deleted' });
  } catch (err) {
    return next(err);
  }
};

module.exports = { createPerson, getPersons, deletePerson };

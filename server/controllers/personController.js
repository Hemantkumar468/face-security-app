import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import Person from '../models/Person.js';
import {
  isCloudinaryConfigured,
  uploadSnapshot,
  deleteCloudinaryImage,
} from '../services/notificationService.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PERSONS_UPLOAD_DIR = path.join(__dirname, '..', 'uploads', 'persons');
const PERSONS_CLOUDINARY_FOLDER = 'face-security/persons';

/**
 * Safely deletes a local file on disk if it exists.
 */
const removeFileIfExists = (relativePath) => {
  if (!relativePath) return;

  const normalized = relativePath.replace(/^\/+/, '');
  const fullPath = path.join(__dirname, '..', normalized);

  fs.unlink(fullPath, (err) => {
    if (err && err.code !== 'ENOENT') {
      console.error('Failed to remove person photo:', err.message);
    }
  });
};

/**
 * Saves a base64 JPEG/PNG string to server/uploads/persons/ (local dev fallback)
 * and returns its /uploads/persons/... path.
 */
const saveBase64PhotoToDisk = (photoBase64) => {
  const match = photoBase64.match(/^data:image\/(jpeg|jpg|png);base64,(.+)$/i);
  const base64Data = match ? match[2] : photoBase64;
  const ext = match && match[1].toLowerCase() === 'png' ? '.png' : '.jpg';

  fs.mkdirSync(PERSONS_UPLOAD_DIR, { recursive: true });

  const filename = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
  const filePath = path.join(PERSONS_UPLOAD_DIR, filename);

  fs.writeFileSync(filePath, Buffer.from(base64Data, 'base64'));
  return `/uploads/persons/${filename}`;
};

/**
 * POST /api/persons
 * Registers a known person with name, 1-10 face descriptors (128 numbers each),
 * and an optional base64 photo (uploaded to Cloudinary if configured, else disk).
 */
export const createPerson = async (req, res, next) => {
  let savedPhotoPath = '';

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

      if (isCloudinaryConfigured()) {
        const dataUri = photo.startsWith('data:') ? photo : `data:image/jpeg;base64,${photo}`;
        savedPhotoPath = (await uploadSnapshot(dataUri, PERSONS_CLOUDINARY_FOLDER)) || '';
      } else {
        savedPhotoPath = saveBase64PhotoToDisk(photo);
      }
    }

    const person = await Person.create({
      name: name.trim(),
      role: typeof role === 'string' && role.trim() ? role.trim() : 'Resident',
      aadhaarNumber: typeof aadhaarNumber === 'string' ? aadhaarNumber.trim() : '',
      dob: typeof dob === 'string' ? dob.trim() : '',
      gender: typeof gender === 'string' ? gender.trim() : '',
      descriptors,
      photoPath: savedPhotoPath,
    });

    return res.status(201).json(person);
  } catch (err) {
    if (savedPhotoPath) {
      if (savedPhotoPath.startsWith('http')) {
        deleteCloudinaryImage(savedPhotoPath);
      } else {
        removeFileIfExists(savedPhotoPath);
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
 * Returns all registered persons, newest first, including descriptors for live matching.
 */
export const getPersons = async (req, res, next) => {
  try {
    const persons = await Person.find().sort({ createdAt: -1 });
    return res.status(200).json(persons);
  } catch (err) {
    return next(err);
  }
};

/**
 * DELETE /api/persons/:id
 * Deletes a registered person from MongoDB and removes their photo (Cloudinary or disk).
 */
export const deletePerson = async (req, res, next) => {
  try {
    const person = await Person.findById(req.params.id);

    if (!person) {
      const err = new Error('Person not found');
      err.status = 404;
      return next(err);
    }

    const photoToRemove = person.photoPath;
    await person.deleteOne();

    if (photoToRemove) {
      if (photoToRemove.startsWith('http')) {
        deleteCloudinaryImage(photoToRemove);
      } else {
        removeFileIfExists(photoToRemove);
      }
    }

    return res.status(200).json({ message: 'Person deleted' });
  } catch (err) {
    return next(err);
  }
};

import express from 'express';
import { createPerson, getPersons, deletePerson } from '../controllers/personController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

// Protect all /api/persons routes with JWT authentication
router.use(protect);

router.get('/', getPersons);
router.post('/', createPerson);
router.delete('/:id', deletePerson);

export default router;

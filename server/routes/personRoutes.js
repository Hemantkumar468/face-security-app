import express from 'express';
import { createPerson, getPersons, deletePerson } from '../controllers/personController.js';

const router = express.Router();

router.get('/', getPersons);
router.post('/', createPerson);
router.delete('/:id', deletePerson);

export default router;

const express = require('express');
const { createPerson, getPersons, deletePerson } = require('../controllers/personController');

const router = express.Router();

router.get('/', getPersons);
router.post('/', createPerson);
router.delete('/:id', deletePerson);

module.exports = router;

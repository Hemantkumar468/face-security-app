const express = require('express');
const {
  createAlert,
  getAlerts,
  getAlertById,
  testNotification,
  deleteAlert,
} = require('../controllers/alertController');
const { uploadAlertSnapshot } = require('../middleware/uploadMiddleware');

const router = express.Router();

router.get('/', getAlerts);
router.post('/', uploadAlertSnapshot.single('snapshot'), createAlert);
router.post('/test-notification', testNotification);
router.get('/:id', getAlertById);
router.delete('/:id', deleteAlert);

module.exports = router;

import express from 'express';
import {
  createAlert,
  getAlerts,
  getAlertById,
  testNotification,
  deleteAlert,
} from '../controllers/alertController.js';
import { uploadAlertSnapshot } from '../middleware/uploadMiddleware.js';

const router = express.Router();

router.get('/', getAlerts);
router.post('/', uploadAlertSnapshot.single('snapshot'), createAlert);
router.post('/test-notification', testNotification);
router.get('/:id', getAlertById);
router.delete('/:id', deleteAlert);

export default router;

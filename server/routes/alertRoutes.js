import express from 'express';
import {
  createAlert,
  getAlerts,
  getAlertById,
  testNotification,
  deleteAlert,
} from '../controllers/alertController.js';
import { uploadAlertSnapshot } from '../middleware/uploadMiddleware.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

// Protect all /api/alerts routes with JWT authentication
router.use(protect);

router.get('/', getAlerts);
router.post('/', uploadAlertSnapshot.single('snapshot'), createAlert);
router.post('/test-notification', testNotification);
router.get('/:id', getAlertById);
router.delete('/:id', deleteAlert);

export default router;

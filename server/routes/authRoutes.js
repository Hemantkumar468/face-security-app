import express from 'express';
import rateLimit from 'express-rate-limit';
import { login, getMe } from '../controllers/authController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

// Limit login attempts to 5 requests per 15 minutes per IP to prevent brute-force attacks
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: { message: 'Too many login attempts. Please try again after 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Public login route (rate-limited)
router.post('/login', loginLimiter, login);

// Protected route to fetch current logged-in user
router.get('/me', protect, getMe);

export default router;

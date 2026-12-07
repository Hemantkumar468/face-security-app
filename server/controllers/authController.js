import jwt from 'jsonwebtoken';
import User from '../models/User.js';

/**
 * POST /api/auth/login
 * Authenticates an admin user and returns a signed JWT plus safe user info.
 * Uses the same generic error message for invalid email or wrong password.
 */
export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');

    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const token = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
    );

    return res.status(200).json({
      token,
      user: {
        id: user._id,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/auth/me
 * Returns the currently authenticated user attached by the protect middleware.
 */
export const getMe = (req, res) => {
  return res.status(200).json({
    id: req.user._id,
    email: req.user.email,
    role: req.user.role,
  });
};

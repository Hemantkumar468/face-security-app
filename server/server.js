import 'dotenv/config';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import { validateEnv } from './config/env.js';
import connectDB from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import personRoutes from './routes/personRoutes.js';
import alertRoutes from './routes/alertRoutes.js';
import { notFound, errorHandler } from './middleware/errorMiddleware.js';

// Validate environment variables before connecting or starting the server
validateEnv();

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Connect to MongoDB
connectDB();

const app = express();

// Trust first proxy (required for accurate rate-limiting behind Render/reverse proxies)
app.set('trust proxy', 1);

// Security headers; allow cross-origin loading of /uploads images in dev/fallback mode
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// Restrict CORS to comma-separated CLIENT_URL origins (strip any trailing slashes)
const allowedOrigins = process.env.CLIENT_URL.split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      const err = new Error('Not allowed by CORS');
      err.status = 403;
      return callback(err);
    },
  })
);

// General API rate limiter (200 requests per 15 minutes per IP)
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  message: { message: 'Too many requests, please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api', apiLimiter);

// Parse incoming JSON request bodies (5mb limit for base64 person photos)
app.use(express.json({ limit: '5mb' }));

// Serve uploaded images statically at /uploads (used in local dev fallback mode)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Health check endpoint reporting server + MongoDB connection state
const DB_STATES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

app.get('/api/health', (req, res) => {
  const readyState = mongoose.connection.readyState;
  res.json({
    status: 'ok',
    db: DB_STATES[readyState] || 'unknown',
    readyState,
  });
});

// Register API routes
app.use('/api/auth', authRoutes);
app.use('/api/persons', personRoutes);
app.use('/api/alerts', alertRoutes);

// Handle unknown routes and centralize error responses
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

// Graceful shutdown on SIGTERM / SIGINT
const shutdown = (signal) => {
  console.log(`${signal} received. Closing HTTP server and MongoDB connection...`);
  server.close(async () => {
    try {
      await mongoose.connection.close();
      console.log('MongoDB connection closed.');
      process.exit(0);
    } catch (err) {
      console.error('Error closing MongoDB connection:', err.message);
      process.exit(1);
    }
  });
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

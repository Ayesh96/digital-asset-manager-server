
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { createServer } from 'http';
import { config } from './config';
import { db } from './core/db';
import { errorHandler } from './core/middleware/errorHandler';
import apiRoutes from './api';
import passport from 'passport';
import session from 'express-session';
import { initPassport } from './core/auth/passport';
import { createStorage } from './core/storage';

const app = express();

// Security: Add helmet for HTTP headers
app.use(helmet());

// Middleware
// Move CORS to the top to ensure headers are set for all requests including preflights and errors
const allowedOrigins = [config.clientUrl, config.websiteUrl]
  .filter(Boolean)
  .map(url => url.replace(/\/$/, ''));

const isDev = process.env.NODE_ENV !== 'production';

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);

    if (isDev) return callback(null, true);

    const cleanedOrigin = origin.replace(/\/$/, '');

    if (allowedOrigins.includes(cleanedOrigin) ||
      allowedOrigins.some(ao => cleanedOrigin.endsWith(ao.replace(/^https?:\/\//, '')))
    ) {
      callback(null, true);
    } else {
      console.log('CORS blocked origin:', origin);
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true
}));

app.use(express.json({ limit: '1mb' }));

// Global middleware to prevent search engines from indexing the API
app.use((req, res, next) => {
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  next();
});

// Explicit robots.txt route for the API domain
app.get('/robots.txt', (req, res) => {
  res.type('text/plain');
  res.send('User-agent: *\nDisallow: /');
});

// Session and Passport setup
const storage = createStorage(db);
initPassport(storage);

const sessionSettings: session.SessionOptions = {
  secret: config.sessionSecret,
  resave: false,
  saveUninitialized: false,
  store: storage.sessionStore,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
  },
};

app.set('trust proxy', 1);
const sessionMiddleware = session(sessionSettings);
app.use(sessionMiddleware);
app.use(passport.initialize());
app.use(passport.session());

// Serve uploaded files
import fs from 'fs';
if (!fs.existsSync('uploads')) {
  fs.mkdirSync('uploads', { recursive: true });
}
app.use('/uploads', express.static('uploads'));

// API Routes
app.use('/api', apiRoutes);

// Initialize Subscription Jobs
import { SubscriptionService } from './api/subscriptions/subscriptions.service';
import { SubscriptionJobsService } from './api/subscriptions/jobs.service';
const subService = new SubscriptionService(storage);
const subJobs = new SubscriptionJobsService(subService);
subJobs.start();

// Initialize Maintenance Jobs (GDPR)
import { maintenanceJobs } from './core/jobs/maintenance';
maintenanceJobs.start();

// Error handling middleware
app.use(errorHandler);

const httpServer = createServer(app);

// Initialize Websocket Manager
import { websocketManager } from './core/websocket/websocket-manager';
websocketManager.init(httpServer, sessionMiddleware);

httpServer.listen(config.port, () => {
  console.log(`Server listening on port ${config.port}`);
});

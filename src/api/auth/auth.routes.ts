
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { authController } from './auth.controller';
import passport from 'passport';
import { isAuthenticated } from '../../core/middleware/isAuthenticated';

const router = Router();

// Rate limiting for auth endpoints (5 requests per 15 minutes per IP)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100,
  message: 'Too many authentication attempts, please try again later',
  standardHeaders: true,
  legacyHeaders: false,
});

router.post('/register', authLimiter, authController.register);
router.post('/login', authLimiter, (req, res, next) => {
  passport.authenticate('local', (err: any, user: any, info: any) => {
    if (err) {
      return next(err);
    }
    if (!user) {
      return res.status(401).json({ message: info.message || 'Authentication failed' });
    }
    req.logIn(user, (err) => {
      if (err) {
        return next(err);
      }
      return res.status(200).json(user);
    });
  })(req, res, next);
});
router.post('/firebase-login', authLimiter, authController.firebaseLogin);
router.post('/logout', isAuthenticated, authController.logout);
router.get('/user', isAuthenticated, authController.getUser);
router.post('/set-password', authLimiter, authController.setPassword);
router.get('/verify-email', authController.verifyEmail);

export const authRoutes = router;

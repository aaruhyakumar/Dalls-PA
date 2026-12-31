const express = require('express');
const authController = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const { authLimiter, registerLimiter } = require('../middleware/security');

const router = express.Router();

// Public routes (rate-limited against brute-force / spam)
router.post('/register', registerLimiter, authController.register);
router.post('/login', authLimiter, authController.login);
router.post('/logout', authController.logout);

// Protected routes
router.get('/me', authenticate, authController.getCurrentUser);
router.put('/profile', authenticate, authController.updateProfile);
router.patch('/settings', authenticate, authController.updateSettings);
router.post('/change-password', authenticate, authLimiter, authController.changePassword);

module.exports = router;

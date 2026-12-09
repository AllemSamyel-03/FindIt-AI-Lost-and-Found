const express = require('express');
const rateLimit = require('express-rate-limit');
const verificationController = require('../controllers/verificationController');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

const router = express.Router();

const verifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many verification attempts. Please wait a few minutes.' },
});

router.use(authenticate);
router.post('/:matchId/start', verificationController.startVerification);
router.post(
  '/:sessionId/answer',
  verifyLimiter,
  validate(verificationController.submitAnswersSchema),
  verificationController.submitAnswers
);
router.get('/:sessionId', verificationController.getVerificationSession);
router.post(
  '/:sessionId/review',
  requireAdmin,
  validate(verificationController.adminReviewSchema),
  verificationController.adminReviewSession
);

module.exports = router;
